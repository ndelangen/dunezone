import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { DOMParser } from 'linkedom';
import sharp from 'sharp';
import { ExtrudeGeometry } from 'three';
import { SVGLoader } from 'three/examples/jsm/loaders/SVGLoader.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

import { TABLE_SECTOR_COUNT } from '../../src/shared/play/tableSettings';

/**
 * Hundredths of an inch.
 * TTS assembles one of these two sections per storm sector, so moving a crest never requires a new model or a network request.
 */
export const stationDistance = 1650;
export const rimHeight = 17;
const collar = 146;
const edge = Math.PI / TABLE_SECTOR_COUNT;
/**
 * Each face belongs to one tinted solid.
 * The thin bands and dividers share vertices with the surrounding rail and never overlap it.
 */
export const rimTints = {
  body: '#231D19',
  bevel: '#57432E',
  brass: '#D6B274',
  seat: '#967E57',
};
type Finish = keyof typeof rimTints;
type Profile = [radius: number, height: number, finish: Finish];
/**
 * The terrain and the storm end at 15 inches.
 * Turn the inner lip over the join, and leave an uninterrupted channel inside the station cutouts.
 */
const rail: Profile[] = [
  [1483, 14, 'body'],
  [1485, 18, 'body'],
  [1488, 21, 'bevel'],
  [1491, 22, 'brass'],
  [1504, 22, 'body'],
  [1507, 22, 'brass'],
  [1510, 19, 'bevel'],
  [1513, rimHeight, 'body'],
  [1619, rimHeight, 'body'],
  [1622, 16, 'bevel'],
  [1625, 16, 'brass'],
  [1628, 16, 'body'],
  [1636, 16, 'brass'],
  [1639, rimHeight, 'bevel'],
  [1676, rimHeight, 'body'],
  [1680, 15, 'bevel'],
  [1683, 12, 'bevel'],
  [1683, 4, 'bevel'],
  [1685, 0, 'body'],
];
const seat: Profile[] = [
  [0, rimHeight - 3, 'seat'],
  [127, rimHeight - 3, 'seat'],
  [131, rimHeight - 3, 'body'],
  [134, 22, 'bevel'],
  [136, 23, 'brass'],
  [141, 23, 'brass'],
  [144, 20, 'bevel'],
  [collar, 17, 'bevel'],
  [collar, 4, 'bevel'],
  [collar, 0, 'body'],
];

/**
 * Trim the rail where it meets the circular seat, using the same two intersecting circles as Play's createBoardRimShape.
 */
function joinAngle(r: number) {
  const inset = collar - 3;
  if (r <= stationDistance - inset) {
    return 0;
  }
  return Math.acos((r * r + stationDistance ** 2 - inset ** 2) / (2 * r * stationDistance));
}

type Sweep = { origin: number; side: number; steps: number; station: boolean };

function angles({ origin, side, station }: Sweep, radius: number) {
  if (origin) {
    return { start: 0, end: 2 * Math.PI };
  }
  const cut = station ? joinAngle(radius) : 0;
  return side > 0 ? { start: cut, end: edge } : { start: -edge, end: -cut };
}

/**
 * At a station, a chord across the entire band would cut through the compass bed.
 * Subdivide the cut until it stays within the outer bevel.
 */
function railProfile(station: boolean) {
  if (!station) {
    return rail;
  }
  const profile: Profile[] = [];
  for (const point of rail) {
    if (point[0] === 1619) {
      for (let r = 1520; r < point[0]; r += 14) {
        profile.push([r, rimHeight, 'body']);
      }
    }
    profile.push(point);
  }
  return profile;
}

/**
 * Only the rail channel crosses this band.
 * Seat profiles stop at the collar.
 */
function dividerIndex({ side, steps }: Sweep, radius: number) {
  if (radius <= 1513 || radius > 1619) {
    return -1;
  }
  return side > 0 ? steps - 1 : 0;
}

function rimMesh() {
  const vertices: string[] = [];
  const layers = new Map<Finish, { vertices: Map<number, number>; faces: string[] }>();
  function face(a: number, b: number, c: number, finish: Finish) {
    const layer = layers.get(finish) ?? { vertices: new Map<number, number>(), faces: [] as string[] };
    layers.set(finish, layer);
    const index = (i: number) => {
      if (!layer.vertices.has(i)) {
        layer.vertices.set(i, layer.vertices.size + 1);
      }
      return layer.vertices.get(i);
    };
    layer.faces.push(`f ${index(a)} ${index(b)} ${index(c)}`);
  }
  function files() {
    const files = new Map<Finish, string>();
    for (const [finish, layer] of layers) {
      const points = Array.from(layer.vertices.keys(), (i) => vertices[i - 1]);
      files.set(finish, [...points, ...layer.faces, ''].join('\n'));
    }
    return files;
  }

  return { vertices, face, files };
}

type RimMesh = ReturnType<typeof rimMesh>;

