import { rad } from './revealPose';

type Point = { x: number; z: number };
type Disk = Point & { radius: number };
type Heading = { c: number; s: number };
type Box = Point & Heading & { half: number; deep: number };
type Shape = Disk | Box;
type Battle = { point?: Point; center?: Point };
type Spot = Point & {
  sx: number;
  sz: number;
  yaw: number;
  cardYaw?: number;
  shiftX?: number;
  shiftZ?: number;
  wheel?: string;
  home?: Point;
  cards: Destination[];
};
type Plan = {
  spot: Spot;
  wheel?: GObject;
  pieces?: { kind: string; guid?: string }[];
  cardCount?: number;
};
export type Destination = Point & { yaw: number; y?: number; leader?: boolean };

/* Full-size cards need the same space at every table size. */
const width = 2.12;
const depth = 3.25;
const corner = Math.sqrt(width ** 2 + depth ** 2) / 2;
const epsilon = 0.0001;
const scenery: Record<string, boolean> = {
  map: true,
  terrain: true,
  letters: true,
  storm: true,
  decal: true,
  inlay: true,
  table: true,
  hand: true,
  private: true,
  bribes: true,
  beacon: true,
  battle: true,
};

function sceneryTag(tag: string) {
  if (!tag.startsWith('dz:')) {
    return false;
  }
  const end = tag.indexOf(':', 3);
  return scenery[tag.slice(3, end < 0 ? tag.length : end)] === true;
}

function bounds(piece: GObject) {
  if (piece.type === '3DText' || sceneryTag(piece.getGMNotes() ?? '')) {
    return undefined;
  }
  return piece.getBounds?.() ?? (piece.type !== undefined ? piece.getBoundsNormalized() : undefined);
}

function heading(yaw: number): Heading {
  const angle = rad * yaw;
  return { c: Math.cos(angle), s: Math.sin(angle) };
}

function extents(c: number, s: number, half: number, deep: number) {
  return { x: c * half + s * deep, z: s * half + c * deep };
}

function overlaps(slot: Destination, reach: Point, box: Bounds, p?: Vector) {
  if (!p || p.y <= 0) {
    return false;
  }
  return Math.abs(p.x - slot.x) < reach.x + box.size.x / 2 && Math.abs(p.z - slot.z) < reach.z + box.size.z / 2;
}

function blocks(piece: GObject, slot: Destination, reach: Point, prefix: string) {
  const box = piece.memo?.startsWith(prefix) ? undefined : bounds(piece);
  if (!box) {
    return false;
  }
  const center = box.center ?? piece.getPosition();
  return overlaps(slot, reach, box, center) || overlaps(slot, reach, box, piece.getPositionSmooth?.());
}

/* Recheck at settlement. A new piece can fill an empty slot during the battle. */
export function blocked(slot: Destination, objects: GObject[], prefix: string) {
  const { c, s } = heading(slot.yaw);
  const reach = extents(Math.abs(c), Math.abs(s), width / 2, depth / 2);
  return objects.some((piece) => blocks(piece, slot, reach, prefix));
}

function boxAt(x: number, z: number, half: number, deep: number): Box {
  return { x, z, half, deep, c: 1, s: 0 };
}

type AddBox = (x: number, z: number, w: number, d: number) => void;

function aboveTable(point?: Vector, fallback?: Vector) {
  return (point?.y ?? fallback?.y ?? 0) > 0;
}

function measure(piece: GObject, add: AddBox) {
  const box = bounds(piece);
  if (!box?.size) {
    return;
  }
  const p = piece.getPosition();
  const center = box.center ?? p;
  const w = box.size.x / 2 + 0.08;
  const d = box.size.z / 2 + 0.08;
  if (aboveTable(center, p)) {
    add(center.x, center.z, w, d);
  }
  const target = piece.getPositionSmooth?.();
  if (target && aboveTable(target)) {
    add(target.x + center.x - p.x, target.z + center.z - p.z, w, d);
  }
}

/* Reserve the beacon and result controls once, regardless of how many objects draw them. */
function reserveControls(add: AddBox, battle?: Battle) {
  if (battle?.point) {
    add(battle.point.x, battle.point.z, 1, 1);
  }
  if (battle?.center) {
    add(battle.center.x, battle.center.z - 3.13, 2.26, 0.45);
  }
}

function obstacles(radius: number, current: Record<string, boolean>, battle?: Battle) {
  const boxes: Box[] = [];
  const add: AddBox = (x, z, w, d) => {
    if (Math.abs(x) <= radius + w && Math.abs(z) <= radius + d) {
      boxes.push(boxAt(x, z, w, d));
    }
  };
  reserveControls(add, battle);
  for (const piece of getObjects()) {
    if (!current[piece.getGUID()]) {
      measure(piece, add);
    }
  }
  return boxes;
}

function landingClear(wheel: Disk, boxes: Box[]) {
  for (const box of boxes) {
    const dx = Math.max(0, Math.abs(wheel.x - box.x) - box.half);
    const dz = Math.max(0, Math.abs(wheel.z - box.z) - box.deep);
    if (dx * dx + dz * dz < wheel.radius ** 2) {
      return false;
    }
  }
  return true;
}

