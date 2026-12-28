import svgpath from 'svgpath';

import { contourPath } from '../../src/shared/boards/geometry';
import type { Board, Face, Point } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { terrainPlacement } from './tts-terrain';

const inches = 30 / BOARD_FRAME_SIZE;
const insetInk = { sand: '#A67A3E', rock: '#67371C', stronghold: '#F7BA7A', polar: '#888888' };
const round = (n: number) => Number(n.toFixed(4));

/* Preserve disconnected inset rings. An authored contour may include arcs and Beziers. */
function paths(d: string): Point[][] {
  const rings: Point[][] = [];
  let points: Point[] = [];
  svgpath(d)
    .abs()
    .unarc()
    .iterate((s, _, x, y) => {
      switch (s[0]) {
        case 'M':
          points = [[s[1], s[2]]];
          rings.push(points);
          break;
        case 'L':
          points.push([s[1], s[2]]);
          break;
        case 'C':
        case 'Q':
          for (let i = 1; i <= 16; i++) {
            const t = i / 16,
              u = 1 - t;
            points.push(
              s[0] === 'C'
                ? [
                    u ** 3 * x + 3 * u * u * t * s[1] + 3 * u * t * t * s[3] + t ** 3 * s[5],
                    u ** 3 * y + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t ** 3 * s[6],
                  ]
                : [u * u * x + 2 * u * t * s[1] + t * t * s[3], u * u * y + 2 * u * t * s[2] + t * t * s[4]]
            );
          }
          break;
        case 'Z':
          if (points.length) {
            points.push(points[0]);
          }
      }
    });
  return rings.filter((ring) => ring.length > 1);
}

/* TTS has solid strokes. Keep a dash in progress when a path turns a corner. */
function dashed(ring: Point[], pattern: number[], offset: number) {
  const result: Point[][] = [];
  let index = 0,
    left = pattern[0];
  const period = pattern.reduce((a, b) => a + b, 0);
  let skip = ((offset % period) + period) % period;
  while (skip >= left) {
    skip -= left;
    index = (index + 1) % pattern.length;
    left = pattern[index];
  }
  left -= skip;
  let points = [ring[0]];
  for (let i = 1; i < ring.length; i++) {
    const [x, y] = ring[i - 1];
    const dx = ring[i][0] - x,
      dy = ring[i][1] - y;
    const length = Math.hypot(dx, dy);
    let used = 0;
    while (used < length && result.length < 512) {
      const n = Math.min(left, length - used);
      used += n;
      left -= n;
      const end: Point = [x + (dx * used) / length, y + (dy * used) / length];
      if (index % 2 === 0) {
        points.push(end);
      }
      if (left < 1e-6) {
        if (points.length > 1) {
          result.push(points);
        }
        points = [end];
        index = (index + 1) % pattern.length;
        left = pattern[index];
      }
    }
  }
  if (index % 2 === 0 && points.length > 1) {
    result.push(points);
  }
  return result;
}

export function terrainDetail(board: Board, face: Face) {
  const p = board.properties[face.key];
  const center = terrainPlacement(face.rings);
  const local = ([x, y]: Point): Point => [round(inches * x - 15 - center.x), round(15 - inches * y - center.z)];
  const inset = p.appearance?.find((c) => c.role === 'inset');
  const band = p.appearance?.find((c) => c.role === 'band');
  const path = inset && contourPath(board, inset);
  const tracks = p.insetLine === 'none' && p.type !== 'stronghold' ? [] : paths(path || face.inset);
  const dashes = inset?.strokeDasharray?.trim().split(/[ ,]+/).map(Number);
  const pattern =
    dashes && dashes.length % 2 === 0 && dashes.every((n) => n >= 0.1 && Number.isFinite(n)) ? dashes : [6.6, 3.3];
  const strokes =
    p.insetLine === 'dashed'
      ? tracks.flatMap((ring) => dashed(ring, pattern, Number(inset?.strokeDashoffset) || 0))
      : tracks;
  const decals = p.decals.map(({ artwork, x, y, scale, rotation, outline }) => ({
    model: artwork.replace('/vector/', '/obj/').replace(/\.svg$/, '.obj'),
    center: local([x, y]),
    size: round(scale * inches),
    rotation,
    outline,
  }));
  return {
    boundaries: face.rings.map((ring) => ring.map(local)),
    width: round((p.border?.width ?? 2.2) * inches),
    band:
      p.type === 'stronghold'
        ? { tracks: tracks.map((ring) => ring.map(local)), color: band?.fill || '#67371C' }
        : undefined,
    inset:
      p.insetLine !== 'none' && inset?.stroke !== 'none'
        ? {
            tracks: strokes.map((ring) => ring.map(local)),
            width: round((inset?.strokeWidth ?? 1.1) * inches),
            color: inset?.stroke || insetInk[p.type],
          }
        : undefined,
    decals,
  };
}
