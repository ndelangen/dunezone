import InteriorPointArea from 'jsts/org/locationtech/jts/algorithm/InteriorPointArea.js';
import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import type Polygon from 'jsts/org/locationtech/jts/geom/Polygon.js';
import BufferOp from 'jsts/org/locationtech/jts/operation/buffer/BufferOp.js';
import Polygonizer from 'jsts/org/locationtech/jts/operation/polygonize/Polygonizer.js';
import UnaryUnionOp from 'jsts/org/locationtech/jts/operation/union/UnaryUnionOp.js';

import arrakis from './arrakis.json';
import { CENTER, RADIUS } from './boardFrame';
export { CENTER, RADIUS } from './boardFrame';
import { at, arcParameters } from './curves';
export { at } from './curves';
import { compareCodeUnits } from '../compareText';
import { TABLE_SECTOR_COUNT } from '../play/tableSettings';
import type { Board, Point, Edge, Properties, AppearanceContour } from './schema';
import { freshTerritoryId, propertyId, territoryId, TERRITORY_NAME_LIMIT } from './schema';
export type { Board, Point, Edge, Properties, Decal, AppearanceContour } from './schema';
export type Face = {
  key: string;
  path: string;
  inset: string;
  rings: Point[][];
  center: Point;
  edges: string[];
  area: number;
  polygon: Polygon;
  boundaries: { edge: string; t0: number; t1: number }[][];
};
type Sample = { a: Point; b: Point; edge: Edge; t0: number; t1: number };
const factory = new GeometryFactory();
export const commonArtwork = {
  city: '/vector/icon/city.svg',
  sietch: '/vector/icon/seitch.svg',
  ornithopter: '/vector/icon/ornithopter.svg',
} as const;
const round = (n: number) => Number(n.toFixed(6));
const xy = (p: Point) => `${round(p[0])} ${round(p[1])}`;
export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export function boundPoint(point: Point): Point {
  const radius = distance(point, CENTER);
  return radius > RADIUS ? lerp(CENTER, point, RADIUS / radius) : point;
}

export function movePoint(board: Board, node: string, input: Point): Board {
  const attached = board.edges.filter((edge) => edge.a === node || edge.b === node);
  /* The recovered reference uses approximate ellipses; its outer boundary stays fixed. */
  if (attached.some((edge) => edge.fixed)) {
    return board;
  }
  const rim = attached.filter((edge) => edge.id.startsWith('rim'));
  let point = boundPoint(input);
  let edges = board.edges;
  if (rim.length) {
    const tau = Math.PI * 2;
    const angle = (p: Point) => Math.atan2(p[1] - CENTER[1], p[0] - CENTER[0]);
    const positive = (value: number) => ((value % tau) + tau) % tau;
    const current = angle(board.nodes[node]);
    let lower = -Math.PI * 2,
      upper = Math.PI * 2;
    for (const edge of rim) {
      const other = board.nodes[edge.a === node ? edge.b : edge.a];
      const clockwise = edge.a === node ? edge.arc![4] === 1 : edge.arc![4] === 0;
      if (clockwise) {
        upper = Math.min(upper, positive(angle(other) - current));
      } else {
        lower = Math.max(lower, -positive(current - angle(other)));
      }
    }
    const desired = distance(input, CENTER) < 1e-6 ? 0 : positive(angle(input) - current + Math.PI) - Math.PI;
    const next = current + Math.max(lower + 1e-5, Math.min(upper - 1e-5, desired));
    point = [CENTER[0] + RADIUS * Math.cos(next), CENTER[1] + RADIUS * Math.sin(next)];
    edges = board.edges.map((edge) => {
      if (!rim.includes(edge)) {
        return edge;
      }
      const a = edge.a === node ? point : board.nodes[edge.a];
      const b = edge.b === node ? point : board.nodes[edge.b];
      const delta = positive(edge.arc![4] === 1 ? angle(b) - angle(a) : angle(a) - angle(b));
      return { ...edge, arc: [RADIUS, RADIUS, 0, delta > Math.PI ? 1 : 0, edge.arc![4]] };
    });
  }
  return { ...board, nodes: { ...board.nodes, [node]: point }, edges };
}

