import { hasHolder } from './hands';
import { busy } from './motion';
import type { ClockPlay, createMoveClock } from './moveClock';
import { createCrests, placing } from './orderCrests';
import type { CrestServices } from './orderCrests';
import { prepare, revivalRows } from './orderRows';
import type { Row } from './orderRows';
import { taggedSeat } from './ring';
import type { createRing } from './ring';
import type { Row as TankRow } from './tankPieces';
import type { createTurnOrder } from './turnOrder';

export type Turns = NonNullable<ClockPlay['turns']> & {
  sequence: number[];
  revival?: boolean;
  storm?: number;
  faces?: Record<string, boolean>;
};
type Step = { kind: string; ready?: boolean; before?: string };
type Phase = { id: string; before?: string; allPlayersMustBeReady?: boolean };
export type OrderPlay = Omit<ClockPlay, 'order' | 'turns'> & {
  order: Row[];
  turns?: Turns;
  labels?: { name: string }[];
  opening?: { steps: Step[]; index: number; ordered?: boolean };
  phases?: Phase[];
  tanks?: TankRow[];
  suddenDeath?: boolean;
};
type Services = CrestServices & {
  ring: Pick<ReturnType<typeof createRing>, 'home' | 'tracking' | 'faceDown'>;
  clock: Pick<ReturnType<typeof createMoveClock>, 'show' | 'tick'>;
  turnOrder: Pick<ReturnType<typeof createTurnOrder>, 'reorder'>;
};
type Closing = { turns: Turns; wait: number; resetting?: boolean };

export function phaseAt(phases: Phase[] | undefined, index: number) {
  if (phases && phases.length > 0) {
    return phases[((index % phases.length) + phases.length) % phases.length];
  }
  return undefined;
}

function needsTurns(play: OrderPlay, entry?: Phase) {
  if (!entry || entry.before) {
    return entry?.allPlayersMustBeReady;
  }
  switch (entry.id) {
    case 'shipment-and-movement':
    case 'battle':
    case 'mentat-pause':
      return true;
    case 'revival':
      return !play.battle && play.tanks && play.tanks.length > 0 && revivalRows(play).length > 0;
    default:
      return false;
  }
}

function turnMode(phase?: string) {
  return {
    movement: phase === 'shipment-and-movement' || undefined,
    battle: phase === 'battle' || undefined,
    revival: phase === 'revival' || undefined,
  };
}

function begin(play: OrderPlay, step?: string | number, phase?: string): Turns | undefined {
  if (play.result || !play.order || play.order.length === 0 || step === undefined) {
    return undefined;
  }
  const { movement, battle, revival } = turnMode(phase);
  const previous = play.turns;
  if (
    previous?.step === step &&
    (previous.movement || undefined) === movement &&
    previous.battle === battle &&
    previous.revival === revival
  ) {
    return previous;
  }
  const sequence = play.order.map((_, i) => i + 1);
  return { step, movement, battle, revival, sequence, done: [] };
}

function ringTokens() {
  const tokens: Record<number, GObject> = {};
  for (const piece of getObjects()) {
    const seat = taggedSeat(piece.getGMNotes());
    if (seat !== undefined) {
      tokens[seat] = piece;
    }
  }
  return tokens;
}

function atRest(piece?: GObject) {
  if (!piece || piece.isDestroyed() || piece.spawning || piece.loading_custom) {
    return false;
  }
  return !hasHolder(piece.held_by_color) && !busy(piece);
}

/* A player can replace a crest while holding another. Wait for the current full set. */
function settled(rows: Row[]) {
  const tokens = ringTokens();
  for (const row of rows) {
    if (!atRest(tokens[row.seat])) {
      return undefined;
    }
  }
  return tokens;
}

