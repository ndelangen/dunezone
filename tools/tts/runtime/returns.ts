import { deckMembers, handOwner, hasHolder, isHandOrHidden, isSeatColor } from './hands';

type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  radius: number;
  snap: (this: void, sector: number) => LuaMultiReturn<[VectorTuple, number]>;
  busy: (this: void, piece: GObject) => boolean;
  isSkill: (this: void, data: GObjectData) => boolean;
};

// Saved seats and setup steps start at one. Sector zero is a valid destination.
type ByGuid<T> = Partial<Record<string, T>>;
type Opening = { index: number; steps?: { kind: string }[]; returned?: ByGuid<number> };
type Play = { queue?: unknown[]; opening?: Opening; ring?: number[] };
type Setup = Play & { opening: Opening };
type Release = { seat: number };
type Spot = { x: number; z: number; heading: number };

const traitors = 'dz:traitors';
const screen = 'dz:traitor:withdrawal';

function active(play: Play | undefined): play is Setup {
  if (!play || play.queue || !play.opening) {
    return false;
  }
  const { steps, index } = play.opening;
  return steps?.[index - 1]?.kind === 'traitors';
}

// Deck GUIDs change when cards merge and split. Only track the cards inside.
function cards(piece: GObject): string[] | undefined {
  if (piece.type === 'Card' && piece.getGMNotes() === traitors) {
    return [piece.getGUID()];
  }
  if (piece.type !== 'Deck') {
    return;
  }
  const ids: string[] = [];
  for (const card of deckMembers(piece)) {
    if (card.gm_notes !== traitors) {
      return;
    }
    ids.push(card.guid);
  }
  if (ids.length > 0) {
    return ids;
  }
}

function owner(piece: GObject): string | true | undefined {
  const color = handOwner(piece);
  if (color) {
    return color;
  }
  for (const zone of piece.getZones()) {
    // A private zone without a color still protects its contents.
    if (isHandOrHidden(zone)) {
      return zone.getData().FogColor ?? true;
    }
  }
}

function loose(piece: GObject) {
  return !piece.isDestroyed() && !piece.getLock() && !hasHolder(piece.held_by_color) && owner(piece) === undefined;
}

function near(piece: GObject, { x, z }: Spot) {
  const p = piece.getPosition();
  return (p.x - x) ** 2 + (p.z - z) ** 2 < 1.5 ** 2;
}

function vector(x: number, y: number, z: number): VectorInput {
  return { 1: x, 2: y, 3: z };
}

function place(piece: GObject, { x, z, heading }: Spot, height: number) {
  // Stop a dragged card from spinning or sliding out of the pile.
  piece.setVelocity(vector(0, 0, 0));
  piece.setAngularVelocity(vector(0, 0, 0));
  piece.setRotation(vector(0, heading, 180));
  piece.setPosition(vector(x, height, z));
}

