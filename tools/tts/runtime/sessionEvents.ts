import type { Play as AlliancePlay } from './allianceState';
import type { Play as BattlePlay } from './battleState';
import type { DeckPlay } from './deckState';
import type { PaymentPlay } from './paymentLabel';
import type { PhasePlay } from './phaseTrack';
import type { Play as PredictionPlay } from './predictionState';
import { createReconnect } from './reconnect';
import type { FetchBooks } from './rulebooksEditions';
import { createSessionGestures } from './sessionGestures';
import type { SessionModules } from './sessionModules';
import { createSessionObjects } from './sessionObjects';
import { createSetupEvents, swapping } from './sessionSetupEvents';
import type { createSetupOptions } from './setupOptions';
import type { SwapState } from './swappingOffers';
import type { Play as TankPlay } from './tankPieces';
import type { WelcomeState } from './welcomeLayout';
import type { WheelPlay } from './wheelState';

/*
 * Each module sees only the part of the save it uses.
 * Events pass the same table to all of them.
 */
export type EventPlay = PhasePlay &
  Parameters<SessionModules['opening']['start']>[0] &
  BattlePlay &
  DeckPlay &
  PaymentPlay &
  AlliancePlay &
  PredictionPlay &
  TankPlay &
  WheelPlay &
  Parameters<SessionModules['firstStorm']['changed']>[0] &
  Parameters<SessionModules['kit']['storm']['refresh']>[0] &
  Parameters<SessionModules['kit']['discoveries']['phase']>[0] &
  Parameters<SessionModules['revival']['phase']>[0];

export type EventState = WelcomeState & {
  stage?: 'welcome' | 'draft' | 'swap';
  play?: EventPlay;
  restoring?: boolean;
};
export type EventSession = { state: EventState; seats: PlayerSeatColor[] };
export type EventActions = {
  options: ReturnType<typeof createSetupOptions>;
  get: FetchBooks;
  protect: (this: void, callback: (this: void) => void) => void;
  turn: (this: void, key: string | number, step?: number) => void;
  resize: (this: void, count: number) => void;
  message: (this: void, text: string) => void;
  rules: (this: void, index: number) => void;
  indexFor: (this: void, list: readonly { slug: string }[], slug: string) => number | undefined;
};

function clicked(button: string) {
  return button === '-1' || button === '1';
}

function changedSeats(player?: Player, previous?: Player) {
  return player && previous && player.color !== previous.color;
}

/* Seat events can arrive before TTS updates the roster. Retire old buttons immediately,
 * redraw after two frames, then catch late changes without rewriting healthy panels. */
function createSeatRecovery({ firstStorm, prediction, battle }: SessionModules, session: EventSession) {
  let elapsed = 0;

  function prompts(play: EventPlay, hotseat: boolean) {
    firstStorm.reconcile(play, hotseat);
    if (play.opening.ordered && play.predictions) {
      prediction.reconcile(play, hotseat);
    }
  }

  function changed(play: EventPlay, color?: PlayerColor, moved = false) {
    if (play.opening === undefined) {
      return;
    }
    if (color) {
      /* A color change names the destination. The source seat can still show its old occupant. */
      firstStorm.retire(play, color, moved);
      prediction.retire(play, color, moved);
    }
    if (session.state.restoring || play.queue) {
      return;
    }
    const index = play.opening.index;
    Wait.frames(() => {
      if (session.state.play === play && play.opening?.index === index && !play.queue && !session.state.restoring) {
        prompts(play, color === undefined);
      }
    }, 2);
  }

  function tick(play: EventPlay, delta: number) {
    elapsed += delta;
    if (elapsed < 0.5 || session.state.restoring || play.queue) {
      return;
    }
    elapsed = 0;
    if (play.opening !== undefined) {
      prompts(play, false);
    }
    battle.reconcile(play);
  }

  return { changed, tick };
}