/* Native SVG arcs remain arcs in artwork; chords are used only for the disposable face graph. */
function derivative(board: Board, edge: Edge, t: number): Point {
  const a = board.nodes[edge.a],
    b = board.nodes[edge.b];
  return [0, 1].map(
    (i) =>
      3 * (1 - t) ** 2 * (edge.c1![i] - a[i]) +
      6 * (1 - t) * t * (edge.c2![i] - edge.c1![i]) +
      3 * t * t * (b[i] - edge.c2![i])
  ) as Point;
}
function command(board: Board, edge: Edge, t0: number, t1: number) {
  const end = at(board, edge, t1);
  if (edge.kind === 'arc') {
    const p = arcParameters(board, edge);
    return `A${p.rx} ${p.ry} ${edge.arc![2]} ${Math.abs(p.delta * (t1 - t0)) > Math.PI ? 1 : 0} ${t1 > t0 === Boolean(edge.arc![4]) ? 1 : 0} ${xy(end)}`;
  }
  if (edge.kind === 'cubic') {
    const start = at(board, edge, t0),
      d0 = derivative(board, edge, t0),
      d1 = derivative(board, edge, t1),
      dt = (t1 - t0) / 3;
    return `C${xy([start[0] + d0[0] * dt, start[1] + d0[1] * dt])} ${xy([end[0] - d1[0] * dt, end[1] - d1[1] * dt])} ${xy(end)}`;
  }
  return `L${xy(end)}`;
}
export function edgePath(board: Board, edge: Edge) {
  return `M${xy(board.nodes[edge.a])}${command(board, edge, 0, 1)}`;
}
function project(point: Point, a: Point, b: Point) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((point[0] - a[0]) * dx + (point[1] - a[1]) * dy) / (dx * dx + dy * dy)));
  return { t, distance: distance(point, lerp(a, b, t)) };
}
export function contains(rings: Point[][], p: Point) {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const a = ring[i],
        b = ring[j];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
        inside = !inside;
      }
    }
  }
  return inside;
}
function polygonRings(polygon: Polygon): Point[][] {
  const rings = [polygon.getExteriorRing()];
  for (let i = 0; i < polygon.getNumInteriorRing(); i++) {
    rings.push(polygon.getInteriorRingN(i));
  }
  return rings.map((ring) => ring.getCoordinates().map((p: Coordinate) => [p.x, p.y] as Point));
}
const straightPath = (rings: Point[][]) => rings.map((ring) => `M${ring.map(xy).join('L')}Z`).join('');

function sampleLinework(board: Board) {
  const samples: Sample[] = [];
  const lines = board.edges.map((edge) => {
    const count =
      edge.kind === 'line'
        ? 1
        : edge.kind === 'arc'
          ? Math.ceil(Math.abs(arcParameters(board, edge).delta) / (Math.PI / 360))
          : 128;
    const points = Array.from({ length: count + 1 }, (_, i) => at(board, edge, i / count));
    if (points.some((point) => distance(point, CENTER) > RADIUS + 0.1)) {
      throw new Error('Boundary curves must stay inside the board circle');
    }
    for (let i = 0; i < count; i++) {
      samples.push({ a: points[i], b: points[i + 1], edge, t0: i / count, t1: (i + 1) / count });
    }
    return factory.createLineString(points.map((p) => new Coordinate(p[0], p[1])));
  });
  return { samples, lines };
}

