import {
  deckMembers,
  handOwner,
  hasHolder,
  isCardOrDeck,
  isHandOrHidden,
  privateZone,
  seatOf,
  zoneSeat,
} from './hands';
import { busy, halt } from './motion';
import { halfCard, traitors } from './openingState';
import { vector } from './vector';

type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  radius: number;
  snap: (this: void, sector: number) => LuaMultiReturn<[VectorTuple, number]>;
  isSkill: (this: void, data: GObjectData) => boolean;
};

/* Saved seats and setup steps start at one. Sector zero is a valid destination. */
type ByGuid<T> = Partial<Record<string, T>>;
type Opening = { index: number; steps?: { kind: string }[]; returned?: ByGuid<number> };
type Play = { queue?: unknown[]; opening?: Opening; ring?: number[] };
type Setup = Play & { opening: Opening };
type Release = { seat: number };
type Spot = { x: number; z: number; heading: number };

const screen = 'dz:traitor:withdrawal';

function active(play: Play | undefined): play is Setup {
  if (!play?.opening || play.queue) {
    return false;
  }
  const { steps, index } = play.opening;
  return steps?.[index - 1]?.kind === 'traitors';
}

/* Deck GUIDs change when cards merge and split. Only track the cards inside. */
function deckIds(piece: GObject) {
  const ids: string[] = [];
  for (const card of deckMembers(piece)) {
    if (card.gm_notes !== traitors) {
      return undefined;
    }
    ids.push(card.guid);
  }
  if (ids.length > 0) {
    return ids;
  }
  return undefined;
}

function traitorCard(piece: GObject) {
  return piece.type === 'Card' && piece.getGMNotes() === traitors;
}

function cards(piece: GObject) {
  if (traitorCard(piece)) {
    return [piece.getGUID()];
  }
  if (piece.type === 'Deck') {
    return deckIds(piece);
  }
  return undefined;
}

function owner(piece: GObject) {
  return handOwner(piece) ?? privateZone(piece);
}

function heldOrLocked(piece: GObject) {
  return piece.getLock() || hasHolder(piece.held_by_color);
}

function loose(piece: GObject) {
  return !piece.isDestroyed() && !heldOrLocked(piece) && owner(piece) === undefined;
}

function sourceOf(piece: GObject, container?: GObject) {
  return container && !container.isDestroyed() ? container : piece;
}

function forget(ids: string[], records?: ByGuid<unknown>) {
  if (records) {
    for (const id of ids) {
      records[id] = undefined;
    }
  }
}

function record(opening: Opening, ids: string[], seat: number) {
  opening.returned ??= {};
  for (const guid of ids) {
    opening.returned[guid] = seat;
  }
}

function near(piece: GObject, { x, z }: Spot) {
  const p = piece.getPosition();
  return (p.x - x) ** 2 + (p.z - z) ** 2 < 1.5 ** 2;
}

function faceDown(piece: GObject) {
  piece.setRotation(vector(0, piece.getRotation().y, 180));
}

function pileHeight(target: Spot, piece: GObject) {
  let height = 1.05;
  for (const other of getObjects()) {
    const stack = other !== piece && cards(other);
    if (stack && near(other, target)) {
      height += stack.length * 2 * halfCard;
    }
  }
  return height;
}

function place(piece: GObject, { x, z, heading }: Spot, height: number) {
  /* Stop a dragged card from spinning or sliding out of the pile. */
  halt(piece);
  piece.setRotation(vector(0, heading, 180));
  piece.setPosition(vector(x, height, z));
}

