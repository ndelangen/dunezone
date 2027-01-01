import { hasHolder, isHandOrHidden } from './hands';
import * as motion from './motion';
import { digits, extraPlate, oldLabel, plateIndex, plateSeat, recipient, well } from './spiceTags';
import { position as setPosition } from './stationModel';
import type { Unplaced } from './stationModel';

type Point = { x: number; z: number };
type Seat = { seat: number; centered?: boolean };
export type SpiceTable = {
  count: number;
  tanks?: readonly Seat[];
  order?: readonly Seat[];
  queue?: GObjectData[];
  later?: GObjectData[];
};
export type Spot = Point & {
  index: number;
  count: number;
  plate?: GObject;
  pile?: GObject;
  busy?: boolean;
  blocked?: boolean;
};
type Place = (this: void, data: Unplaced, across: number, depth: number) => void;
type Services = {
  table: {
    reserveDepth: number;
    shipmentDepth: number;
    station: (this: void, count: number, seat: number, across: number, depth: number) => Point;
    seatYaw: (this: void, count: number, seat: number) => number;
    scale: (this: void, count: number) => number;
    covers: (this: void, zone: GObject, point: Point, inset: number) => boolean;
  };
  medal: {
    reserve: (this: void, troop: { vector: string }, diameter: number) => Unplaced;
    snap: (this: void, plate: GObject, tag: string, yaw: number) => void;
  };
  matches: (this: void, url: string | undefined, path: string) => boolean;
};

const loose = 'dz:snap:spice';
const across = 5.4;
const pitch = 1.4;
const columns = [0, 1, -1, 0.5, -0.5, 1.5, -1.5];
const radius = 0.67;

export function nearPlate(point: Point, spot: Point, distance = 0.45) {
  return (point.x - spot.x) ** 2 + (point.z - spot.z) ** 2 < distance ** 2;
}

export function quantity(pile: GObject) {
  return Math.max(1, pile.getQuantity());
}

function legacyMat({ tanks = [] }: SpiceTable, seat: number) {
  /* As in the original save, stop at the first missing seat entry. */
  for (const row of tanks) {
    if (row.seat === seat && !row.centered) {
      return true;
    }
  }
  return false;
}

function cannotSlide(piece: GObject) {
  return piece.interactable === false || piece.getLock() || hasHolder(piece.held_by_color);
}

function occupy(spot: Spot, piece: GObject, flying: boolean) {
  if (spot.pile && spot.pile.memo !== piece.memo) {
    spot.blocked = true;
  }
  spot.pile = piece;
  spot.count += quantity(piece);
  if (flying || cannotSlide(piece)) {
    spot.busy = true;
  }
}

function registerPlate(row: Spot[], seat: number, tag: string, piece: GObject) {
  if (tag === well + seat) {
    row[0].plate = piece;
    return true;
  }
  const index = plateIndex(tag, seat);
  const spot = index === undefined ? undefined : row[index - 1];
  if (!spot) {
    return false;
  }
  if (spot.plate) {
    piece.destruct();
  } else {
    spot.plate = piece;
  }
  return true;
}

/* Leave held and split stacks where they are. Take the outermost whole pile first. */
function takePile(row: Spot[], gap: Spot) {
  for (let i = row.length - 1; i >= gap.index; i--) {
    const other = row[i];
    const { pile } = other;
    const movable = pile && !other.busy && !other.blocked;
    if (movable && other.count === quantity(pile)) {
      other.pile = undefined;
      return pile;
    }
  }
  return undefined;
}

type Present = Partial<Record<number, boolean>>;

/* An earlier table used a label and a faction crest in place of the well. */
function obsolete(present: Present, matches: Services['matches'], tag: string, data: GObjectData) {
  const label = tag.startsWith(oldLabel);
  if (!label && !tag.startsWith(well)) {
    return false;
  }
  const seat = digits(tag.slice(label ? oldLabel.length : well.length));
  if (seat === undefined) {
    return false;
  }
  if (present[seat]) {
    return true;
  }
  const mesh: { MeshURL?: string } | undefined = data.CustomMesh;
  present[seat] = !label && !!mesh && matches(mesh.MeshURL, '/obj/medal/reserve.obj');
  return !present[seat];
}

function prune(present: Present, matches: Services['matches'], queue: GObjectData[] = []) {
  for (let i = queue.length - 1; i >= 0; i--) {
    if (obsolete(present, matches, queue[i].GMNotes ?? '', queue[i])) {
      queue.splice(i, 1);
    }
  }
}