export function createSessionEvents(modules: SessionModules, session: EventSession, actions: EventActions) {
  const {
    setupProgress,
    bids,
    beacon,
    decks,
    battle,
    crestMenu,
    firstStorm,
    prediction,
    order,
    opening,
    phase,
    revival,
    result,
  } = modules;
  const { payments, plan, wheel, tanks, alliance } = modules.stations;
  const { ring, terrain, discoveries } = modules.kit;
  const setup = createSetupEvents(modules, session, actions);
  const reconnect = createReconnect(modules.kit);
  const recovery = createSeatRecovery(modules, session);

  function onPlayerTurn(player: Player, previous?: Player) {
    bids.journal.changed();
    const { play } = session.state;
    if (!play) {
      return;
    }
    if (changedSeats(player, previous)) {
      play.paymentTurn = (play.paymentTurn ?? 0) + 1;
    }
    recovery.changed(play);
  }

  function onPlayerConnect(player: Player) {
    reconnect.connect(player);
    const { play } = session.state;
    if (play) {
      plan.connection(player, true);
      battle.reconcile(play, player.seated && player.color !== 'Grey' ? player.color : undefined);
      recovery.changed(play, player.color);
    }
  }

  function onPlayerChangeColor(color: PlayerColor) {
    reconnect.changed(color);
    bids.journal.changed(color);
    crestMenu.changed(color);
    const { play } = session.state;
    if (play) {
      battle.reconcile(play, color);
      recovery.changed(play, color, true);
      payments.cancel();
      decks.cancelPayment(play);
      Wait.frames(() => {
        if (session.state.play === play) {
          battle.reconcile(play);
        }
      }, 1);
    }
    if (swapping(session.state)) {
      modules.swapping.check(session.state, color);
      /*
       * Grey doesn't identify the vacated seat.
       * Read the updated roster on the next frame.
       */
      Wait.frames(() => modules.swapping.check(session.state as SwapState), 1);
    }
  }

  function onPlayerDisconnect(player: Player) {
    reconnect.disconnect(player);
    bids.journal.changed(player.color);
    crestMenu.changed(player.color);
    if (swapping(session.state)) {
      modules.swapping.check(session.state, player.color, true);
    }
    const { play } = session.state;
    if (play) {
      plan.connection(player, false);
      battle.reconcile(play, player.color);
      recovery.changed(play, player.color);
      payments.cancel();
      decks.cancelPayment(play);
    }
  }

  function setupOption(player: Player, button: string, id: string) {
    if (clicked(button)) {
      actions.options.choose(player, id);
    }
  }

  function bidChoice(player: Player, button: string, id: string) {
    const { play } = session.state;
    if (!play || !clicked(button)) {
      return;
    }
    const { color } = player;
    /* Finish the native click before touching the dial or dealing its card. */
    Wait.frames(() => {
      if (session.state.play === play) {
        decks.choose(play, color, id);
      }
    }, 1);
  }

  function bidHistory(player: Player, button: string, id: string) {
    if (session.state.play && clicked(button)) {
      bids.journal.click(session.state.play, player.color, id);
    }
  }

  function lockBattlePlan(player: Player, button: string, id: string) {
    if (!session.state.play || !clicked(button)) {
      return;
    }
    const target = plan.lockTarget(player.color, id);
    if (target) {
      battle.toggleReady(session.state.play, target, player.color);
    }
  }

  function choosePrediction(player: Player, _button: string, id: string) {
    prediction.choose(player, id, session.state.play);
  }

  function chooseStormNumber(player: Player, _button: string, id: string) {
    firstStorm.choose(player, id);
  }

  function openingAction(object: GObject, color: PlayerColor, alt: boolean) {
    if (session.state.play && !alt) {
      opening.press(session.state.play, object, color);
    }
  }

  function phaseChanged(play: EventPlay) {
    terrain.clearGuides(play);
    payments.cancel();
    wheel.phase(play);
    opening.phase(play);
    discoveries.phase(play);
    prediction.phase(play);
    decks.phase(play);
    tanks.phase(play);
    order.phase(play);
    revival.phase(play);
    result.phase(play);
    battle.start(play);
  }

  function onUpdate() {
    setupProgress.tick();
    actions.options.tick();
    if (session.state.stage === 'welcome') {
      modules.welcome.tick();
    }
    const { play } = session.state;
    if (!play) {
      return;
    }
    alliance.tick(play, Time.delta_time);
    decks.tick(play, Time.delta_time);
    recovery.tick(play, Time.delta_time);
    if (!session.state.restoring && ring.tracking(play.turns)) {
      order.tick(play, Time.delta_time);
      if (play.turns!.battle && beacon.held()) {
        return;
      }
      if (phase.finishTurns(play, Time.delta_time, opening.canAdvance)) {
        phaseChanged(play);
      }
    }
  }

  function beginPlay(play: EventPlay) {
    if (!play.phases || play.phases.length === 0) {
      opening.phase(play);
      discoveries.phase(play);
      return;
    }
    phase.start(play);
    phaseChanged(play);
  }

  function request(play: EventPlay, coin: GObject, color: PlayerColor, delta: number) {
    if (session.state.play === play && phase.step(play, coin, color, delta, opening.canAdvance)) {
      phaseChanged(play);
    }
  }

  const events = {
    onPlayerTurn,
    onPlayerConnect,
    onPlayerChangeColor,
    onPlayerDisconnect,
    setupOption,
    setupSkinInput: actions.options.input,
    submitSkinLink: actions.options.submit,
    bidChoice,
    bidHistory,
    lockBattlePlan,
    choosePrediction,
    chooseStormNumber,
    openingAction,
    onUpdate,
    beginPlay,
    request,
    searchFactions: setup.searchFactions,
    onChat: setup.onChat,
    onObjectStateChange: setup.onObjectStateChange,
    ...createSessionObjects(modules, session, setup),
    ...createSessionGestures(modules, session, setup, () => actions.protect(actions.options.open)),
  };
  return events satisfies Required<
    Pick<
      TTSGlobalEvents,
      | 'onPlayerTurn'
      | 'onPlayerConnect'
      | 'onPlayerChangeColor'
      | 'onPlayerDisconnect'
      | 'onUpdate'
      | 'onChat'
      | 'onObjectStateChange'
    >
  >;
}