export function createReturns(services: Services) {
  const pending: ByGuid<number> = {};
  let released: ByGuid<Release> = {};
  let collecting: Partial<Record<number, Spot>> = {};

  /* Skills leave the hand face down too, but stay where the player dropped them. */
  function withdrawal(piece: GObject) {
    const ids = cards(piece);
    if (ids) {
      return ids;
    }
    if (isCardOrDeck(piece) && services.isSkill(piece.getData())) {
      return [];
    }
    return undefined;
  }

  function ringSeat(play: Play, color: string | undefined) {
    const seat = seatOf(services.seats(), color);
    if (seat && play.ring?.[seat - 1] !== undefined) {
      return seat;
    }
    return undefined;
  }

  function remember(play: Play, piece: GObject, color: string) {
    const seat = ringSeat(play, color);
    if (!seat) {
      return;
    }
    pending[piece.getGUID()] ??= seat;
    /* Hide the face while TTS reapplies the pointer's flip. */
    piece.attachHider?.(screen, true);
    piece.held_flip_index = 12;
    faceDown(piece);
  }

  function pick(play: Play | undefined, piece: GObject, color: PlayerColor | undefined, container?: GObject) {
    if (!active(play) || !hasHolder(color)) {
      return;
    }
    const ids = withdrawal(piece);
    if (!ids) {
      return;
    }
    forget(ids, released);
    const from = owner(sourceOf(piece, container));
    if (from === undefined) {
      return;
    }
    forget(ids, play.opening.returned);
    remember(play, piece, from === true ? color : from);
  }

  function withdraw(play: Play | undefined, zone: GObject, piece: GObject) {
    if (!active(play) || !isHandOrHidden(zone)) {
      return;
    }
    const color = piece.held_by_color;
    if (hasHolder(color) && withdrawal(piece)) {
      remember(play, piece, zoneSeat(zone) ?? color);
    }
  }

  function inTransit(piece: GObject) {
    const seat = pending[piece.getGUID()];
    if (seat) {
      return services.seats()[seat - 1];
    }
    return undefined;
  }

  function count(piece: GObject, returned?: ByGuid<number>) {
    /* A manual return takes two frames to settle. Exclude it from the draw straight away. */
    if (!returned && Object.keys(released).length === 0) {
      return 0;
    }
    let n = 0;
    for (const guid of cards(piece) ?? []) {
      if (released[guid] || returned?.[guid]) {
        n++;
      }
    }
    return n;
  }

  function destroy(piece: GObject) {
    pending[piece.getGUID()] = undefined;
  }

  function spot(slot: number): Spot {
    const [point, heading] = services.snap(slot);
    /* Leave room for the opening deck case in the south sector. */
    const radius = slot === 4 ? 11.2 : 12.6;
    return { x: (point[0] * radius) / services.radius, z: (point[2] * radius) / services.radius, heading };
  }

  function belongsToPile(piece: GObject, target: Spot, returned: ByGuid<number>, seat: number) {
    if (piece.isDestroyed() || !isCardOrDeck(piece)) {
      return false;
    }
    if (!near(piece, target)) {
      return false;
    }
    if (!cards(piece)?.every((id) => returned[id] === seat)) {
      return false;
    }
    return loose(piece) && !busy(piece);
  }

  /* TTS may have merged cards in the meantime. Find each pile by its contents. */
  function groupPile(seat: number, target: Spot, returned: ByGuid<number>) {
    const piles: GObject[] = [];
    for (const piece of getObjects()) {
      if (belongsToPile(piece, target, returned, seat)) {
        piles.push(piece);
      }
    }
    if (piles.length < 2) {
      return;
    }
    const stack = group(piles);
    if (stack?.length === 1) {
      place(stack[0], target, 1.05);
    }
  }

  function collect(play: Setup, seat: number, target: Spot) {
    const returned = play.opening.returned;
    if (!returned) {
      return;
    }
    collecting[seat] = target;
    Wait.frames(() => {
      if (collecting[seat] !== target) {
        return;
      }
      collecting[seat] = undefined;
      if (!active(play) || play.opening.returned !== returned) {
        return;
      }
      groupPile(seat, target, returned);
    }, 6);
  }

  function restorePile(play: Setup, seat: number) {
    const slot = play.ring?.[seat - 1];
    if (slot !== undefined && !collecting[seat]) {
      collect(play, seat, spot(slot));
    }
  }

  function restore(play: Play | undefined) {
    if (!active(play) || !play.opening.returned) {
      return;
    }
    for (const seat of Object.values(play.opening.returned)) {
      if (seat !== undefined) {
        restorePile(play, seat);
      }
    }
  }

  function sector(play: Setup, piece: GObject, ids: string[], seat: number) {
    const slot = play.ring?.[seat - 1];
    if (slot === undefined) {
      return;
    }
    const target = spot(slot);
    place(piece, target, pileHeight(target, piece) + (ids.length - 1) * halfCard);
    collect(play, seat, target);
  }

  /* Only a flip in a native hand takes the shortcut. Hidden zones still use drag and drop. */
  function flip(play: Play | undefined, piece: GObject) {
    if (!active(play) || !traitorCard(piece)) {
      return undefined;
    }
    const id = piece.getGUID();
    if (pending[id] || heldOrLocked(piece)) {
      return undefined;
    }
    const seat = ringSeat(play, handOwner(piece));
    if (!seat) {
      return undefined;
    }
    released[id] = undefined;
    record(play.opening, [id], seat);
    sector(play, piece, [id], seat);
    return true;
  }

  function fromRelease(ids: string[], release: Release) {
    return ids.filter((id) => released[id] === release);
  }

  function settle(play: Setup, piece: GObject, ids: string[], release: Release) {
    const matching = fromRelease(ids, release);
    if (matching.length === 0 || !loose(piece)) {
      return;
    }
    record(play.opening, matching, release.seat);
    const sameSeat = ids.every((id) => (released[id]?.seat ?? play.opening.returned?.[id]) === release.seat);
    if (sameSeat) {
      sector(play, piece, ids, release.seat);
    }
  }

  function finishDrop(play: Setup, piece: GObject, ids: string[], release: Release) {
    /* If TTS replaced the card with a deck, find it by the original card IDs. */
    for (const candidate of piece.isDestroyed() ? getObjects() : [piece]) {
      const current = cards(candidate);
      if (current) {
        settle(play, candidate, current, release);
      }
    }
    forget(fromRelease(ids, release), released);
  }

  function waitForHand(play: Setup, piece: GObject, ids: string[], seat: number) {
    const release = { seat };
    for (const guid of ids) {
      released[guid] = release;
    }
    /* Wait for the destination hand or hidden zone to register the drop. */
    Wait.frames(() => {
      if (active(play)) {
        finishDrop(play, piece, ids, release);
      }
    }, 2);
  }

  function drop(play: Play | undefined, piece: GObject) {
    const id = piece.getGUID();
    const seat = pending[id];
    pending[id] = undefined;
    if (!seat) {
      return undefined;
    }
    const visible = owner(piece) === undefined;
    if (visible) {
      faceDown(piece);
    }
    piece.attachHider?.(screen, false);
    if (!active(play)) {
      return undefined;
    }
    const ids = cards(piece);
    if (!ids) {
      return undefined;
    }
    /* Record public returns before a save or a pickup can cancel the delayed move. */
    if (visible) {
      record(play.opening, ids, seat);
    }
    waitForHand(play, piece, ids, seat);
    return true;
  }

  function leave(play: Setup) {
    released = {};
    collecting = {};
    play.opening.returned = undefined;
    /* A held card stays hidden until its drop, even in the next phase. */
    for (const id in pending) {
      if (pending[id] !== undefined) {
        const piece = getObjectFromGUID(String(id));
        if (!piece || !hasHolder(piece.held_by_color)) {
          piece?.attachHider?.(screen, false);
          pending[id] = undefined;
        }
      }
    }
  }

  return { pick, withdraw, inTransit, count, destroy, restore, flip, drop, leave };
}