export function createReturns(services: Services) {
  const pending: ByGuid<number> = {};
  let released: ByGuid<Release> = {};
  let collecting: Partial<Record<number, Spot>> = {};

  // Skills leave the hand face down too, but stay where the player dropped them.
  function skill(piece: GObject) {
    return (piece.type === 'Card' || piece.type === 'Deck') && services.isSkill(piece.getData());
  }

  function ringSeat(play: Play, color: string | undefined) {
    if (!isSeatColor(color)) {
      return;
    }
    let seat = 0;
    for (const owner of services.seats()) {
      seat++;
      if (owner === color && play.ring?.[seat - 1] !== undefined) {
        return seat;
      }
    }
  }

  function remember(play: Play, piece: GObject, color: string) {
    const seat = ringSeat(play, color);
    if (!seat) {
      return;
    }
    pending[piece.getGUID()] ??= seat;
    // Hide the face while TTS reapplies the pointer's flip.
    piece.attachHider?.(screen, true);
    piece.held_flip_index = 12;
    piece.setRotation(vector(0, piece.getRotation().y, 180));
  }

  function pick(play: Play | undefined, piece: GObject, color: PlayerColor | undefined, container?: GObject) {
    if (!active(play) || !hasHolder(color)) {
      return;
    }
    const ids = cards(piece) ?? (skill(piece) ? [] : undefined);
    if (!ids) {
      return;
    }
    for (const guid of ids) {
      released[guid] = undefined;
    }
    const from = owner(container && !container.isDestroyed() ? container : piece);
    if (from === undefined) {
      return;
    }
    const returned = play.opening.returned;
    if (returned) {
      for (const guid of ids) {
        returned[guid] = undefined;
      }
    }
    remember(play, piece, from === true ? color : from);
  }

  function withdraw(play: Play | undefined, zone: GObject, piece: GObject) {
    if (!active(play) || !isHandOrHidden(zone) || !(cards(piece) || skill(piece))) {
      return;
    }
    const color = piece.held_by_color;
    if (hasHolder(color)) {
      remember(play, piece, zone.getData().FogColor ?? color);
    }
  }

  function inTransit(piece: GObject) {
    const seat = pending[piece.getGUID()];
    if (seat) {
      return services.seats()[seat - 1];
    }
  }

  function count(piece: GObject, returned?: ByGuid<number>) {
    // A manual return takes two frames to settle. Exclude it from the draw straight away.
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
    // Leave room for the opening deck case in the south sector.
    const radius = slot === 4 ? 11.2 : 12.6;
    return { x: (point[0] * radius) / services.radius, z: (point[2] * radius) / services.radius, heading };
  }

  // TTS may have merged cards in the meantime. Find each pile by its contents.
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
      const piles: GObject[] = [];
      for (const piece of getObjects()) {
        if (!piece.isDestroyed() && (piece.type === 'Card' || piece.type === 'Deck') && near(piece, target)) {
          const ids = cards(piece);
          if (ids?.every((id) => returned[id] === seat) && loose(piece) && !services.busy(piece)) {
            piles.push(piece);
          }
        }
      }
      if (piles.length < 2) {
        return;
      }
      const stack = group(piles);
      if (stack?.length === 1) {
        place(stack[0], target, 1.05);
      }
    }, 6);
  }

  function restore(play: Play | undefined) {
    if (!active(play) || !play.opening.returned) {
      return;
    }
    for (const seat of Object.values(play.opening.returned)) {
      if (seat !== undefined && !collecting[seat]) {
        const slot = play.ring?.[seat - 1];
        if (slot !== undefined) {
          collect(play, seat, spot(slot));
        }
      }
    }
  }

  function sector(play: Setup, piece: GObject, ids: string[], seat: number) {
    const slot = play.ring?.[seat - 1];
    if (slot === undefined) {
      return;
    }
    const target = spot(slot);
    let height = 1.05;
    for (const other of getObjects()) {
      const stack = other !== piece && cards(other);
      if (stack && near(other, target)) {
        height += stack.length * 0.0272;
      }
    }
    place(piece, target, height + (ids.length - 1) * 0.0136);
    collect(play, seat, target);
  }

  // Only a flip in a native hand takes the shortcut. Hidden zones still use drag and drop.
  function flip(play: Play | undefined, piece: GObject) {
    if (!active(play) || piece.type !== 'Card' || piece.getGMNotes() !== traitors) {
      return;
    }
    const id = piece.getGUID();
    if (pending[id] || piece.getLock() || hasHolder(piece.held_by_color)) {
      return;
    }
    const seat = ringSeat(play, handOwner(piece));
    if (!seat) {
      return;
    }
    released[id] = undefined;
    play.opening.returned ??= {};
    play.opening.returned[id] = seat;
    sector(play, piece, [id], seat);
    return true;
  }

  function settle(play: Setup, piece: GObject, ids: string[], release: Release) {
    const returned = play.opening.returned ?? {};
    let matching = false;
    let sameSeat = true;
    for (const guid of ids) {
      const origin = released[guid];
      if (origin === release) {
        matching = true;
      }
      if ((origin?.seat ?? returned[guid]) !== release.seat) {
        sameSeat = false;
      }
    }
    if (!matching || !loose(piece)) {
      return;
    }
    for (const guid of ids) {
      if (released[guid] === release) {
        returned[guid] = release.seat;
      }
    }
    play.opening.returned = returned;
    if (sameSeat) {
      sector(play, piece, ids, release.seat);
    }
  }

  function drop(play: Play | undefined, piece: GObject) {
    const id = piece.getGUID();
    const seat = pending[id];
    pending[id] = undefined;
    if (!seat) {
      return;
    }
    const visible = owner(piece) === undefined;
    if (visible) {
      piece.setRotation(vector(0, piece.getRotation().y, 180));
    }
    piece.attachHider?.(screen, false);
    if (!active(play)) {
      return;
    }
    const ids = cards(piece);
    if (!ids) {
      return;
    }
    // Record public returns before a save or a pickup can cancel the delayed move.
    if (visible) {
      play.opening.returned ??= {};
      for (const guid of ids) {
        play.opening.returned[guid] = seat;
      }
    }
    const release = { seat };
    for (const guid of ids) {
      released[guid] = release;
    }
    // Wait for the destination hand or hidden zone to register the drop.
    Wait.frames(() => {
      if (!active(play)) {
        return;
      }
      // If TTS replaced the card with a deck, find it by the original card IDs.
      for (const candidate of piece.isDestroyed() ? getObjects() : [piece]) {
        const current = cards(candidate);
        if (current) {
          settle(play, candidate, current, release);
        }
      }
      for (const guid of ids) {
        if (released[guid] === release) {
          released[guid] = undefined;
        }
      }
    }, 2);
    return true;
  }

  function leave(play: Setup) {
    released = {};
    collecting = {};
    play.opening.returned = undefined;
    // A held card stays hidden until its drop, even in the next phase.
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