const sampleCell = (value: number) => Math.floor(value / 8);
function sampleCellKeys(sample: Sample) {
  const keys: string[] = [];
  for (
    let x = sampleCell(Math.min(sample.a[0], sample.b[0]) - 0.02);
    x <= sampleCell(Math.max(sample.a[0], sample.b[0]) + 0.02);
    x++
  ) {
    for (
      let y = sampleCell(Math.min(sample.a[1], sample.b[1]) - 0.02);
      y <= sampleCell(Math.max(sample.a[1], sample.b[1]) + 0.02);
      y++
    ) {
      keys.push(`${x}:${y}`);
    }
  }
  return keys;
}
function indexSamples(samples: Sample[]) {
  const cells = new Map<string, Sample[]>();
  for (const sample of samples) {
    for (const key of sampleCellKeys(sample)) {
      const entries = cells.get(key) || [];
      entries.push(sample);
      cells.set(key, entries);
    }
  }
  return cells;
}
function recoverSegment(a: Point, b: Point, candidates: Sample[]) {
  let best: { sample: Sample; ta: number; tb: number; score: number } | undefined;
  for (const sample of candidates) {
    const pa = project(a, sample.a, sample.b),
      pb = project(b, sample.a, sample.b);
    const score = pa.distance + pb.distance;
    if (!best || score < best.score) {
      best = { sample, ta: pa.t, tb: pb.t, score };
    }
    if (score < 1e-8) {
      break;
    }
  }
  return best;
}
type Interval = { edge: Edge; t0: number; t1: number };
function appendInterval(intervals: Interval[], next: Interval) {
  const previous = intervals.at(-1);
  if (previous?.edge.id === next.edge.id && Math.abs(previous.t1 - next.t0) < 1e-5) {
    previous.t1 = next.t1;
  } else {
    intervals.push(next);
  }
}
function recoverRing(board: Board, ring: Point[], samples: Sample[], cells: Map<string, Sample[]>) {
  const intervals: Interval[] = [];
  let failures = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i],
      b = ring[i + 1];
    const key = `${sampleCell((a[0] + b[0]) / 2)}:${sampleCell((a[1] + b[1]) / 2)}`;
    const best = recoverSegment(a, b, cells.get(key) || samples);
    if (!best || best.score > 0.02) {
      failures++;
      continue;
    }
    const { sample, ta, tb } = best;
    appendInterval(intervals, {
      edge: sample.edge,
      t0: sample.t0 + ta * (sample.t1 - sample.t0),
      t1: sample.t0 + tb * (sample.t1 - sample.t0),
    });
  }
  const path =
    intervals.length === 0 || failures > 0
      ? straightPath([ring])
      : `M${xy(at(board, intervals[0].edge, intervals[0].t0))}` +
        intervals.map((part) => command(board, part.edge, part.t0, part.t1)).join('') +
        'Z';
  return { path, failures, intervals };
}
function insetPath(polygon: Polygon) {
  const buffer = BufferOp.bufferOp(polygon, -2.8);
  let inset = '';
  for (let i = 0; i < buffer.getNumGeometries(); i++) {
    const p = buffer.getGeometryN(i) as Polygon;
    if (!p.isEmpty()) {
      inset += straightPath(polygonRings(p));
    }
  }
  return inset;
}
function recoverFace(board: Board, polygon: Polygon, samples: Sample[], cells: Map<string, Sample[]>) {
  const rings = polygonRings(polygon);
  const recovered = rings.map((ring) => recoverRing(board, ring, samples, cells));
  const edgeIds = [...new Set(recovered.flatMap((ring) => ring.intervals.map((part) => part.edge.id)))].sort(
    compareCodeUnits
  );
  const point = InteriorPointArea.getInteriorPoint(polygon) as Coordinate;
  const face: Face = {
    key: edgeIds.join('|'),
    edges: edgeIds,
    path: recovered.map((ring) => ring.path).join(''),
    rings,
    inset: insetPath(polygon),
    area: polygon.getArea(),
    center: [point.x, point.y],
    polygon,
    boundaries: recovered.map((ring) => ring.intervals.map(({ edge, t0, t1 }) => ({ edge: edge.id, t0, t1 }))),
  };
  return { face, failures: recovered.reduce((count, ring) => count + ring.failures, 0) };
}

const geometryClock = () => (typeof performance === 'undefined' ? Date.now() : performance.now());
export function derive(board: Board) {
  const started = geometryClock();
  const { samples, lines } = sampleLinework(board);
  const polygonizer = new Polygonizer();
  polygonizer.add(UnaryUnionOp.union(factory.createMultiLineString(lines)));
  const cells = indexSamples(samples);
  const polygons = polygonizer.getPolygons().toArray() as Polygon[];
  const recovered = polygons.map((polygon) => recoverFace(board, polygon, samples, cells));
  return {
    faces: recovered.map((value) => value.face).sort((a, b) => a.key.localeCompare(b.key)),
    milliseconds: geometryClock() - started,
    samples: samples.length,
    dangles: polygonizer.getDangles().size(),
    unrecoveredSegments: recovered.reduce((count, value) => count + value.failures, 0),
  };
}

type Derived = ReturnType<typeof derive>;
const derivedByBoard = new WeakMap<Board, Derived>();
const derivedByLinework = new Map<string, Derived>();
/* A few boards are drawn at once; editors make a new linework on every change, so old ones are let go. */
const LINEWORK_KEPT = 8;

