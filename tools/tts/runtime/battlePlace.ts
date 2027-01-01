import { battlePanelDepth } from '../../../src/shared/play/battlePlacement';

type Point = { x: number; z: number };
type Play = { battle?: { point?: Point; above?: boolean } };
type Box = { left: number; right: number; low: number; high: number };

const radius = 14.8;
const markerHalf = 1.08;
const tolerance = 0.0001;
const pixel = 0.024;
const top = 112 * pixel;
const foot = 149 * pixel;

/* White faces positive Z. The action row stays on White's side of the panel. */
const strips = [
  { half: 250 * pixel, low: -top, high: top },
  { half: 94 * pixel, low: -foot, high: -top },
  { half: 5.45, low: top, high: 5.45 },
];

const scenery: Record<string, boolean> = {
  map: true,
  terrain: true,
  letters: true,
  storm: true,
  decal: true,
  inlay: true,
  table: true,
  phase: true,
  setup: true,
  tanks: true,
  bay: true,
  bribes: true,
  battle: true,
  beacon: true,
};

function isScenery(notes: string) {
  if (!notes.startsWith('dz:')) {
    return false;
  }
  const end = notes.indexOf(':', 3);
  return scenery[notes.slice(3, end < 0 ? notes.length : end)] === true;
}

/* Expand the piece by each panel strip to get the forbidden panel centres. */
function reserve(blocked: Box[], point: Point, halfSize: Point) {
  for (const strip of strips) {
    const half = halfSize.x + strip.half;
    blocked.push({
      left: point.x - half,
      right: point.x + half,
      low: point.z - halfSize.z - strip.high,
      high: point.z + halfSize.z - strip.low,
    });
  }
}

function reserveBounds(blocked: Box[], piece: GObject, pivot: Point) {
  const box = piece.getBounds?.() ?? piece.getBoundsNormalized();
  reserve(blocked, box.center ?? pivot, { x: box.size.x / 2 + 0.08, z: box.size.z / 2 + 0.08 });
}

function reservePiece(blocked: Box[], piece: GObject) {
  if (piece.type === '3DText' || isScenery(piece.getGMNotes() ?? '')) {
    return;
  }
  const p = piece.getPosition();
  if (p.y <= 0 || Math.max(Math.abs(p.x), Math.abs(p.z)) >= 19) {
    return;
  }
  reserveBounds(blocked, piece, p);
}

function obstacles(pin?: Point) {
  const blocked: Box[] = [];
  /* All beacon layers project onto this one spot. */
  if (pin) {
    reserve(blocked, pin, { x: markerHalf, z: markerHalf });
  }
  for (const piece of getObjects()) {
    reservePiece(blocked, piece);
  }
  return blocked.sort((a, b) => a.left - b.left);
}

/* The chord at the furthest edge of each strip bounds the panel's sideways travel. */
function rowLimit(z: number) {
  let limit = radius;
  for (const { low, high, half } of strips) {
    const far = Math.max(Math.abs(z + low), Math.abs(z + high));
    if (far >= radius) {
      return undefined;
    }
    limit = Math.min(limit, Math.sqrt(radius ** 2 - far ** 2) - half);
  }
  return limit;
}

/* Adjacent obstacles can overlap. Only test the part of the row still open. */
function closerGap(left: number, right: number, target: number, best?: number) {
  if (right < left) {
    return best;
  }
  const x = Math.max(left, Math.min(target, right));
  return best === undefined || Math.abs(x - target) < Math.abs(best - target) ? x : best;
}

function nearest(blocked: Box[], { x: target, z }: Point) {
  const limit = rowLimit(z);
  if (limit === undefined) {
    return undefined;
  }
  let left = -limit;
  let best: number | undefined;
  for (const box of blocked) {
    if (box.left > limit || left > limit) {
      break;
    }
    if (z > box.low && z < box.high) {
      best = closerGap(left, box.left, target, best);
      left = Math.max(left, box.right);
    }
  }
  return closerGap(left, limit, target, best);
}

function rimDepth(x: number, above: boolean) {
  let limit = radius;
  for (const { half, high, low } of strips) {
    const edge = Math.abs(x) + half;
    if (edge >= radius) {
      return undefined;
    }
    const extent = Math.sqrt(radius ** 2 - edge ** 2);
    limit = Math.min(limit, extent - (above ? high : -low));
  }
  return limit;
}

function searchArea(pin: Point, above: boolean) {
  const side = above ? 1 : -1;
  const goal = battlePanelDepth(side * pin.z, pixel);
  const root = side * pin.z + (above ? foot : top);
  const minimum = Math.max(pixel, root + markerHalf);
  return { side, goal, root, minimum, blocked: obstacles(pin), pin };
}

type Search = ReturnType<typeof searchArea>;
type Result = { score: number; center?: { x: number; y: number; z: number } };

function consider(area: Search, result: Result, depth?: number) {
  if (depth === undefined || depth < area.minimum - tolerance) {
    return;
  }
  /* Each extra inch must improve the angle from vertical by two degrees. */
  const cost = 2 * Math.abs(depth - area.goal);
  if (result.score <= cost) {
    return;
  }
  const z = depth * area.side;
  const x = nearest(area.blocked, { x: area.pin.x, z });
  if (x === undefined) {
    return;
  }
  const angle = (Math.atan(Math.abs(x - area.pin.x) / (depth - area.root)) * 180) / Math.PI;
  if (angle + cost < result.score) {
    result.center = { x, y: 0.93, z };
    result.score = angle + cost;
  }
}

/* A single row can fit between stacks or against the rim. Try exact boundaries first. */
function boundaries(area: Search, result: Result) {
  const above = area.side > 0;
  consider(area, result, area.minimum);
  consider(area, result, rimDepth(0, above));
  consider(area, result, rimDepth(area.pin.x, above));
  for (const box of area.blocked) {
    consider(area, result, area.side * box.low);
    consider(area, result, area.side * box.high);
    consider(area, result, rimDepth(box.left, above));
    consider(area, result, rimDepth(box.right, above));
  }
}

export function choose(_play: Play, pin: Point, above = pin.z <= 0) {
  const area = searchArea(pin, above);
  const result: Result = { score: Infinity };
  consider(area, result, area.goal);
  if (result.score === 0) {
    return result.center;
  }
  boundaries(area, result);
  /* Between boundaries a longer pointer can meet the curved rim at a better angle. */
  for (let depth = area.minimum + 0.25; depth <= radius; depth += 0.25) {
    consider(area, result, depth);
  }
  return result.center;
}

function pointerReach(center: Point, pin: Point, above = center.z > pin.z) {
  return above ? center.z - foot - pin.z : pin.z - center.z - top;
}

/* Pieces can move between claiming sides and revealing the plans. */
export function clear(play: Play, center?: Point) {
  if (!center) {
    return false;
  }
  const { point, above } = play.battle ?? {};
  if (point && pointerReach(center, point, above) < markerHalf - tolerance) {
    return false;
  }
  const x = nearest(obstacles(point), center);
  /* Older saves can round a position on the edge of a gap. */
  return x !== undefined && Math.abs(x - center.x) < tolerance;
}