function stormArrow({ vertices, face }: RimMesh) {
  const svg = readFileSync(new URL('../../media/vector/generic/arrowhead-triangle.svg', import.meta.url), 'utf8');
  const shapes = new SVGLoader().parse(svg).paths.flatMap((path) => path.toShapes());
  const shape = new ExtrudeGeometry(shapes, { depth: 2.5, bevelEnabled: false, curveSegments: 2 }).center();
  const scale = 41 / shape.boundingBox!.max.x;
  const arrow = mergeVertices(shape.deleteAttribute('uv'));
  shape.dispose();
  const points = arrow.getAttribute('position');
  const angle = 0.7 * edge;
  const first = vertices.length + 1;
  /**
   * TTS mirrors X.
   * The SVG tip points along the positive OBJ tangent, which becomes the direction of decreasing storm sectors on the table.
   */
  for (let i = 0; i < points.count; i++) {
    const radius = 1566 + points.getX(i) * scale;
    const tangent = -points.getY(i) * scale;
    const x = radius * Math.sin(angle) + tangent * Math.cos(angle);
    const z = radius * Math.cos(angle) - tangent * Math.sin(angle);
    /* Sink the base half a unit into the rail and raise the face by two. */
    const y = rimHeight + 0.75 + points.getZ(i);
    vertices.push(`v ${x.toFixed(5)} ${y} ${z.toFixed(5)}`);
  }
  const indices = arrow.getIndex()!;
  const normals = arrow.getAttribute('normal');
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i);
    if (normals.getZ(a) >= 0) {
      face(first + a, first + indices.getX(i + 2), first + indices.getX(i + 1), 'brass');
    }
  }
  arrow.dispose();
}

function sample(vertices: string[], sweep: Sweep, [radius, height]: Profile) {
  const first = vertices.length + 1;
  const { start, end } = angles(sweep, radius);
  const last = radius ? sweep.steps : 0;
  for (let i = 0; i <= last; i++) {
    const angle = start + ((end - start) * i) / sweep.steps;
    const x = radius * Math.sin(angle),
      z = sweep.origin + radius * Math.cos(angle);
    vertices.push(`v ${x.toFixed(5)} ${height} ${z.toFixed(5)}`);
  }
  return first;
}

function strip({ face }: RimMesh, sweep: Sweep, [radius, , finish]: Profile, [previous, first]: [number, number]) {
  const fan = first === previous + 1;
  const divider = dividerIndex(sweep, radius);
  for (let i = 0; i < sweep.steps; i++) {
    const a = fan ? previous : previous + i;
    const b = first + i;
    const color = i === divider ? 'brass' : finish;
    face(a, b, b + 1, color);
    if (!fan) {
      face(a, b + 1, a + 1, color);
    }
  }
}

function sweep(mesh: RimMesh, profile: Profile[], settings: Sweep) {
  let previous = 0;
  for (const point of profile) {
    const first = sample(mesh.vertices, settings, point);
    if (previous) {
      strip(mesh, settings, point, [previous, first]);
    }
    previous = first;
  }
}

/**
 * A flat collision surface lets a crest flip or land in any sector.
 * Stay outside the terrain and omit the channels and raised moulding.
 */
const top: Profile[] = [
  [1507, rimHeight, 'body'],
  [1676, rimHeight, 'body'],
];

function section(station: boolean, support = false) {
  const mesh = rimMesh();
  const profile = support ? top : railProfile(station);
  const railSteps = station ? 46 : 62;
  const steps = support ? 8 : railSteps;
  for (const side of [-1, 1]) {
    sweep(mesh, profile, { origin: 0, steps, side, station });
  }
  if (!support) {
    stormArrow(mesh);
  }
  if (station) {
    sweep(mesh, seat, { origin: stationDistance, steps: 128, side: 0, station });
  }
  return mesh.files();
}

export function generateRim(objRoot: string) {
  Object.assign(globalThis, { DOMParser });
  const root = join(objRoot, 'rim');
  mkdirSync(root, { recursive: true });
  let files = 0;
  for (const name of ['plain', 'station']) {
    for (const [finish, source] of section(name === 'station')) {
      writeFileSync(join(root, name + '-' + finish + '.obj'), source);
      files++;
    }
  }
  writeFileSync(join(root, 'support.obj'), section(false, true).get('body')!);
  /* The original Faction location model from Dreamrules, including its recessed compass. */
  copyFileSync(join(import.meta.dirname, 'dreamrules-compass.obj'), join(root, 'compass.obj'));
  return files + 2;
}

/* Play's sitting-out sign, with a narrower stroke so the small crest stays legible. */
export async function generateCrestDecal(root: string) {
  const shape = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="-100 -100 200 200">
    <g fill="none" stroke="#080706" stroke-width="12">
      <circle r="80"/>
      <path d="M-54 54L54 -54"/>
    </g>
  </svg>`;
  /* Palette ordering varied across platforms and gave the same decal two download URLs. */
  await sharp(Buffer.from(shape)).png({ compressionLevel: 9 }).toFile(join(root, 'rim/sitting-out.png'));
  return 1;
}