/**
 * `derive` for a board that is drawn rather than edited, kept per board object and per linework.
 * Faces depend only on nodes and edges, and a page receives the same board as several objects (its loader's copy, then the live query's), so an equal linework is derived once.
 * The result is shared: callers must not change it.
 */
export function derivedBoard(board: Board): Derived {
  let result = derivedByBoard.get(board);
  if (result) {
    return result;
  }
  const key = JSON.stringify([board.nodes, board.edges]);
  result = derivedByLinework.get(key) ?? derive(board);
  derivedByLinework.delete(key);
  derivedByLinework.set(key, result);
  if (derivedByLinework.size > LINEWORK_KEPT) {
    derivedByLinework.delete(derivedByLinework.keys().next().value!);
  }
  derivedByBoard.set(board, result);
  return result;
}

export function contourPath(board: Board, contour: AppearanceContour): string | null {
  const edges = new Map(board.edges.map((edge) => [edge.id, edge]));
  if (
    contour.segments.some((segment) =>
      segment.values.some((value) => typeof value !== 'number' && !edges.has(value.edge))
    )
  ) {
    return null;
  }
  return contour.segments
    .map(
      (segment) =>
        segment.kind +
        segment.values
          .map((value) => {
            if (typeof value === 'number') {
              return value;
            }
            const origin = at(board, edges.get(value.edge)!, value.t);
            return xy([origin[0] + value.offset[0], origin[1] + value.offset[1]]);
          })
          .join(' ')
    )
    .join('');
}

export function defaults(name: string, type: Properties['type'] = 'sand'): Properties {
  return {
    name,
    id: territoryId(name),
    type,
    insetLine: type === 'stronghold' ? 'dashed' : type === 'sand' ? 'none' : 'solid',
    decals: [],
  };
}
export function reconcile(board: Board, previous: Board, oldFaces: Face[], faces: Face[]): Board {
  const properties: Board['properties'] = {};
  const used = new Set<string>();
  const assigned = new Set(
    faces.filter((face) => board.properties[face.key] || previous.properties[face.key]).map((face) => face.key)
  );
  const reserved = new Set(Object.values(previous.properties).map((p) => territoryId(p.name)));
  /* Every territory that carries on keeps its ID; a new one must not take an ID that is still saved. */
  const keptIds = new Set(
    [...Object.values(previous.properties), ...Object.values(board.properties)].map((p) => propertyId(p))
  );
  const ids = new Set<string>();
  for (const face of faces) {
    const same = board.properties[face.key] || previous.properties[face.key];
    const candidates = oldFaces
      .filter((old) => contains(old.rings, face.center) || contains(face.rings, old.center))
      .sort((a, b) => a.key.localeCompare(b.key));
    const value =
      same || (candidates[0] && (board.properties[candidates[0].key] || previous.properties[candidates[0].key]));
    const source = same ? face.key : candidates[0]?.key;
    const generated = !value || (!same && source !== undefined && assigned.has(source));
    if (source) {
      assigned.add(source);
    }
    let name = value?.name ?? 'Territory 1';
    const base = name;
    for (let suffix = 2; generated && (used.has(territoryId(name)) || reserved.has(territoryId(name))); suffix++) {
      const ending = ` ${suffix}`;
      name = `${base.slice(0, TERRITORY_NAME_LIMIT - ending.length).trimEnd()}${ending}`;
    }
    used.add(territoryId(name));
    const id = generated ? freshTerritoryId(name, new Set([...keptIds, ...ids])) : propertyId(value!);
    ids.add(id);
    properties[face.key] = value ? { ...value, name, id } : { ...defaults(name), id };
  }
  return { ...board, properties };
}
export function arrakisBoard(): Board {
  return structuredClone(arrakis.board) as unknown as Board;
}

