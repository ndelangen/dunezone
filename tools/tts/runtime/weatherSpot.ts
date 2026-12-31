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

export function layout(isSpice: (this: void, piece: GObject) => boolean) {
  const board: Board = { tiles: {}, occupied: [], spice: [] };
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes();
    const index = taggedSeat(tag, 'dz:terrain:');
    if (index !== undefined) {
      board.tiles[index] = piece;
    } else if (tag !== 'dz:setup:coin' && !tag.startsWith('dz:phase:')) {
      const token = isSpice(piece);
      if (token && loose(piece)) {
        board.spice.push(piece);
      }
      const marker = tag.startsWith('dz:discovery:') || tag.startsWith('dz:blow:');
      if (token || marker || !piece.getLock()) {
        const { x, z } = piece.getPosition();
        board.occupied.push({ x, z, radius: marker ? piece.getScale().x : 0.7 });
      }
    }
  }
  return board;
}

/* A token on a TTS tile must clear every edge, including the edges of holes. */
export function fits(rings: Mark[][], x: number, z: number, inset?: number) {
  let inside = false;
  for (const ring of rings) {
    let a = ring[ring.length - 1];
    for (const b of ring) {
      const u = b[0] - a[0];
      const v = b[1] - a[1];
      const dx = x - a[0];
      const dz = z - a[1];
      if (a[1] > z !== b[1] > z && dx < (dz * u) / v) {
        inside = !inside;
      }
      if (inset !== undefined) {
        const d = u * u + v * v;
        const t = d === 0 ? 0 : Math.max(0, Math.min(1, (dx * u + dz * v) / d));
        if ((dx - t * u) ** 2 + (dz - t * v) ** 2 < inset ** 2) {
          return false;
        }
      }
      a = b;
    }
  }
  return inside;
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
  const inside = (p: Point) => fits(rings, p.x - origin.x, p.z - origin.z);
  if (drop && !inside(drop)) {
    return;
  }
  const marks: Point[] = [];
  if (points) {
    for (const [x, y] of points) {
      /* The deck uses a 488-unit drawing. TTS measures 30 units across and reverses Z. */
      const mark = { x: (x * 30) / 488 - 15, z: 15 - (y * 30) / 488 };
      if (inside(mark)) {
        marks.push(mark);
      }
    }
    if (marks.length === 0) {
      return;
    }
  }
  if (radius === undefined) {
    for (const pile of board.spice) {
      const p = pile.getPosition();
      if (inside(p)) {
        return { x: p.x, z: p.z, pile };
      }
    }
  }
  function clear(x: number, z: number) {
    const inset = radius ?? spiceRadius;
    if (!fits(rings, x - origin.x, z - origin.z, inset)) {
      return false;
    }
    for (const p of board.occupied) {
      if ((p.x - x) ** 2 + (p.z - z) ** 2 < (inset + p.radius) ** 2) {
        return false;
      }
    }
    return true;
  }
  if (points) {
    for (const p of marks) {
      if (clear(p.x, p.z)) {
        return p;
      }
    }
    return radius !== undefined ? nearMark(marks[0], clear) : undefined;
  }
  return nearLabel(label, clear);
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
  for (let pass = points && points.length > 0 ? 1 : 2; pass <= 2; pass++) {
    for (const key of keys) {
      let id = 0;
      for (const label of labels) {
        id++;
        const tile = board.tiles[id];
        const detail = play.details?.[id - 1];
        if ((label.key === key || (key === false && pass === 1)) && !marked[id] && tile && detail) {
          const at = spot(
            board,
            tile.getPosition(),
            detail.boundaries,
            label,
            pass === 1 ? points : undefined,
            drop,
            radius
          );
          if (at) {
            first ??= {
              tile,
              name: stripMarkup(label.name, ''),
              x: at.x,
              z: at.z,
              pile: at.pile,
              radius: radius ?? spiceRadius,
            };
            if (!guide) {
              return first;
            }
            marked[id] = true;
            guide(tile, first.tile === tile);
          }
        }
      }
    }
  }
  return first;
}
