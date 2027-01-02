import { wrap } from './animation';
import { stripMarkup } from './label';
import type { createOrder } from './order';
import type { Row } from './orderRows';
import { createCoins, home, position } from './phaseCoins';
import type { CoinServices } from './phaseCoins';
import { createTrack, phaseLabel, setup, setupHeading, setupLabel, shortTitle, skipStorm, view } from './phaseTrack';
import type { Arrange, PhaseEntry, PhasePlay } from './phaseTrack';
import type { Occupant } from './seatPlan';
import { vector } from './vector';

type CanAdvance = (this: void, play: PhasePlay, color?: PlayerColor) => boolean;
type Override = { from: number; to: number; color: PlayerColor; player: Occupant };
type Services = CoinServices & {
  lastTurn: number;
  arrange: Arrange;
  seats: (this: void) => readonly PlayerSeatColor[];
  order: Pick<ReturnType<typeof createOrder>, 'ready' | 'finishTurns'> & {
    revivalPending: (this: void, play: PhasePlay) => Row[];
  };
  clock: {
    controls: (this: void, play: PhasePlay, coin: GObject, refresh: (this: void, play: PhasePlay) => void) => void;
  };
  occupant: (this: void, color: PlayerColor) => Occupant;
  request: (this: void, play: PhasePlay, coin: GObject, color: PlayerColor, delta: number) => void;
};

const hints: Record<string, string> = {
  storm: 'Flip the weather coin to reveal a card. You can also drag the storm or type a distance on its marker.',
  'spice-blow': 'Flip the weather coin to reveal a card. Turn to switch discard piles.',
  'choam-charity': 'Flip your crest for one spice from the bank, or type the amount on your crest.',
  bidding:
    'Bid or pass on the centre dial. Flip your crest to sit out. Find hand counts and History below the current card, beside the reserve slot.',
  revival:
    'Click the gold figure for your free troops. To help another faction, type a count on its stack in the Tanks. Hover over the figure to check progress.\nRight-click a waiting crest to pass or mark a revival. Right-click the figure to undo either choice.',
  'shipment-and-movement':
    'Gold arrows mark the first face-up crest in storm order. Flip it when done. It flips after three minutes. Flip it back for more time. The last flip resets the crests and advances the phase.',
  battle:
    'Flip your rim crest when you finish all your battles. The phase advances when everyone is done and the last battle closes.\nDrop the marker on a territory. Flip a side to claim it, then flip that side when ready. Both plans reveal together. The spice you set aside goes to the bank. Settle any other cost by hand.',
  'spice-collection': 'Drop your crest on a spice pile to collect it.',
  'mentat-pause':
    "Drop the winners' turn crests on the wreath and flip it to declare victory. To keep playing, flip each faction's crest when ready.",
};

function hint(entry: PhaseEntry, suddenDeath?: boolean) {
  const help = entry.before ? (entry.instructions ?? '') : (hints[entry.id] ?? '');
  return suddenDeath ? help + "\nTo declare victory, drop the winners' rim crests on the wreath and flip it." : help;
}

function heading(play: PhasePlay) {
  return play.suddenDeath ? 'Sudden death' : 'Turn ' + (1 + Math.floor((play.phaseStep ?? 0) / play.phases.length));
}

function victoryLabel(result: NonNullable<PhasePlay['result']>) {
  if (result.kind === 'alliance') {
    return 'Alliance victory';
  }
  return result.kind === 'faction' ? 'Victory' : 'No winner';
}