function nearestBoundary(board: Board, point: Point) {
  let closest: { edge: Edge; t: number; point: Point; distance: number } | undefined;
  for (const edge of board.edges) {
    const count = edge.kind === 'line' ? 1 : 128;
    for (let i = 0; i < count; i++) {
      const a = at(board, edge, i / count),
        b = at(board, edge, (i + 1) / count);
      const p = project(point, a, b),
        t = (i + p.t) / count;
      if (t < 0.001 || t > 0.999) {
        continue;
      }
      if (!closest || p.distance < closest.distance) {
        closest = { edge, t, point: at(board, edge, t), distance: p.distance };
      }
    }
  }
  return closest;
}
export function snapPoint(
  board: Board,
  point: Point,
  enabled: boolean,
  radius = 12,
  excludeNode?: string
): { point: Point; node?: string; feedback: string } {
  const nearby = Object.entries(board.nodes)
    .filter(([node]) => node !== excludeNode)
    .map(([node, p]) => ({ node, p, d: distance(p, point) }))
    .sort((a, b) => a.d - b.d)[0];
  if (nearby && nearby.d < (enabled ? radius : 0.5)) {
    return { point: nearby.p, node: nearby.node, feedback: 'Snapped to boundary point' };
  }
  if (!enabled) {
    return { point, feedback: 'Free point' };
  }
  /* A dragged point never attracts itself or the edges attached to it. */
  const boundary = nearestBoundary(
    excludeNode
      ? {
          ...board,
          edges: board.edges.filter((e) => e.a !== excludeNode && e.b !== excludeNode),
        }
      : board,
    point
  );
  if (boundary && boundary.distance < radius && !boundary.edge.id.startsWith('rim')) {
    return { point: boundary.point, feedback: 'Snapped to shared boundary' };
  }
  const sector = sectorLines
    .map(([a, b]) => ({ a: a as Point, b: b as Point, ...project(point, a as Point, b as Point) }))
    .sort((a, b) => a.distance - b.distance)[0];
  let next = point,
    feedback = 'Free point';
  if (sector && sector.distance < radius) {
    next = lerp(sector.a, sector.b, sector.t);
    feedback = 'Snapped to sector guide';
  }
  if (Math.abs(distance(next, CENTER) - RADIUS) < radius) {
    if (feedback === 'Snapped to sector guide') {
      next = sector.b;
    } else {
      const theta = Math.atan2(next[1] - CENTER[1], next[0] - CENTER[0]);
      next = [CENTER[0] + RADIUS * Math.cos(theta), CENTER[1] + RADIUS * Math.sin(theta)];
    }
    feedback = feedback === 'Free point' ? 'Snapped to circle boundary' : feedback + ' · Circle boundary';
  }
  return { point: next, feedback };
}
/** Where the storm's sector boundary `index` meets the rim, at the table's own sector boundaries, so map lines meet the rim dividers and the storm's wedge. */
export function sectorRim(index: number): Point {
  const angle = (index / TABLE_SECTOR_COUNT) * Math.PI * 2;
  return [CENTER[0] + RADIUS * Math.cos(angle), CENTER[1] + RADIUS * Math.sin(angle)];
}

/** Where along the ray from the centre towards `rim` (0 at the centre, 1 at the rim) it crosses an edge of `rings`. */
function rayCrossings(direction: Point, rings: readonly (readonly Point[])[]): number[] {
  const crossings: number[] = [];
  for (const ring of rings) {
    for (let index = 0; index < ring.length; index++) {
      const a = ring[index]!;
      const b = ring[(index + 1) % ring.length]!;
      const edge: Point = [b[0] - a[0], b[1] - a[1]];
      const denominator = direction[0] * edge[1] - direction[1] * edge[0];
      if (Math.abs(denominator) < 1e-12) {
        continue;
      }
      const offset: Point = [a[0] - CENTER[0], a[1] - CENTER[1]];
      const t = (offset[0] * edge[1] - offset[1] * edge[0]) / denominator;
      const u = (offset[0] * direction[1] - offset[1] * direction[0]) / denominator;
      if (t > 0 && t < 1 && u >= 0 && u <= 1) {
        crossings.push(t);
      }
    }
  }
  return crossings;
}

/** Whether a point lies inside `rings`, counted even-odd so a ring inside another is a hole. */
function insideRings(point: Point, rings: readonly (readonly Point[])[]): boolean {
  let inside = false;
  for (const ring of rings) {
    for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
      const [ax, ay] = ring[index]!;
      const [bx, by] = ring[previous]!;
      if (ay > point[1] !== by > point[1] && point[0] < ((bx - ax) * (point[1] - ay)) / (by - ay) + ax) {
        inside = !inside;
      }
    }
  }
  return inside;
}

