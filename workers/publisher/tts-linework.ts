import svgpath from 'svgpath';

import { contourPath } from '../../src/shared/boards/geometry';
import type { AppearanceContour, Board, Face, Point, Properties } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { terrainPlacement } from './tts-terrain';

const inches = 30 / BOARD_FRAME_SIZE;
const insetInk = { sand: '#A67A3E', rock: '#67371C', stronghold: '#F7BA7A', polar: '#888888' };
const round = (n: number) => Number(n.toFixed(4));

type Curve = Extract<ReturnType<typeof svgpath>['segments'][number], ['C' | 'Q', ...number[]]>;

function curvePoints(segment: Curve, x: number, y: number): Point[] {
  return Array.from({ length: 16 }, (_, index) => {
    const t = (index + 1) / 16;
    const u = 1 - t;
    if (segment[0] === 'Q') {
      return [
        u * u * x + 2 * u * t * segment[1] + t * t * segment[3],
        u * u * y + 2 * u * t * segment[2] + t * t * segment[4],
      ];
    }
    return [
      u ** 3 * x + 3 * u * u * t * segment[1] + 3 * u * t * t * segment[3] + t ** 3 * segment[5],
      u ** 3 * y + 3 * u * u * t * segment[2] + 3 * u * t * t * segment[4] + t ** 3 * segment[6],
    ];
  });
}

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
          points.push(...curvePoints(s, x, y));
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
function startDash(pattern: number[], offset: number, first: Point) {
  const period = pattern.reduce((a, b) => a + b, 0);
  let skip = ((offset % period) + period) % period;
  let index = 0;
  while (skip >= pattern[index]) {
    skip -= pattern[index];
    index = (index + 1) % pattern.length;
  }
  return { index, left: pattern[index] - skip, points: [first], strokes: [] as Point[][] };
}

type Dash = ReturnType<typeof startDash>;

function finishStroke(dash: Dash) {
  /* A gap retains only its starting point. */
  if (dash.points.length > 1) {
    dash.strokes.push(dash.points);
  }
}

function extendDash(dash: Dash, pattern: number[], point: Point) {
  if (dash.index % 2 === 0) {
    dash.points.push(point);
  }
  if (dash.left >= 1e-6) {
    return;
  }
  finishStroke(dash);
  dash.points = [point];
  dash.index = (dash.index + 1) % pattern.length;
  dash.left = pattern[dash.index];
}

function dashEdge(dash: Dash, pattern: number[], [x, y]: Point, end: Point) {
  const dx = end[0] - x;
  const dy = end[1] - y;
  const length = Math.hypot(dx, dy);
  let used = 0;
  while (used < length && dash.strokes.length < 512) {
    const n = Math.min(dash.left, length - used);
    used += n;
    dash.left -= n;
    const point: Point = [x + (dx * used) / length, y + (dy * used) / length];
    extendDash(dash, pattern, point);
  }
}

function dashed(ring: Point[], pattern: number[], offset: number) {
  const dash = startDash(pattern, offset, ring[0]);
  for (let i = 1; i < ring.length; i++) {
    dashEdge(dash, pattern, ring[i - 1], ring[i]);
  }
  finishStroke(dash);
  return dash.strokes;
}

const defaultDashes = [6.6, 3.3];

function dashPattern(value: string) {
  const lengths = value.trim().split(/[ ,]+/).map(Number);
  if (lengths.length % 2 !== 0) {
    return defaultDashes;
  }
  return lengths.every((length) => length >= 0.1 && Number.isFinite(length)) ? lengths : defaultDashes;
}

function insetTracks(board: Board, face: Face, p: Properties, inset?: AppearanceContour) {
  if (p.insetLine === 'none' && p.type !== 'stronghold') {
    return [];
  }
  const path = inset && contourPath(board, inset);
  return paths(path || face.inset);
}

type ProjectPoint = (point: Point) => Point;

function localTracks(tracks: Point[][], project: ProjectPoint) {
  return tracks.map((ring) => ring.map(project));
}

function dashedTracks(tracks: Point[][], inset: Partial<AppearanceContour>) {
  const pattern = dashPattern(inset.strokeDasharray ?? '');
  const offset = Number(inset.strokeDashoffset) || 0;
  return tracks.flatMap((ring) => dashed(ring, pattern, offset));
}

function insetDetail(p: Properties, inset: Partial<AppearanceContour>, tracks: Point[][], local: ProjectPoint) {
  if (p.insetLine === 'none' || inset.stroke === 'none') {
    return undefined;
  }
  const strokes = p.insetLine === 'dashed' ? dashedTracks(tracks, inset) : tracks;
  return {
    tracks: localTracks(strokes, local),
    width: round((inset.strokeWidth ?? 1.1) * inches),
    color: inset.stroke || insetInk[p.type],
  };
}

function strongholdBand(p: Properties, tracks: Point[][], local: ProjectPoint) {
  if (p.type !== 'stronghold') {
    return undefined;
  }
  const band = p.appearance?.find((contour) => contour.role === 'band');
  return { tracks: localTracks(tracks, local), color: band?.fill || '#67371C' };
}

function localCoordinates(face: Face): ProjectPoint {
  const center = terrainPlacement(face.rings);
  return ([x, y]) => [round(inches * x - 15 - center.x), round(15 - inches * y - center.z)];
}

function decalDetails(decals: Properties['decals'], project: ProjectPoint) {
  return decals.map(({ artwork, x, y, scale, rotation, outline }) => ({
    model: artwork.replace('/vector/', '/obj/').replace(/\.svg$/, '.obj'),
    center: project([x, y]),
    size: round(scale * inches),
    rotation,
    outline,
  }));
}

export function terrainDetail(board: Board, face: Face) {
  const p = board.properties[face.key];
  const local = localCoordinates(face);
  const inset = p.appearance?.find((contour) => contour.role === 'inset');
  const tracks = insetTracks(board, face, p, inset);
  return {
    boundaries: localTracks(face.rings, local),
    width: round((p.border?.width ?? 2.2) * inches),
    band: strongholdBand(p, tracks, local),
    inset: insetDetail(p, inset ?? {}, tracks, local),
    decals: decalDetails(p.decals, local),
  };
}
