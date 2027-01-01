import { contains } from '../../../src/shared/boards/contains';
import { hasHolder } from './hands';
import { stripMarkup } from './label';
import { taggedSeat } from './ring';

type Mark = [number, number];
type Label = { name: string; key: string; x: number; y: number };
export type WeatherMap = {
  boardId?: string;
  labels?: Label[];
  details?: { boundaries: Mark[][] }[];
};
export type Point = { x: number; z: number };
type Area = Point & { radius: number };
type Board = { tiles: Partial<Record<number, GObject>>; occupied: Area[]; spice: GObject[] };
type Landing = Point & { pile?: GObject };
export type Target = Landing & Area & { tile: GObject; name: string };

export const spiceRadius = 0.42;

export function loose(piece: GObject) {
  return !piece.getLock() && !hasHolder(piece.held_by_color);
}

function recordPiece(board: Board, piece: GObject, tag: string, token: boolean) {
  if (token && loose(piece)) {
    board.spice.push(piece);
  }
  const marker = tag.startsWith('dz:discovery:') || tag.startsWith('dz:blow:');
  if (token || marker || !piece.getLock()) {
    const { x, z } = piece.getPosition();
    board.occupied.push({ x, z, radius: marker ? piece.getScale().x : 0.7 });
  }
}

export function layout(isSpice: (this: void, piece: GObject) => boolean) {
  const board: Board = { tiles: {}, occupied: [], spice: [] };
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes();
    const index = taggedSeat(tag, 'dz:terrain:');
    if (index !== undefined) {
      board.tiles[index] = piece;
    } else if (tag !== 'dz:setup:coin' && !tag.startsWith('dz:phase:')) {
      recordPiece(board, piece, tag, isSpice(piece));
    }
  }
  return board;
}

type Clear = (this: void, x: number, z: number) => boolean;

function nearMark({ x, z }: Point, clear: Clear) {
  /* A printed marker can be wider than its margin. Nudge it inside the edge. */
  for (let ring = 0; ring <= 5; ring++) {
    const distance = 0.06 * 2 ** ring;
    for (let i = 1; i <= 16; i++) {
      const angle = (Math.PI * i) / 8;
      const px = x + Math.sin(angle) * distance;
      const pz = z + Math.cos(angle) * distance;
      if (clear(px, pz)) {
        return { x: px, z: pz };
      }
    }
  }
  return undefined;
}

function nearLabel(label: Label, clear: Clear) {
  const cx = (label.x - 0.5) * 30;
  const cz = (0.5 - label.y) * 30;
  for (let ring = 1; ring <= 8; ring++) {
    for (let i = 1; i <= 16; i++) {
      const angle = (Math.PI * i) / 8;
      const x = cx + Math.sin(angle) * ring * 0.54;
      const z = cz + Math.cos(angle) * ring * 0.54;
      if (Math.abs(z - cz) >= 0.68 && clear(x, z)) {
        return { x, z };
      }
    }
  }
  if (clear(cx, cz)) {
    return { x: cx, z: cz };
  }
  return undefined;
}

type Inside = (this: void, point: Point) => boolean;

function printedMarks(points: Mark[], inside: Inside) {
  const marks: Point[] = [];
  for (const [x, y] of points) {
    /* The deck uses a 488-unit drawing. TTS measures 30 units across and reverses Z. */
    const mark = { x: (x * 30) / 488 - 15, z: 15 - (y * 30) / 488 };
    if (inside(mark)) {
      marks.push(mark);
    }
  }
  return marks;
}

function existingSpice(board: Board, inside: Inside) {
  for (const pile of board.spice) {
    const p = pile.getPosition();
    if (inside(p)) {
      return { x: p.x, z: p.z, pile };
    }
  }
  return undefined;
}

function clearSpot(board: Board, rings: Mark[][], origin: Point, x: number, z: number, inset: number) {
  if (!contains(rings, [x - origin.x, z - origin.z], inset)) {
    return false;
  }
  for (const p of board.occupied) {
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < (inset + p.radius) ** 2) {
      return false;
    }
  }
  return true;
}

function spot(
  board: Board,
  origin: Point,
  rings: Mark[][],
  label: Label,
  points?: Mark[],
  drop?: Point,
  radius?: number
): Landing | undefined {
  const inside = (p: Point) => contains(rings, [p.x - origin.x, p.z - origin.z]);
  if (drop && !inside(drop)) {
    return undefined;
  }
  const marks = points ? printedMarks(points, inside) : undefined;
  if (marks && marks.length === 0) {
    return undefined;
  }
  if (radius === undefined) {
    const pile = existingSpice(board, inside);
    if (pile) {
      return pile;
    }
  }
  const clear = (x: number, z: number) => clearSpot(board, rings, origin, x, z, radius ?? spiceRadius);
  if (!marks) {
    return nearLabel(label, clear);
  }
  const exact = marks.find((p) => clear(p.x, p.z));
  if (exact || radius === undefined) {
    return exact;
  }
  return nearMark(marks[0], clear);
}

/* Try every marked territory before looking for room near the first named label. */
export function target(
  play: WeatherMap,
  board: Board,
  keys: (string | false)[],
  points?: Mark[],
  drop?: Point,
  guide?: (this: void, tile: GObject, first: boolean) => void,
  radius?: number
) {
  const labels = play.labels ?? [];
  let first: Target | undefined;
  const marked: Record<number, boolean> = {};
  function tryLabel(i: number, key: string | false, marks?: Mark[]) {
    const label = labels[i];
    const id = i + 1;
    const tile = board.tiles[id];
    const detail = play.details?.[i];
    if (label.key !== key && !(key === false && marks)) {
      return false;
    }
    if (marked[id] || !tile || !detail) {
      return false;
    }
    const at = spot(board, tile.getPosition(), detail.boundaries, label, marks, drop, radius);
    if (!at) {
      return false;
    }
    first ??= {
      tile,
      name: stripMarkup(label.name, ''),
      x: at.x,
      z: at.z,
      pile: at.pile,
      radius: radius ?? spiceRadius,
    };
    if (!guide) {
      return true;
    }
    marked[id] = true;
    guide(tile, first.tile === tile);
    return false;
  }
  function search(key: string | false, marks?: Mark[]) {
    for (let i = 0; i < labels.length; i++) {
      if (tryLabel(i, key, marks)) {
        return true;
      }
    }
    return false;
  }
  if (points && points.length > 0) {
    for (const key of keys) {
      if (search(key, points)) {
        return first;
      }
    }
  }
  for (const key of keys) {
    if (search(key)) {
      return first;
    }
  }
  return first;
}