/**
 * The stretches of the sector line from the centre to `rim` that lie outside `rings`.
 * Sector lines are drawn there, leaving out the polar sink as the classic map did;
 * a line that crosses no ring is one stretch from the centre.
 */
export function sectorSegments(rim: Point, rings: readonly (readonly Point[])[]): [Point, Point][] {
  const direction: Point = [rim[0] - CENTER[0], rim[1] - CENTER[1]];
  const at = (t: number): Point => [CENTER[0] + direction[0] * t, CENTER[1] + direction[1] * t];
  const stops = [0, ...rayCrossings(direction, rings).sort((x, y) => x - y), 1];
  const segments: [number, number][] = [];
  for (let index = 1; index < stops.length; index++) {
    const [from, to] = [stops[index - 1]!, stops[index]!];
    if (to - from < 1e-9 || insideRings(at((from + to) / 2), rings)) {
      continue;
    }
    const last = segments.at(-1);
    if (last && Math.abs(last[1] - from) < 1e-9) {
      last[1] = to;
    } else {
      segments.push([from, to]);
    }
  }
  return segments.map(([from, to]) => [at(from), at(to)]);
}

/* The storm's sectors, from the centre to the rim. */
const sectorLines: [Point, Point][] = Array.from({ length: TABLE_SECTOR_COUNT }, (_, index) => [
  CENTER,
  sectorRim(index),
]);
export const referenceSectors = sectorLines
  .map(
    ([a, b]) =>
      `<path d="M${a.join(' ')}L${b.join(' ')}" fill="none" stroke="#705327" stroke-width="1.1" stroke-dasharray="5 2"/>`
  )
  .join('');

function splitEdge(board: Board, edge: Edge, t: number, node: string, point: Point): [Edge, Edge] {
  const first: Edge = { ...edge, id: `${edge.id}:a`, b: node },
    second: Edge = { ...edge, id: `${edge.id}:b`, a: node };
  if (edge.kind === 'cubic') {
    const a = board.nodes[edge.a],
      b = board.nodes[edge.b],
      d = derivative(board, edge, t);
    first.c1 = lerp(a, edge.c1!, t);
    first.c2 = [point[0] - (d[0] * t) / 3, point[1] - (d[1] * t) / 3];
    second.c1 = [point[0] + (d[0] * (1 - t)) / 3, point[1] + (d[1] * (1 - t)) / 3];
    second.c2 = lerp(edge.c2!, b, t);
  }
  if (edge.kind === 'arc') {
    const parameters = arcParameters(board, edge),
      angle = Math.abs(parameters.delta);
    first.arc = [parameters.rx, parameters.ry, edge.arc![2], 0, edge.arc![4]];
    first.arc[3] = angle * t > Math.PI ? 1 : 0;
    second.arc = [parameters.rx, parameters.ry, edge.arc![2], 0, edge.arc![4]];
    second.arc[3] = angle * (1 - t) > Math.PI ? 1 : 0;
  }

  return [first, second];
}

function remapAppearance(properties: Board['properties'], edge: Edge, t: number, first: Edge, second: Edge) {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => {
      if (!value.appearance) {
        return [key, value];
      }
      const appearance = value.appearance.map((contour) => ({
        ...contour,
        segments: contour.segments.map((segment) => ({
          ...segment,
          values: segment.values.map((anchor) => {
            if (typeof anchor === 'number' || anchor.edge !== edge.id) {
              return anchor;
            }
            return {
              ...anchor,
              edge: anchor.t <= t ? first.id : second.id,
              t: anchor.t <= t ? anchor.t / t : (anchor.t - t) / (1 - t),
            };
          }),
        })),
      }));
      return [key, { ...value, appearance }];
    })
  );
}

