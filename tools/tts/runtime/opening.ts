import { stormRandomHint } from './firstStorm';
import type { createFlat } from './flat';
import type { createLayout } from './layout';
import { halt } from './motion';
import type { createOpeningCards } from './openingCards';
import type { createOpeningRail } from './openingRail';
import type { Opening, Step } from './openingState';
import { order, prepare, stepOf, stormHelp } from './openingSteps';
import type { Kit, OrderSteps, Preparation, SetupTable } from './openingSteps';
import type { createOrder } from './order';
import type { PhasePlay } from './phaseTrack';
import type { createSetupProgress } from './setupProgress';
import { tablePlayer } from './tablePlayer';
import { vector } from './vector';

type Play = PhasePlay & SetupTable & Parameters<ReturnType<typeof createLayout>['advance']>[0];
type DuringSetup = Play & { opening: Opening };

type Task = (this: void) => void;
type Change = (this: void, play: Play) => void;
type AdvanceStorm = (this: void, play: Play, sectors: number) => boolean;
type Services = Preparation & {
  axis: number;
  version: string;
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    participating: (this: void, color: PlayerColor) => boolean;
    notify: (this: void, problem: string, color: PlayerColor, tint: ColorInput) => void;
  };
  pieces: { tint: (this: void, hex: string) => ColorInput };
  cards: Pick<ReturnType<typeof createOpeningCards>, 'start' | 'stage' | 'act' | 'pack' | 'canReset'>;
  rail: Pick<ReturnType<typeof createOpeningRail>, 'restore' | 'guide' | 'show' | 'action'>;
  flat: Pick<ReturnType<typeof createFlat>, 'flash'>;
  order: Pick<ReturnType<typeof createOrder>, 'setup' | 'ready'>;
  progress: Pick<ReturnType<typeof createSetupProgress>, 'stage' | 'clear'>;
  phase: {
    setupSpot: (this: void, play: Play) => VectorTuple | undefined;
    setupTitle: Change;
    style: (this: void, piece: GObject, face: { symbol?: string; before?: string }) => void;
    refresh: Change;
    setupLabel: (this: void, opening: Opening, step: Step) => string;
    order: OrderSteps;
    prepareFirstTurn: Change;
    beginPlay: Change;
  };
  decks: {
    weather: (this: void, play: Play) => LuaMultiReturn<[string, string, string?]>;
    weatherFlip: (this: void, play: Play, refresh: Task, advance: AdvanceStorm) => void;
    weatherTurn: (this: void, play: Play, direction: number) => void;
    weatherDrop: (this: void, play: Play, at: Vector) => boolean;
    dealing: (this: void) => boolean | undefined;
    placed: (this: void) => boolean;
    stage: (this: void, play: Play) => string;
  };
  extras: { reveal: (this: void, play: DuringSetup, fate?: boolean) => void };
  firstStorm: {
    again: (this: void, play: DuringSetup, color: PlayerColor) => void;
    place: (this: void, play: DuringSetup) => number;
    start: (this: void, play: DuringSetup, piece: GObject, done: Task, resuming?: boolean) => void;
  };
  storm: { advance: AdvanceStorm };
  prediction: {
    phase: (this: void, play: Play, show?: boolean) => void;
    ready: (this: void, play: Play) => boolean;
  };
  layout: {
    stations: Change;
    advance: (this: void, play: Play, done: Task) => void;
    revealing: (this: void, play: Play) => boolean;
  };
  snaps: { refresh: Change };
  terrain: { clearGuides: Change };
  loadStep: (this: void, play: Play, done: Task) => void;
};

const skipHint = 'Rotate the gold phase icon to skip this step.';
const continueHint = 'Flip (F) or rotate right (E) on the gold phase icon to continue.';
const readyHint = 'Flip your crest above the phase track when ready.';
const coin = 'dz:setup:coin';
const retired: Partial<Record<string, true>> = {
  'dz:setup:slot': true,
  'dz:setup:label': true,
  'dz:setup:title': true,
  'dz:setup:hint': true,
};

function needsReady(step: Step) {
  return step.ready && step.kind !== 'prediction';
}

function hasOpening(play: Play): play is Play & { opening: Opening } {
  return play.opening !== undefined;
}

function isDeal(step: Step) {
  return step.kind === 'traitors' || step.kind === 'treachery';
}