export function createSpiceSpot({ table, medal, matches }: Services) {
  let active: SpiceTable | undefined;
  const scheduled: Partial<Record<number, boolean>> = {};
  const flights: Partial<Record<string, number>> = {};

  function plateData(seat: number) {
    const data = medal.reserve({ vector: '/obj/icon/spice.obj' }, radius * 2);
    data.GMNotes = well + seat;
    data.Locked = true;
    data.DragSelectable = false;
    data.Tooltip = false;
    return data;
  }

  function place(put: Place, seat: number) {
    put(plateData(seat), across, table.reserveDepth);
  }

  function position(play: SpiceTable, seat: number, index: number) {
    const column = columns[index - 1];
    if (column === undefined) {
      return undefined;
    }
    /* Legacy mats fit just six plates beside the flat alliance card. */
    if (legacyMat(play, seat)) {
      if (index <= 6) {
        return table.station(play.count, seat, 2.28 + ((index - 1) % 3) * pitch, 7.6 + (index > 3 ? pitch : 0));
      }
      return undefined;
    }
    const depth = index > 3 ? table.shipmentDepth : table.reserveDepth;
    return table.station(play.count, seat, across + column * pitch, depth);
  }

  function replacement(play: SpiceTable, seat: number, index: number, point: Point) {
    const data = plateData(seat);
    if (index > 1) {
      data.GMNotes = `${extraPlate}${seat}:${index}`;
    }
    const t = data.Transform;
    const scale = table.scale(play.count);
    setPosition(data, point.x, 0.51, point.z, table.seatYaw(play.count, seat));
    t.scaleX *= scale;
    t.scaleY *= scale;
    t.scaleZ *= scale;
    return data;
  }

  function move(piece: GObject, spot: Spot, height: number, rotation?: VectorTuple) {
    const id = piece.getGUID();
    flights[id] = spot.index;
    motion.home(piece, [spot.x, height, spot.z], rotation, () => {
      flights[id] = undefined;
      changed(piece);
    });
  }

  /* Reserve the destination in flight. Once tiles stack, TTS can replace their GUIDs. */
  function reserveFlight(row: Spot[], piece: GObject, payment: boolean) {
    const target = payment && motion.busy(piece) ? flights[piece.getGUID()] : undefined;
    if (target === undefined) {
      return false;
    }
    const spot = row[target - 1];
    if (spot !== undefined) {
      occupy(spot, piece, true);
    }
    return true;
  }

  function blocksPlate(spot: Spot, point: Point, zone: GObject | undefined, inset: number) {
    if (nearPlate(point, spot, 0.94)) {
      return true;
    }
    return zone !== undefined && table.covers(zone, spot, inset);
  }

  function locate(row: Spot[], piece: GObject, payment: boolean, inset: number) {
    if (reserveFlight(row, piece, payment)) {
      return;
    }
    const zone = isHandOrHidden(piece) ? piece : undefined;
    const p = piece.getPosition();
    for (const spot of row) {
      if (payment && nearPlate(p, spot)) {
        occupy(spot, piece, false);
      } else if (blocksPlate(spot, p, zone, inset)) {
        spot.blocked = true;
      }
    }
  }

  function emptyRow(play: SpiceTable, seat: number) {
    const result: Spot[] = [];
    for (let index = 1; index <= columns.length; index++) {
      const p = position(play, seat, index);
      if (!p) {
        break;
      }
      result.push({ x: p.x, z: p.z, index, count: 0 });
    }
    return result;
  }

  function row(play: SpiceTable, seat: number, pieces: GObject[], ignore?: GObject) {
    const inset = -radius * table.scale(play.count);
    const result = emptyRow(play, seat);
    for (const piece of pieces) {
      const tag = piece.getGMNotes();
      if (!registerPlate(result, seat, tag, piece) && piece !== ignore) {
        const payment = tag === 'dz:spice' && recipient(piece) === seat;
        locate(result, piece, payment, inset);
      }
    }
    return result;
  }

  function snap(plate: GObject, tag: string) {
    plate.interactable = false;
    medal.snap(plate, tag, 180);
  }

  function updatePlate(play: SpiceTable, seat: number, spot: Spot) {
    const { index, plate, pile } = spot;
    if (index === 1 && !plate) {
      return;
    }
    if (pile?.memo !== undefined) {
      snap(plate ?? spawnObjectData({ data: replacement(play, seat, index, spot) }), pile.memo);
    } else if (plate) {
      if (index === 1) {
        medal.snap(plate, loose, 180);
      } else {
        plate.destruct();
      }
    }
  }

  function refresh(play: SpiceTable, seat: number) {
    const spots = row(play, seat, getObjects());
    for (const spot of spots) {
      if (!spot.pile && !spot.blocked) {
        spot.pile = takePile(spots, spot);
        if (spot.pile) {
          move(spot.pile, spot, 0.68);
        }
      }
      updatePlate(play, seat, spot);
    }
  }

  function schedule(seat?: number) {
    if (!active || seat === undefined) {
      return;
    }
    if (seat < 1 || seat > active.count) {
      return;
    }
    if (scheduled[seat]) {
      return;
    }
    scheduled[seat] = true;
    Wait.frames(() => {
      scheduled[seat] = undefined;
      if (active) {
        refresh(active, seat);
      }
    }, 3);
  }

  function changed(piece: GObject) {
    schedule(recipient(piece));
  }

  function restorePlate(present: Present, piece: GObject) {
    const tag = piece.getGMNotes() ?? '';
    schedule(plateSeat(tag));
    if (tag.startsWith(oldLabel) || tag.startsWith(well)) {
      if (obsolete(present, matches, tag, piece.getData())) {
        piece.destruct();
      } else {
        snap(piece, loose);
      }
    }
  }

  function addWell(play: SpiceTable, seat: number) {
    const data = replacement(play, seat, 1, position(play, seat, 1)!);
    const queue = play.later ?? play.queue;
    if (queue) {
      queue.push(data);
    } else {
      snap(spawnObjectData({ data }), loose);
    }
  }

  /* A station can be waiting for the opening storm, mid-deal or already on the table. */
  function restore(play: SpiceTable) {
    active = play;
    const present: Present = {};
    for (const { seat } of play.order ?? play.tanks ?? []) {
      present[seat] = false;
    }
    for (const piece of getObjects()) {
      restorePlate(present, piece);
    }
    prune(present, matches, play.queue);
    prune(present, matches, play.later);
    for (let seat = 1; seat <= play.count; seat++) {
      if (present[seat] === false) {
        addWell(play, seat);
      }
    }
  }

  return { loose, place, position, recipient, move, row, changed, restore };
}