export function connectPoint(
  board: Board,
  input: Point,
  snapping: boolean,
  radius = 12,
  targetEdge?: string
): { board: Board; node: string; point: Point; feedback: string } {
  const snapped = snapPoint(board, boundPoint(input), snapping, radius);
  if (snapped.node && !targetEdge) {
    return { board, node: snapped.node, point: snapped.point, feedback: snapped.feedback };
  }
  const closest = nearestBoundary(
    targetEdge ? { ...board, edges: board.edges.filter((e) => e.id === targetEdge) } : board,
    snapped.point
  );
  const connects = closest && (targetEdge || closest.distance < (snapping ? radius : 0.5));
  const point = boundPoint(connects ? closest.point : snapped.point);
  const node = `point-${crypto.randomUUID()}`;
  const nodes = { ...board.nodes, [node]: point };
  let edges = board.edges;
  let properties = board.properties;
  if (connects) {
    const { edge, t } = closest;
    const [first, second] = splitEdge(board, edge, t, node, point);
    edges = board.edges.flatMap((v) => (v === edge ? [first, second] : [v]));
    properties = remapAppearance(board.properties, edge, t, first, second);
  }
  return {
    board: { ...board, nodes, edges, properties },
    node,
    point,
    feedback: connects ? `${snapped.feedback} · Connected to shared boundary` : snapped.feedback,
  };
}

export function pointRemovalReason(board: Board, node: string): string | null {
  const edges = board.edges.filter((e) => e.a === node || e.b === node);
  if (edges.some((edge) => edge.fixed)) {
    return 'The imported outer circle stays in place.';
  }
  if (edges.length > 2) {
    return 'Remove a connected edge before removing this junction.';
  }
  if (edges.some((e) => e.id.startsWith('rim')) && !node.startsWith('point-')) {
    return 'The four circle anchors stay in place.';
  }
  return null;
}
export function removePoint(board: Board, node: string): Board {
  if (pointRemovalReason(board, node)) {
    return board;
  }
  const attached = board.edges.filter((e) => e.a === node || e.b === node);
  const edges = board.edges.filter((e) => e.a !== node && e.b !== node);
  if (attached.length === 2) {
    const [first, second] = attached;
    const a = first.a === node ? first.b : first.a,
      b = second.a === node ? second.b : second.a;
    if (a !== b) {
      const joining: Edge = { id: `joined-${crypto.randomUUID()}`, a, b, kind: 'line' };
      if (attached.every((e) => e.id.startsWith('rim') && e.kind === 'arc')) {
        const sweep = first.b === node ? first.arc![4] : 1 - first.arc![4];
        const angle = Math.abs(arcParameters(board, first).delta) + Math.abs(arcParameters(board, second).delta);
        joining.id = `rim-${joining.id}`;
        joining.kind = 'arc';
        joining.arc = [RADIUS, RADIUS, 0, angle > Math.PI ? 1 : 0, sweep as 0 | 1];
      }
      edges.push(joining);
    }
  }
  const nodes = { ...board.nodes };
  delete nodes[node];
  return { ...board, nodes, edges };
}

export function blankBoard(): Board {
  const board: Board = {
    nodes: {
      e: [CENTER[0] + RADIUS, CENTER[1]],
      s: [CENTER[0], CENTER[1] + RADIUS],
      w: [CENTER[0] - RADIUS, CENTER[1]],
      n: [CENTER[0], CENTER[1] - RADIUS],
    },
    edges: [
      ['e', 's'],
      ['s', 'w'],
      ['w', 'n'],
      ['n', 'e'],
    ].map(([a, b], i) => ({ id: `rim-${i}`, a, b, kind: 'arc', arc: [RADIUS, RADIUS, 0, 0, 1] })),
    properties: {},
  };
  const faces = derive(board).faces;
  return { ...board, properties: Object.fromEntries(faces.map((f) => [f.key, defaults('Territory 1')])) };
}

/** Removing an interior connection preserves its endpoints; the circular boundary remains connected. */
export function removeConnection(board: Board, id: string): Board {
  if (board.edges.some((edge) => edge.id === id && (edge.fixed || edge.id.startsWith('rim')))) {
    return board;
  }
  return { ...board, edges: board.edges.filter((edge) => edge.id !== id) };
}

/** Existing face loops redraw directly while a point moves; topology is rebuilt when the move ends. */
export function facePath(board: Board, face: Face) {
  const edges = new Map(board.edges.map((edge) => [edge.id, edge]));
  return face.boundaries
    .map((ring) => {
      if (!ring.length || ring.some((part) => !edges.has(part.edge))) {
        return face.path;
      }
      return (
        `M${xy(at(board, edges.get(ring[0].edge)!, ring[0].t0))}` +
        ring.map((part) => command(board, edges.get(part.edge)!, part.t0, part.t1)).join('') +
        'Z'
      );
    })
    .join('');
}
