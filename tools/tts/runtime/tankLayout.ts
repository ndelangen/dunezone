import { wrap } from './animation';
import { home } from './motion';
import { quantity } from './spiceSpot';
import { troopSize } from './tankPieces';
import type { Bay, Group, Play, Services, Vats } from './tankPieces';
import { vector } from './vector';

type Point = { x: number; z: number };
type Offset = Point & { dx: number; dz: number };
type Settled = (this: void, merged?: boolean) => void;

function slide(piece: GObject, point: Point, y: number, settled: Settled) {
  const p = piece.getPosition();
  if (Math.abs(p.x - point.x) + Math.abs(p.z - point.z) > 0.04 || Math.abs(wrap(piece.getRotation().y) - 180) > 0.5) {
    home(piece, [point.x, y, point.z], [0, 180, piece.is_face_down ? 180 : 0], settled);
    return true;
  }
  return undefined;
}

function grid(count: number, width: number, depth: number, limit: number) {
  let step = 0;
  let columns = 1;
  for (let n = 1; n <= count; n++) {
    const pitch = Math.min(width / n, depth / Math.ceil(count / n), limit);
    if (pitch >= step) {
      step = pitch;
      columns = n;
    }
  }
  return { step, columns };
}

/* Keep portraits at one size through two rows, with troops along their north edge. */
export function positions(vats: Vats, angle: number, count: number, scale: number, piles: number, leaders: number) {
  const span = (vats.halfAngle * 2) / count;
  const width = span * vats.inner - 0.24;
  const depth = vats.back - vats.front;
  const rows = Math.ceil(leaders / 3);
  const portrait = Math.min(width / 3, 0.63);
  const { step, columns } = grid(piles, width, depth - Math.min(rows, 2) * portrait, scale / 0.96);
  const troopDepth = Math.ceil(piles / columns) * step;
  const size = Math.min(portrait, (depth - troopDepth) / Math.max(1, rows));
  const top = -(troopDepth + rows * size) / 2;

  /* If any corner crosses a divider or rim, bend the entire bay along the arc. */
  const [originX, , originZ] = vats.pose(angle);
  let straight = true;
  function crossesEdge(x: number, z: number, radius: number) {
    const r = Math.sqrt(x * x + z * z);
    if (r - radius < vats.front || r + radius > vats.back) {
      return true;
    }
    const side = Math.abs(x * Math.cos(angle) + z * Math.sin(angle));
    const along = x * Math.sin(angle) - z * Math.cos(angle);
    return along * Math.sin(span / 2) - side * Math.cos(span / 2) < radius + 0.04;
  }

  function offsets(total: number, across: number, pitch: number, start: number, radius: number) {
    const result: Offset[] = [];
    for (let i = 0; i < total; i++) {
      const row = Math.floor(i / across);
      const col = i % across;
      const n = Math.min(across, total - row * across);
      const dx = (col - (n - 1) * 0.5) * pitch;
      const dz = start + (row + 0.5) * pitch;
      const x = originX + dx;
      const z = originZ - dz;
      if (crossesEdge(x, z, radius)) {
        straight = false;
      }
      result.push({ x, z, dx, dz });
    }
    return result;
  }

  const troops = offsets(piles, columns, step, top, step * 0.48);
  const portraits = offsets(leaders, 3, size, top + troopDepth, size * 0.46);
  function place(point: Offset): Point {
    if (straight) {
      return point;
    }
    const r = vats.center + point.dz;
    const [x, , z] = vats.pose(angle + point.dx / r, r);
    return { x, z };
  }
  return { step, size, troops: troops.map((point) => place(point)), portraits: portraits.map((point) => place(point)) };
}

/* Turning over a troop can change its role.
   Keep both faces separate even if they share a reserve. */
function byFace({ kinds, troops }: Group) {
  const piles: GObject[][] = [];
  for (const kind of kinds) {
    const front: GObject[] = [];
    const back: GObject[] = [];
    for (const piece of troops[kind]) {
      (piece.is_face_down ? back : front).push(piece);
    }
    if (front.length > 0) {
      piles.push(front);
    }
    if (back.length > 0) {
      piles.push(back);
    }
  }
  return piles;
}

function stack(pile: GObject[], point: Point, step: number, settled: Settled) {
  /* A native stack pivots at the bottom tile.
     Wait for every moving piece before merging. */
  let height = 0.57;
  let moving = false;
  for (const piece of pile) {
    troopSize(piece, step * 0.96);
    if (slide(piece, point, height, settled)) {
      moving = true;
    }
    height += 0.1 * piece.getScale().y * quantity(piece);
    height += 0.03;
  }
  /* putObject can replace both GUIDs.
     Rescan before the next merge. */
  if (!moving && pile.length > 1 && pile[0].putObject(pile[1])) {
    settled(true);
  }
}

export function arrange(
  { vats, table, leaders }: Services,
  play: Play,
  group: Group,
  bay: Bay | undefined,
  settled: Settled
) {
  const piles = byFace(group);
  if (!play.tanks || (piles.length === 0 && group.leaders.length === 0)) {
    return;
  }
  const slots = positions(
    vats,
    group.angle,
    play.tanks.length,
    table.scale(play.count),
    piles.length,
    group.leaders.length
  );
  piles.forEach((pile, i) => stack(pile, slots.troops[i], slots.step, settled));
  leaders.sort(group.leaders, bay?.ranks ?? leaders.ranks(play, group.row));
  const sizes = (play.tankSizes ??= {});
  group.leaders.forEach((piece, i) => {
    const id = piece.getGUID();
    let original = sizes[id];
    if (!original) {
      const scale = piece.getScale();
      original = vector(scale.x, scale.y, scale.z);
      sizes[id] = original;
    }
    const fit = Math.min(1, (slots.size * 0.46) / original[0]);
    if (Math.abs(piece.getScale().x - original[0] * fit) > 0.001) {
      piece.setScale(vector(original[0] * fit, original[1], original[2] * fit));
    }
    slide(piece, slots.portraits[i], 0.63, settled);
  });
}
