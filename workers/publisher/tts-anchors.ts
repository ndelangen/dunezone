import { contains } from '../../src/shared/boards/geometry';
import type { Board, Face, Point } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';

type Span = [number, number];

/* Project the part of one edge that passes through a horizontal strip onto the X axis.
 * A label can cross the strip wherever no such projection falls, including around holes.
 */
function block(spans: Span[], a: Point, b: Point, top: number, bottom: number) {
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

/* Return only an anchor and a maximum line width. TTS chooses the breaks and places the letters. */
export function labelAnchor(board: Board, face: Face, sectors: [Point, Point][]) {
  const p = board.properties[face.key];
  const words = p.name.trim().split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length));
  // A one-character suffix fits on the preceding line, even in a narrow stronghold.
  const lines = Math.min(3, words.length - Number(words.length > 2 && words.at(-1)!.length === 1));
  const full = [0, 5.4, 11.6, 17][lines];
  const target = Math.min(50, Math.max(19, 5 * longest));
  let low = Infinity,
    high = -Infinity;
  for (const [, y] of face.rings[0]) {
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  const pad = p.insetLine === 'none' ? 1.9 : 2.6;
  const [cx, cy] = face.center;
  let best = -Infinity,
    anchor = face.center,
    width = 0;
  // The height budgets allow one, two or three lines of Copperplate, measured in board units.
  // Try a tighter setting on narrow ridges only while it can improve the score.
  for (const scale of [1, 0.93, 0.84, 0.76, 0.68, 0.6, 0.52]) {
    if (best >= target * scale + (target * scale + 12) * 0.045) {
      break;
    }
    const margin = pad * scale;
    const height = scale * full;
    for (let y = low + height / 2; y <= high - height / 2; y += Math.max(1, (high - low) / 100)) {
      const top = y - height / 2,
        bottom = y + height / 2;
      const spans: Span[] = [];
      for (const ring of face.rings) {
        for (let i = 1; i < ring.length; i++) {
          block(spans, ring[i - 1], ring[i], top, bottom);
        }
      }
      for (const decal of p.decals) {
        const half = decal.scale / 2;
        if (decal.y + half >= top && decal.y - half <= bottom) {
          spans.push([decal.x - half, decal.x + half]);
        }
      }
      const rank = (open: Span[], penalty: number) => {
        for (const [left, right] of open) {
          const w = right - left - 2 * margin;
          if (w <= 0) {
            continue;
          }
          const x = (left + right) / 2;
          const score =
            Math.min(w, target * scale) +
            Math.min(w, target * scale + 12) * 0.045 -
            Math.hypot(x - cx, y - cy) * 0.21 -
            penalty;
          if (score > best) {
            best = score;
            width = Math.min(w, scale === 1 ? 52 : target * scale);
            anchor = [x, y];
          }
        }
      };
      // Prefer an uninterrupted line, but do not shrink a name to fit a tiny sliver of a sector.
      rank(openings(spans, face, y), target * 0.55);
      for (const [a, b] of sectors) {
        block(spans, a, b, top, bottom);
      }
      rank(openings(spans, face, y), 0);
    }
  }
  // Reserve extra width for an unbreakable name. A narrow, stacked label can fit a tighter box.
  const minimum = Math.max(12, (words.length === 1 ? 0.63 : 0.54) * target);
  return {
    x: anchor[0] / BOARD_FRAME_SIZE,
    y: anchor[1] / BOARD_FRAME_SIZE,
    width: Number(((30 * Math.max(width, minimum)) / BOARD_FRAME_SIZE).toFixed(3)),
    name: p.name,
  };
}
