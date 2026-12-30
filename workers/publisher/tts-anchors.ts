import { contains } from '../../src/shared/boards/geometry';
import type { Board, Decal, Face, Point } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';

type Span = [number, number];

/* Project the part of one edge that passes through a horizontal strip onto the X axis.
 * A label can cross the strip wherever no such projection falls, including around holes.
 */
function block(spans: Span[], a: Point, b: Point, [top, bottom]: Span) {
  const low = Math.min(a[1], b[1]),
    high = Math.max(a[1], b[1]);
  if (high < top || low > bottom) {
    return;
  }
  const along = (y: number) => a[0] + (b[0] - a[0]) * ((y - a[1]) / (b[1] - a[1]));
  const x = low === high ? a[0] : along(Math.max(top, low));
  const last = low === high ? b[0] : along(Math.min(bottom, high));
  spans.push([Math.min(x, last), Math.max(x, last)]);
}

function openings(spans: Span[], face: Face, y: number) {
  const clear: Span[] = [];
  spans.sort((a, b) => a[0] - b[0]);
  let right = spans[0]?.[1] ?? 0;
  for (const [x1, x2] of spans) {
    if (x1 > right && contains(face.rings, [(x1 + right) / 2, y])) {
      clear.push([right, x1]);
    }
    right = Math.max(right, x2);
  }
  return clear;
}

function labelSize(name: string) {
  const words = name.trim().split(/\s+/);
  const longest = Math.max(...words.map((word) => word.length));
  /* A one-character suffix fits on the preceding line, even in a narrow stronghold. */
  const lines = Math.min(3, words.length - Number(words.length > 2 && words.at(-1)!.length === 1));
  const target = Math.min(50, Math.max(19, 5 * longest));
  return {
    height: [0, 5.4, 11.6, 17][lines],
    target,
    minimum: Math.max(12, (words.length === 1 ? 0.63 : 0.54) * target),
  };
}

function faceEdges(rings: Point[][]): [Point, Point][] {
  return rings.flatMap((ring) => ring.slice(1).map((end, i): [Point, Point] => [ring[i], end]));
}

function blockEdges(spans: Span[], edges: [Point, Point][], strip: Span) {
  for (const [a, b] of edges) {
    block(spans, a, b, strip);
  }
}

function blockedSpans(edges: [Point, Point][], decals: Decal[], strip: Span) {
  const spans: Span[] = [];
  blockEdges(spans, edges, strip);
  for (const decal of decals) {
    const half = decal.scale / 2;
    if (decal.y + half >= strip[0] && decal.y - half <= strip[1]) {
      spans.push([decal.x - half, decal.x + half]);
    }
  }
  return spans;
}

type Candidate = { score: number; anchor: Point; width: number };
type LabelRow = { center: Point; y: number; target: number; margin: number; widthLimit: number };

function widthScore(width: number, target: number) {
  return Math.min(width, target) + Math.min(width, target + 12) * 0.045;
}

function bestOpening(best: Candidate, open: Span[], row: LabelRow, penalty: number) {
  for (const [left, right] of open) {
    const width = right - left - 2 * row.margin;
    if (width <= 0) {
      continue;
    }
    const x = (left + right) / 2;
    const distance = Math.hypot(x - row.center[0], row.y - row.center[1]);
    const score = widthScore(width, row.target) - distance * 0.21 - penalty;
    if (score > best.score) {
      best = { score, anchor: [x, row.y], width: Math.min(width, row.widthLimit) };
    }
  }
  return best;
}

/* Return only an anchor and a maximum line width. TTS chooses the breaks and places the letters. */
export function labelAnchor(board: Board, face: Face, sectors: [Point, Point][]) {
  const p = board.properties[face.key];
  const size = labelSize(p.name);
  const edges = faceEdges(face.rings);
  let low = Infinity;
  let high = -Infinity;
  for (const [, y] of face.rings[0]) {
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  const pad = p.insetLine === 'none' ? 1.9 : 2.6;
  let best: Candidate = { score: -Infinity, anchor: face.center, width: 0 };
  /* Try smaller lettering only while it can improve the best score. */
  for (const scale of [1, 0.93, 0.84, 0.76, 0.68, 0.6, 0.52]) {
    const target = size.target * scale;
    if (best.score >= widthScore(Infinity, target)) {
      break;
    }
    const half = (scale * size.height) / 2;
    const widthLimit = scale === 1 ? 52 : target;
    for (let y = low + half; y <= high - half; y += Math.max(1, (high - low) / 100)) {
      const strip: Span = [y - half, y + half];
      const row = { center: face.center, y, target, margin: pad * scale, widthLimit };
      const spans = blockedSpans(edges, p.decals, strip);
      /* Let a label cross a sector only when the uninterrupted alternatives score worse. */
      best = bestOpening(best, openings(spans, face, y), row, size.target * 0.55);
      blockEdges(spans, sectors, strip);
      best = bestOpening(best, openings(spans, face, y), row, 0);
    }
  }
  return {
    x: best.anchor[0] / BOARD_FRAME_SIZE,
    y: best.anchor[1] / BOARD_FRAME_SIZE,
    width: Number(((30 * Math.max(best.width, size.minimum)) / BOARD_FRAME_SIZE).toFixed(3)),
    name: p.name,
  };
}