export function createPhase(services: Services) {
  const { order, table, seats, arrange, request } = services;
  const coins = createCoins(services);
  const track = createTrack(services.lastTurn, arrange);
  let spinning: GObject | undefined;
  let override: Override | undefined;

  function setupTitle(play: PhasePlay) {
    const opening = setup(play);
    const title = coins.page().parts.title;
    if (opening && title && !title.isDestroyed()) {
      title.TextTool?.setValue(setupHeading(play, opening));
      return true;
    }
    return undefined;
  }

  function revivalTitle(play: PhasePlay, remaining: number) {
    const title = coins.page().parts.title;
    if (!title || title.isDestroyed() || play.result) {
      return;
    }
    const phase = play.phases[(play.phaseStep ?? 0) % play.phases.length];
    const status = remaining === 0 ? 'all ready' : `${remaining} not ready`;
    title.TextTool?.setValue(`${heading(play)} / ${phaseLabel(phase.label)} (${status})`);
  }

  function controls(coin: GObject, play: PhasePlay, help: string) {
    const step = play.phaseStep ?? 0;
    const { forward, back, keys } = track.controls(play);
    function option(name: string, delta: number) {
      coin.addContextMenuItem(name, (color) => {
        if (play.phaseStep === step) {
          request(play, coin, color, delta);
        }
      });
    }
    option(forward, 1);
    option(back, -1);
    const entry = play.phases[step % play.phases.length];
    if (!entry.before && entry.id === 'shipment-and-movement') {
      services.clock.controls(play, coin, refresh);
    }
    coin.setDescription(keys + (help !== '' ? '\n' + help : ''));
  }

  function showPhase(play: PhasePlay, coin: GObject, entry: PhaseEntry, active: boolean) {
    let name = phaseLabel(entry.label);
    const help = hint(entry, play.suddenDeath);
    coin.clearContextMenu();
    coin.highlightOff();
    coin.setLock(!active || play.result !== undefined || play.queue !== undefined);
    coin.setColorTint(active ? coins.gold : coins.ivory);
    if (!active) {
      coin.setName(name);
      coin.setDescription(help);
      return;
    }
    if (play.result) {
      name = victoryLabel(play.result);
      coin.setDescription('Flip the wreath to resume play.');
    } else {
      controls(coin, play, help);
    }
    const prefix = heading(play) + '  /  ';
    coin.setName(prefix + name);
    if (!play.result && play.turns?.revival && play.turns.step === play.phaseStep) {
      revivalTitle(play, order.revivalPending(play).length);
    } else {
      coins.page().parts.title.TextTool?.setValue(prefix + shortTitle(name));
    }
  }

  function refresh(play: PhasePlay): void {
    const page = coins.page();
    const { parts } = page;
    if (!parts.title || parts.title.isDestroyed()) {
      return;
    }
    const { first, count, current } = view(play);
    const opening = setup(play);
    if (!opening) {
      for (let i = 1; i <= count; i++) {
        showPhase(play, parts[String(i)], play.phases[first + i - 1], i === current);
      }
      return;
    }
    if (first !== page.first || count !== page.count || page.steps !== opening.ordered) {
      start(play);
      return;
    }
    setupTitle(play);
    for (let i = 1; i <= count; i++) {
      coins.showSetup(parts[String(i)], opening, i, current);
    }
    return undefined;
  }

  function start(play: PhasePlay) {
    if (!play.map || !getObjectFromGUID(play.map) || !play.phases || play.phases.length === 0) {
      return;
    }
    play.phaseStep ??= 0;
    spinning = undefined;
    override = undefined;
    coins.start(play);
    refresh(play);
  }

  function select(play: PhasePlay, target: number) {
    if (track.select(play, target)) {
      start(play);
    } else {
      refresh(play);
    }
  }

  function remind(pending: Row[], color: PlayerColor) {
    const names = pending.map((row) => {
      const name = stripMarkup(row.name, '');
      const seat = seats()[row.seat - 1];
      table.notify('Your revival is still open. Take it now or right-click your crest above the phases to pass.', seat);
      return name !== '' ? name : seat;
    });
    table.notify(`Revival is still open for ${names.join(', ')}. Repeat the same move to advance anyway.`, color);
  }

  function allowed(play: PhasePlay, color: PlayerColor, target: number, canAdvance: CanAdvance) {
    if (play.battle) {
      table.notify('Finish the battle first.', color);
      return false;
    }
    if (play.result) {
      table.notify('Flip the wreath to resume play first.', color);
      return false;
    }
    if (target < 0) {
      table.notify('This is the first phase of turn 1.', color);
      return false;
    }
    return canAdvance(play, color);
  }

  /* A skip needs the same player to repeat the same move. */
  function confirmSkip(play: PhasePlay, color: PlayerColor, target: number) {
    const player = services.occupant(color);
    if (
      override &&
      override.from === play.phaseStep &&
      override.to === target &&
      override.color === color &&
      override.player === player
    ) {
      override = undefined;
      return true;
    }
    const attempt = { from: play.phaseStep ?? 0, to: target, color, player };
    override = attempt;
    Wait.frames(() => {
      if (override === attempt) {
        override = undefined;
      }
    }, 240);
    return false;
  }

  function proceed(play: PhasePlay, color: PlayerColor, target: number, canAdvance: CanAdvance) {
    if (!allowed(play, color, target, canAdvance)) {
      return false;
    }
    const pending = play.turns?.revival ? order.revivalPending(play) : undefined;
    if (pending ? pending.length === 0 : order.ready(play)) {
      override = undefined;
      return true;
    }
    if (confirmSkip(play, color, target)) {
      return true;
    }
    if (pending) {
      remind(pending, color);
    } else {
      table.notify('Some crests are still pending. Repeat now to advance anyway.', color);
    }
    return false;
  }

  function isCoin(piece: GObject) {
    return coins.indexOf(piece) !== undefined;
  }

  function destroy(piece: GObject, play: PhasePlay) {
    if (!coins.owns(piece)) {
      return;
    }
    const page = coins.page();
    Wait.frames(() => {
      // Changing pages removes spare coins on purpose.
      if (coins.page() === page && piece.isDestroyed()) {
        start(play);
      }
    }, 1);
  }

  function drop(piece: GObject, play: PhasePlay) {
    if (coins.isInfo(piece)) {
      coins.placeInfo();
      return;
    }
    const source = coins.indexOf(piece);
    if (source === undefined || spinning === piece) {
      return;
    }
    const { count, current } = view(play);
    home(piece, position(source, count, setup(play) && source === current ? -4 : 0));
    refresh(play);
  }

  /* TTS sends the same event for hovered and held pieces. Consume the gesture before physics turns the coin. */
  function turn(
    piece: GObject,
    play: PhasePlay,
    color: PlayerColor,
    spin: number,
    flip: number,
    oldSpin: number,
    oldFlip: number
  ) {
    if (coins.isInfo(piece)) {
      return true;
    }
    if (!isCoin(piece)) {
      return false;
    }
    const yaw = wrap(spin - oldSpin);
    if (flip === oldFlip && yaw !== 0) {
      request(play, piece, color, yaw > 180 ? -1 : 1);
    }
    return true;
  }

  function finishTurns(play: PhasePlay, delta: number, canAdvance: CanAdvance) {
    const { turns } = play;
    if (
      !turns ||
      turns.step !== play.phaseStep ||
      turns.done.length !== play.order.length ||
      spinning ||
      play.queue ||
      play.battle ||
      play.result ||
      play.auction?.standalone
    ) {
      return undefined;
    }
    if (canAdvance(play) && order.finishTurns(play, delta)) {
      override = undefined;
      select(play, skipStorm(play, play.phaseStep + 1, 1));
      return true;
    }
    return undefined;
  }

  function spinCoin(play: PhasePlay, piece: GObject, delta: number, accepted: boolean) {
    const page = coins.page();
    spinning = piece;
    piece.setLock(true);
    function animate(frame: number) {
      if (page !== coins.page()) {
        return;
      }
      if (frame < 14 && !piece.isDestroyed()) {
        const angle = (accepted ? 18 : 7) * delta * Math.sin((Math.PI * frame) / 14);
        piece.setRotation(vector(0, angle, 0));
        Wait.frames(() => animate(frame + 1), 1);
      } else {
        spinning = undefined;
        if (!piece.isDestroyed()) {
          piece.setRotation(vector(0, 0, 0));
          if (!accepted && !play.result) {
            piece.setLock(false);
          }
        }
      }
    }
    animate(1);
  }

  function step(play: PhasePlay, piece: GObject, color: PlayerColor, delta: number, canAdvance: CanAdvance) {
    if (spinning || play.queue || piece.isDestroyed() || piece.getLock()) {
      return undefined;
    }
    if (coins.indexOf(piece) !== view(play).current || !table.participating(color)) {
      return undefined;
    }
    const target = skipStorm(play, (play.phaseStep ?? 0) + delta, delta);
    const accepted = proceed(play, color, target, canAdvance);
    const page = coins.page();
    if (accepted) {
      select(play, target);
    }
    if (page === coins.page()) {
      spinCoin(play, piece, delta, accepted);
    }
    return accepted;
  }

  return {
    style: coins.style,
    currentSpot: coins.currentSpot,
    setupSpot: coins.setupSpot,
    setupLabel,
    setupTitle,
    revivalTitle,
    refresh,
    order: arrange,
    start,
    at: coins.at,
    prepareFirstTurn: track.prepareFirstTurn,
    resume: track.resume,
    isCoin,
    isInfo: coins.isInfo,
    destroy,
    drop,
    turn,
    finishTurns,
    step,
  };
}