export function createOrder(services: Services) {
  const { ring, clock, turnOrder, table } = services;
  const crests = createCrests(services);
  let closing: Closing | undefined;

  /* Movement and Battle borrow the bidding crests. Restore their original faces on a manual exit. */
  function ringFaces(play: OrderPlay, turns?: Turns) {
    if (!play.ring || !turns || !ring.tracking(turns)) {
      return;
    }
    const faces = (turns.faces ??= {});
    for (const token of getObjects()) {
      const seat = taggedSeat(token.getGMNotes());
      if (seat !== undefined) {
        const key = String(seat);
        faces[key] ??= token.is_face_down === true;
        const down = ring.faceDown(play, seat, faces[key]);
        if (token.is_face_down !== down || busy(token)) {
          ring.home(token, play, seat, undefined, down);
        }
      }
    }
  }

  function follow(play: OrderPlay, turns: Turns, restart?: boolean) {
    const next = turns.sequence.find((id) => !turns.done.includes(id));
    clock.show(play, next, restart);
  }

  function mark(play: OrderPlay, turns: Turns, id: number) {
    closing = undefined;
    const at = turns.done.indexOf(id);
    if (at >= 0) {
      turns.done.splice(at, 1);
      if (turns.movement && turns.elapsed) {
        turns.elapsed[String(play.order[id - 1].seat)] = 0;
      }
    } else {
      turns.done.push(id);
    }
    if (ring.tracking(turns)) {
      follow(play, turns);
      if (turns.done.length === play.order.length) {
        printToAll(turns.battle ? 'All factions have finished their battle turns.' : 'Shipment and Movement complete.');
      }
    }
  }

  /* Give players time to undo the last flip, including a movement timeout. */
  function finishTurns(play: OrderPlay, delta: number) {
    const { turns, order } = play;
    if (!turns || turns.done.length !== order.length || order.length === 0) {
      return undefined;
    }
    if (closing?.turns !== turns) {
      closing = { turns, wait: 0.32 };
    }
    closing.wait -= delta;
    if (closing.wait > 0) {
      return undefined;
    }
    closing.wait = 0.1;
    const tokens = settled(order);
    if (!tokens) {
      return undefined;
    }
    closing.resetting = true;
    let ready = true;
    for (const row of order) {
      const token = tokens[row.seat];
      if (token.is_face_down) {
        ring.home(token, play, row.seat, undefined, false);
        if (busy(token)) {
          ready = false;
        }
      }
    }
    if (ready) {
      /* Completing every turn clears the original bidding marks, even between Movement and Battle. */
      turns.faces = {};
      for (const row of order) {
        turns.faces[String(row.seat)] = false;
      }
      return true;
    }
    return undefined;
  }

  /* Swapping crests changes the remaining order. Finished turns stay on the record. */
  function reorder(play: OrderPlay, swapped?: boolean) {
    const { turns } = play;
    if (turns && ring.tracking(turns)) {
      turnOrder.reorder(play, turns.sequence);
      turns.storm = play.storm;
      follow(play, turns, swapped);
    }
  }

  function tick(play: OrderPlay, delta: number) {
    const { turns } = play;
    if (turns?.storm !== play.storm) {
      reorder(play);
    }
    const expired = clock.tick(play, delta);
    if (turns && expired !== undefined) {
      mark(play, turns, expired);
      ringFaces(play, turns);
    }
  }

  function show(play: OrderPlay, turns: Turns) {
    if (ring.tracking(turns)) {
      ringFaces(play, turns);
      reorder(play);
    } else {
      crests.show(play, turns);
    }
  }

  function track(play: OrderPlay, step?: string | number, phase?: string) {
    const previous = play.turns;
    const turns = begin(play, step, phase);
    play.turns = turns;
    const onRing = ring.tracking(turns);
    if (previous !== turns) {
      closing = undefined;
      if (previous && ring.tracking(previous) && turns && onRing) {
        turns.faces = previous.faces;
      } else {
        ringFaces(play, previous);
      }
    }
    crests.sync(play, previous, !!turns && !onRing, phase === 'revival');
    if (!onRing) {
      clock.show(play);
    }
    if (turns) {
      show(play, turns);
    }
  }

  /* Separate votes can use identical instruction IDs. Save the setup index instead. */
  function setup(play: OrderPlay, step: Step | undefined, index: number) {
    track(play, step && step.kind !== 'prediction' ? 'setup:' + index : undefined);
  }

  function phase(play: OrderPlay) {
    const { opening } = play;
    const step = opening?.steps[opening.index - 1];
    if (opening && step) {
      /* On a fresh deal Opening.start still needs to put these steps in storm order. */
      if (opening.ordered) {
        setup(play, step.ready ? step : undefined, opening.index);
      }
      return;
    }
    const index = play.phaseStep ?? 0;
    const entry = phaseAt(play.phases, index);
    track(play, needsTurns(play, entry) ? index : undefined, entry?.before ? undefined : entry?.id);
  }

  function ready(play: OrderPlay) {
    const { turns } = play;
    /* Phase checks for an open fight. A faction may have no battles. */
    if (!turns || turns.battle || turns.revival || turns.done.length === play.order.length) {
      return true;
    }
    if (crests.missing()) {
      show(play, turns);
    }
    return false;
  }

  function drop(piece: GObject, play: OrderPlay) {
    if (crests.onDrop(piece, play.turns)) {
      if (play.turns) {
        show(play, play.turns);
      }
      return true;
    }
    return undefined;
  }

  function sharedFlip(play: OrderPlay, piece: GObject, color: PlayerColor, flip: number, oldFlip: number) {
    if (ring.tracking(play.turns) && flip !== oldFlip && table.participating(color)) {
      return taggedSeat(piece.getGMNotes());
    }
    return undefined;
  }

  function rotate(
    piece: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number,
    play: OrderPlay
  ) {
    const { turns } = play;
    if (!turns || turns.revival) {
      return undefined;
    }
    const seat = crests.seat(piece) ?? sharedFlip(play, piece, color, flip, oldFlip);
    if (seat === undefined) {
      return undefined;
    }
    const index = table.participating(color) ? play.order.findIndex((row) => row.seat === seat) : -1;
    if (index >= 0) {
      if (flip !== oldFlip) {
        mark(play, turns, index + 1);
      } else if (spin !== oldSpin && placing(play) && !services.revealing(play)) {
        crests.guide(play, play.order[index]);
      }
    }
    Wait.frames(() => {
      if (play.turns === turns && !closing?.resetting) {
        show(play, turns);
      }
    }, 16);
    return true;
  }

  return {
    prepare,
    revivalRows,
    finishTurns,
    reorder,
    tick,
    checklist: crests.checklist,
    setup,
    phase,
    ready,
    seat: crests.seat,
    drop,
    sharedFlip,
    rotate,
  };
}