/* Older saves can have two independent headings. Project previous rows onto the new axes. */
function project(row: Heading, other: Shape) {
  if ('radius' in other) {
    return { x: other.radius, z: other.radius };
  }
  const c = Math.abs(row.c * other.c + row.s * other.s);
  const s = Math.abs(row.s * other.c - row.c * other.s);
  return extents(c, s, other.half, other.deep);
}

function clear(row: Box, occupied: Shape[]) {
  for (const other of occupied) {
    const dx = row.x - other.x;
    const dz = row.z - other.z;
    const across = Math.abs(row.c * dx - row.s * dz);
    const out = Math.abs(row.s * dx + row.c * dz);
    const reach = project(row, other);
    if (across + epsilon < row.half + reach.x && out + epsilon < row.deep + reach.z) {
      return false;
    }
  }
  return true;
}

type TryRow = (target: number, distance: number) => boolean;

/* Try the opposite side and then adjacent columns if the normal rows are occupied. */
function search({ across, out }: ReturnType<typeof rowFrame>, first: number, limit: number, tryRow: TryRow) {
  for (let i = 0; i <= Math.ceil(limit / width); i++) {
    const step = i * 2 * width;
    const columns = i === 0 ? [across] : [across + step, across - step];
    for (let gap = first; gap <= 2 * limit; gap += depth) {
      if (columns.some((u) => tryRow(u, out + gap) || tryRow(u, out - gap))) {
        return true;
      }
    }
  }
  return false;
}

function rowFrame(spot: Spot) {
  const yaw = spot.cardYaw ?? spot.yaw;
  const { c, s } = heading(yaw);
  const x = spot.x + (spot.shiftX ?? 0);
  const z = spot.z + (spot.shiftZ ?? 0);
  return { yaw, c, s, across: c * x - s * z, out: s * x + c * z };
}

function place(spot: Spot, pair: boolean, limit: number, occupied: Shape[]) {
  const frame = rowFrame(spot);
  const { yaw, c, s, across, out } = frame;
  const offset = pair ? width / 2 : 0;
  function tryRow(target: number, distance: number) {
    /* Slide the whole pair along the area's chord so the two cards stay together. */
    if (Math.abs(distance) > limit) {
      return false;
    }
    const room = Math.sqrt(limit ** 2 - distance ** 2) - offset;
    if (room < 0) {
      return false;
    }
    const u = Math.max(-room, Math.min(target, room));
    const row = { x: c * u + s * distance, z: c * distance - s * u, c, s, half: offset + width / 2, deep: depth / 2 };
    if (!clear(row, occupied)) {
      return false;
    }
    occupied.push(row);
    function slot(delta: number) {
      spot.cards.push({ x: row.x + c * delta, z: row.z - s * delta, yaw });
    }
    slot(-offset);
    if (pair) {
      slot(offset);
    }
    return true;
  }
  const first = 2.25 * spot.sz + 1.72;
  const desired = first + Math.floor(spot.cards.length / 2) * depth;
  return tryRow(across, out + desired) || search(frame, first, limit, tryRow);
}

function countCards(plan: Plan, current: Record<string, boolean>) {
  let total = 0;
  for (const piece of plan.pieces ?? []) {
    if (piece.guid) {
      current[piece.guid] = true;
    }
    if (piece.kind === 'card') {
      total++;
    }
  }
  return total;
}

function prepare(plans: Plan[]) {
  const current: Record<string, boolean> = {};
  let total = 0;
  for (const entry of plans) {
    entry.cardCount = countCards(entry, current);
    total += entry.cardCount;
    entry.spot.cards = [];
    const id = entry.spot.wheel ?? entry.wheel?.getGUID();
    if (id) {
      current[id] = true;
    }
  }
  return { current, total };
}

function fillRows(plans: Plan[], limit: number, occupied: Shape[]) {
  for (const entry of plans) {
    const n = entry.cardCount ?? 0;
    for (let i = 1; i <= n; i += 2) {
      if (!place(entry.spot, i < n, limit, occupied)) {
        return false;
      }
    }
  }
  return true;
}

function reserve(plans: Plan[], boxes: Box[], center?: Point): Shape[] | undefined {
  const wheels: Disk[] = [];
  for (const { spot } of plans) {
    const wheel = { x: spot.x, z: spot.z, radius: 2.25 * Math.max(spot.sx, spot.sz) };
    if (spot.home && !landingClear(wheel, boxes)) {
      return undefined;
    }
    wheels.push(wheel);
  }
  const occupied: Shape[] = boxes;
  /* Leave the space between the wheels free for the result controls. */
  if (center) {
    occupied.push(boxAt(center.x, center.z, 1.24, 1.3));
  }
  for (const wheel of wheels) {
    occupied.push(wheel);
  }
  return occupied;
}

/* Reserve full-size positions before either side opens its plan. */
export function createRevealSpace(publicRadius: (this: void) => number) {
  function arrange(plans: Plan[], play?: { battle?: Battle }) {
    const radius = publicRadius();
    const { current, total } = prepare(plans);
    if (total * width * depth > Math.PI * radius ** 2) {
      return false;
    }
    const battle = play?.battle;
    const boxes = obstacles(radius, current, battle);
    const occupied = reserve(plans, boxes, battle?.center);
    return occupied !== undefined && fillRows(plans, radius - corner, occupied);
  }
  return { arrange };
}