function weather({ phases, phaseStep }: Play) {
  if (phases && phases.length > 0) {
    const index = (((phaseStep ?? 0) % phases.length) + phases.length) % phases.length;
    const phase = phases[index];
    if (!phase.before && (phase.id === 'storm' || phase.id === 'spice-blow')) {
      return phase;
    }
  }
  return undefined;
}

function medalData([posX, posY, posZ]: VectorTuple, rotY: number): GObjectData {
  return {
    Name: 'backgammon_piece_white',
    GMNotes: coin,
    Tooltip: true,
    Sticky: false,
    Snap: false,
    Grid: false,
    Hands: false,
    DragSelectable: false,
    HideWhenFaceDown: false,
    Transform: { posX, posY, posZ, rotX: 0, rotY, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

export function createOpening(services: Services) {
  const { axis, seats, table, cards, rail, phase, decks, firstStorm, prediction, layout, progress } = services;
  const gold = services.pieces.tint('#EABA71');
  const edition = 'dz:setup:medallion' + services.version;
  let medal: GObject | undefined;
  let busy = false;
  let resumedStep: Step | undefined;

  function pose(play: Play) {
    const spot = stepOf(play.opening) && phase.setupSpot(play);
    if (spot?.[0] !== undefined && spot[1] !== undefined && spot[2] !== undefined) {
      return { position: spot, yaw: 0 };
    }
    return { position: vector(-axis, 0.58, axis), yaw: -45 };
  }

  function home(play: Play, piece: GObject) {
    if (piece.isDestroyed()) {
      return;
    }
    const { position, yaw } = pose(play);
    piece.setRotation(vector(0, yaw, 0));
    piece.setPosition(position);
    halt(piece);
  }

  function tooltip(play: Play, step: Step) {
    if (step.kind === 'storm') {
      return stormHelp;
    }
    let hint = step.text ?? '';
    if (isDeal(step)) {
      hint += '\n' + continueHint;
      if (step.kind === 'traitors') {
        hint += '\nTo return a traitor, flip it in your hand (F) or drag it to the centre.';
        if (play.opening && cards.canReset(play.opening)) {
          hint += ' Click Redo traitors for a fresh deck.';
        }
      }
      return hint;
    }
    if (step.kind === 'prediction') {
      return hint + '\nFlip after the prediction is sealed. ' + skipHint;
    }
    if (needsReady(step) && play.turns && play.turns.done.length < play.order.length) {
      hint += '\n' + readyHint;
    }
    return hint + '\nFlip to continue. Turn to skip this step.';
  }

  function ready(play: Play) {
    const step = stepOf(play.opening);
    if (step && needsReady(step)) {
      phase.setupTitle(play);
      rail.guide(play, step);
      if (medal && !medal.isDestroyed()) {
        medal.setDescription(tooltip(play, step));
      }
    }
  }

  /* Real TTS sends no Q, E or F for a locked object, so the medallion stays unlocked and goes home after each gesture. */
  function stormMenu(play: DuringSetup, piece: GObject, step: Step) {
    piece.setLock(false);
    piece.addContextMenuItem('Show storm prompts', (color) => {
      if (medal === piece && !piece.isDestroyed() && stepOf(play.opening) === step) {
        firstStorm.again(play, color);
      }
    });
    piece.addContextMenuItem('Place storm at random', (color) => {
      if (medal === piece && !piece.isDestroyed() && stepOf(play.opening) === step) {
        placeStorm(play, color);
      }
    });
    const done = () => {
      if (stepOf(play.opening) !== step) {
        return;
      }
      if (medal === piece && piece.isDestroyed()) {
        medal = undefined;
      }
      finish(play);
    };
    firstStorm.start(play, piece, done, step === resumedStep);
  }

  function placeStorm(play: DuringSetup, color: PlayerColor) {
    const drawn = table.participating(color) ? firstStorm.place(play) : 0;
    if (drawn > 0) {
      printToAll(drawn === 1 ? `${color} drew the missing storm number.` : `${color} placed the storm at random.`);
    }
  }

  /* A context menu can outlive its step. Check each gesture again when the player clicks. */
  function gesture(
    play: Play,
    piece: GObject,
    valid: (this: void) => boolean,
    label: string | undefined,
    skip: boolean
  ) {
    if (label === undefined) {
      return;
    }
    piece.addContextMenuItem(label, (color) => {
      if (valid() && tablePlayer(color)) {
        rotate(piece, !skip, false, play, color, skip ? 15 : 0, 0);
      }
    });
  }

  function setupMenu(play: Play, piece: GObject, step: Step | undefined, valid: (this: void) => boolean) {
    if (step?.kind === 'prediction') {
      piece.addContextMenuItem('Show prediction', (color) => {
        if (medal === piece && stepOf(play.opening) === step && table.participating(color)) {
          prediction.phase(play, true);
        }
      });
    } else if (step?.kind === 'traitors' && play.opening && cards.canReset(play.opening)) {
      piece.addContextMenuItem('Reset traitor deck', (color) => {
        if (valid() && !play.queue && !busy && !decks.dealing()) {
          cardAction(play, 'reset', undefined, color);
        }
      });
    }
  }

  function present(
    play: Play,
    piece: GObject | undefined,
    symbol: string | undefined,
    title: string,
    description: string,
    flip?: string,
    turn?: string
  ) {
    if (!piece || piece.isDestroyed()) {
      return;
    }
    home(play, piece);
    piece.setName(title);
    piece.setDescription(description);
    phase.style(piece, stepOf(play.opening) ?? { symbol });
    const step = stepOf(play.opening);
    const current = play.phaseStep;
    piece.clearContextMenu();
    if (step?.kind === 'storm' && hasOpening(play)) {
      stormMenu(play, piece, step);
      return;
    }

    const valid = () =>
      medal === piece && !piece.isDestroyed() && stepOf(play.opening) === step && play.phaseStep === current;
    gesture(play, piece, valid, flip, false);
    gesture(play, piece, valid, turn, true);
    setupMenu(play, piece, step, valid);
  }

  function showWeather(play: Play) {
    const entry = weather(play);
    if (entry && medal) {
      const [title, hint, description] = decks.weather(play);
      const lines = hint.split('\n');
      const flip = lines[0].startsWith('Flip') ? lines[0] : undefined;
      const turn = lines.find((line, i) => i > 0 && line.startsWith('Turn') && line.length > 4);
      present(play, medal, entry.symbol, title, description ?? hint, flip, turn);
    } else if (medal) {
      if (!medal.isDestroyed()) {
        medal.destruct();
      }
      medal = undefined;
    }
  }

  function stageCards(play: Play, step?: Step) {
    if (step?.kind === 'traitors' && hasOpening(play)) {
      services.extras.reveal(play);
      cards.stage(play);
    } else if (step?.kind === 'treachery' && hasOpening(play) && play.opening.fate) {
      services.extras.reveal(play, true);
    }
  }

  function show(play: Play) {
    prediction.phase(play);
    const { opening } = play;
    const step = stepOf(opening);
    stageCards(play, step);
    if (step && opening) {
      services.order.setup(play, needsReady(step) ? step : undefined, opening.index);
    }
    rail.show(play, step);
    if (!step || !opening) {
      showWeather(play);
      return;
    }
    phase.refresh(play);
    const title = phase.setupLabel(opening, step);
    const prefix = step.seat === undefined ? undefined : seats()[step.seat - 1];
    const label = `${prefix ?? 'Setup'}   /   ${title}`;
    if (opening.shown !== opening.index) {
      opening.shown = opening.index;
      const text = step.text ?? '';
      const hint = text.length < 320 ? text : "Hover over the setup medallion for your faction's instructions.";
      printToAll(`${label}\n${hint}${needsReady(step) ? ' ' + readyHint : ''}`, gold);
    }
    present(
      play,
      medal,
      step.symbol,
      label,
      tooltip(play, step),
      'Flip to continue',
      isDeal(step) ? 'Turn to continue' : 'Skip this step'
    );
  }

  function mount(play: Play) {
    if (!medal) {
      const { position, yaw } = pose(play);
      medal = spawnObjectData({ data: medalData(position, yaw) });
    }
    const current = medal;
    if (!current) {
      return;
    }
    current.memo = edition;
    current.interactable = true;
    Wait.frames(() => {
      if (medal === current && !current.isDestroyed()) {
        show(play);
      }
    }, 2);
  }

  function start(play: Play, resuming?: boolean) {
    order(play, phase.order);
    const { opening } = play;
    resumedStep = resuming ? stepOf(opening) : undefined;
    const wanted = opening && (stepOf(opening) || weather(play));
    medal = undefined;
    busy = false;
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      // A legacy coin can have the correct icon at the wrong scale.
      if (tag === coin && wanted && !medal && piece.memo === edition) {
        medal = piece;
      } else if (tag === coin || retired[tag] === true) {
        piece.destruct();
      }
    }
    rail.restore();
    if (!wanted) {
      rail.show(play);
      return;
    }
    if (stepOf(opening)) {
      cards.start(play);
    }
    mount(play);
  }

  // Restore a missing coin without restarting the current deal, votes or private storm choices.
  function destroy(piece: GObject, play: Play) {
    if (medal !== piece) {
      return;
    }
    function repair() {
      if (medal !== piece || !piece.isDestroyed()) {
        return;
      }
      if (busy || play.queue) {
        Wait.frames(repair, 2);
        return;
      }
      medal = undefined;
      if (stepOf(play.opening) || weather(play)) {
        mount(play);
      }
    }
    Wait.frames(repair, 1);
  }

  function arrange(play: Play) {
    // A save during placement can resume without the load callback.
    if (!stepOf(play.opening)) {
      phase.prepareFirstTurn(play);
    }
    busy = true;
    services.loadStep(play, () => {
      progress.stage('Arranging the table');
      layout.stations(play);
      if (!decks.placed() && decks.stage(play) === 'all') {
        rail.show(play);
      }
      layout.advance(play, () => {
        busy = false;
        progress.clear();
        services.snaps.refresh(play);
        if (!stepOf(play.opening)) {
          phase.beginPlay(play);
          return;
        }
        show(play);
      });
    });
  }

  function finish(play: Play, problem?: string) {
    const step = stepOf(play.opening);
    if (!hasOpening(play) || !step) {
      busy = false;
      return;
    }
    if (problem !== undefined) {
      busy = false;
      printToAll(`${problem} ${skipHint}`, gold);
      show(play);
      return;
    }
    let completed = false;
    function advance(issue?: string) {
      if (completed || !play.opening || stepOf(play.opening) !== step) {
        return;
      }
      completed = true;
      busy = false;
      if (issue !== undefined) {
        progress.clear();
        printToAll(issue + ' Flip or turn the setup medallion to retry.', gold);
        show(play);
        return;
      }
      services.terrain.clearGuides(play);
      play.opening.index++;
      arrange(play);
    }
    if (step.kind === 'traitors' || (step.kind === 'treachery' && play.opening.fate)) {
      busy = true;
      progress.stage('Gathering cards');
      try {
        cards.pack(play, advance);
      } catch (error) {
        log(String(error));
        advance('Could not store the cards. Check the cards and the deck case.');
      }
      return;
    }
    advance();
  }

  function after(play: Play, frames: number, action: Task) {
    Wait.frames(() => {
      if (!stepOf(play.opening)) {
        busy = false;
        return;
      }
      try {
        action();
      } catch (error) {
        finish(play, 'Setup paused. Check the pieces and your hands before continuing.');
        log(String(error));
      }
    }, frames);
  }

  function cardAction(play: Play, action: string, seat: number | undefined, color: PlayerColor) {
    if (!hasOpening(play)) {
      return;
    }
    const step = stepOf(play.opening);
    busy = true;
    progress.stage(action === 'reset' ? 'Replacing decks' : 'Dealing cards');
    function done(problem?: string) {
      if (stepOf(play.opening) !== step) {
        return;
      }
      busy = false;
      progress.clear();
      if (problem !== undefined) {
        table.notify(problem, color, gold);
      }
      rail.show(play, step);
    }
    try {
      cards.act(play, action, seat, done);
    } catch (error) {
      log(String(error));
      done('Check the cards on the table and in your hands before continuing.');
    }
  }

  function perform(play: Play, skip: boolean): void {
    const step = stepOf(play.opening);
    if (!step || step.kind === 'storm') {
      return;
    }
    if (step.kind === 'treachery' && decks.dealing()) {
      // A second turn can arrive while the draw pile is still flying in.
      after(play, 2, () => perform(play, skip));
      return;
    }
    if (!skip) {
      if (!prediction.ready(play)) {
        finish(play, 'The predicting faction still needs to lock its choice.');
        return;
      }
      if (needsReady(step) && !services.order.ready(play)) {
        finish(play, 'Flip the remaining crests first.');
        return;
      }
    }
    finish(play);
    return undefined;
  }

  function press(play: Play, piece: GObject, color: PlayerColor) {
    const step = stepOf(play.opening);
    if (!step || play.queue || busy || decks.dealing() || !isDeal(step)) {
      return;
    }
    const [key, seat] = rail.action(piece);
    if (key === undefined) {
      return;
    }
    if (seat !== undefined) {
      cardAction(play, step.kind === 'traitors' ? 'deal' : 'treachery', seat, color);
      return;
    }
    const allowed =
      step.kind === 'traitors'
        ? key === 'deal' || key === 'skills'
        : key === 'treachery' || (key === 'fate' && play.opening?.fate);
    if (key === 'reset' || allowed) {
      services.flat.flash(piece);
      cardAction(play, key, undefined, color);
    }
  }

  function canAdvance(play: Pick<PhasePlay, 'opening' | 'queue'>, color?: PlayerColor) {
    const step = stepOf(play.opening);
    if (play.queue || busy || decks.dealing()) {
      if (color) {
        printToColor('Wait for the table to finish this action.', color);
      }
      return false;
    }
    if (!step) {
      return true;
    }
    if (color) {
      if (step.kind === 'storm') {
        printToColor(
          'Wait for both storm choices. Right-click the medallion to show the prompts again. ' + stormRandomHint,
          color
        );
      } else {
        printToColor(isDeal(step) ? continueHint : 'Finish setup first. ' + skipHint, color);
      }
    }
    return false;
  }

  function phaseChanged(play: Play) {
    if (!play.opening || play.queue || stepOf(play.opening)) {
      return;
    }
    if (!medal && weather(play)) {
      start(play);
      return;
    }
    show(play);
  }

  function isMedal(piece: GObject) {
    return medal && !medal.isDestroyed() && piece.getGUID() === medal.getGUID();
  }

  function number(piece: GObject, color: PlayerColor, count: number, play: Play) {
    if (!isMedal(piece)) {
      return undefined;
    }
    const { opening } = play;
    if (
      !busy &&
      table.participating(color) &&
      opening &&
      stepOf(opening)?.kind === 'traitors' &&
      !opening.manualTraitors &&
      count > 0
    ) {
      opening.count = count;
      show(play);
    }
    return true;
  }

  function rotateWeather(play: Play, color: PlayerColor, flip: boolean, angle: number) {
    const current = play.phaseStep;
    busy = true;
    Wait.frames(() => {
      busy = false;
      if (current !== play.phaseStep || !medal) {
        return;
      }
      function refresh() {
        if (current === play.phaseStep && medal) {
          show(play);
        }
      }
      if (table.participating(color)) {
        if (flip) {
          decks.weatherFlip(play, refresh, services.storm.advance);
        } else {
          decks.weatherTurn(play, angle > 180 ? -1 : 1);
        }
      }
      refresh();
    }, 16);
  }

  function rotate(
    piece: GObject,
    flip: number | boolean,
    oldFlip: number | boolean,
    play: Play,
    color: PlayerColor,
    spin?: number,
    oldSpin?: number
  ) {
    if (!isMedal(piece) || busy) {
      return undefined;
    }
    const angle = spin === undefined || oldSpin === undefined ? 0 : (((spin - oldSpin) % 360) + 360) % 360;
    if (flip === oldFlip && angle === 0) {
      return undefined;
    }
    const step = stepOf(play.opening);
    if (step?.kind === 'forces' && layout.revealing(play)) {
      Wait.frames(() => home(play, piece), 16);
      return printToColor('Wait for the map to settle.', color);
    }
    /* Turning skips the choices as on other steps. Flipping shows the prompts again. */
    if (step?.kind === 'storm' && hasOpening(play)) {
      const act = flip === oldFlip ? placeStorm : firstStorm.again;
      act(play, color);
      Wait.frames(() => home(play, piece), 18);
      return undefined;
    }
    if (!step) {
      if (weather(play)) {
        rotateWeather(play, color, flip !== oldFlip, angle);
      }
      return undefined;
    }
    busy = true;
    after(play, 18, () => {
      home(play, piece);
      if (!table.participating(color)) {
        busy = false;
        return;
      }
      perform(play, flip === oldFlip);
    });
    return undefined;
  }

  function drop(piece: GObject, play: Play, color: PlayerColor) {
    if (!isMedal(piece) || busy) {
      return;
    }
    const position = piece.getPosition();
    home(play, piece);
    if (!stepOf(play.opening) && weather(play) && table.participating(color) && decks.weatherDrop(play, position)) {
      show(play);
    }
  }

  return {
    prepare: (kits: Kit[], plan: GObjectData[], issues: string[]) => prepare(services, kits, plan, issues),
    order: (play: SetupTable) => order(play, phase.order),
    start,
    destroy,
    phase: phaseChanged,
    ready,
    press,
    canAdvance,
    number,
    rotate,
    drop,
  };
}
