import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { objAttribute } from './obj';

const parts = ['base', 'cover', 'collider'] as const;
const coverHalf = 2.53;
const half = 2.65;
const corner = 0.4;

/* Each band samples the centre of one swatch in the table's rail.png. */
const finishes = ['charcoal', 'groove', 'bronze', 'satin'] as const;
type Band = [inset: number, height: number, angle: number, finish?: (typeof finishes)[number]];
const rim: Band[] = [
  [0.12, 0.119, 0],
  [0.106, 0.119, 0, 'groove'],
  [0.098, 0.13, -35, 'bronze'],
  [0.091, 0.135, 0, 'bronze'],
  [0.059, 0.135, 0, 'satin'],
  [0.051, 0.132, 17, 'bronze'],
  [0.033, 0.124, 31],
  [0.015, 0.11, 51],
  [0.004, 0.092, 70],
  [0, 0.071, 90],
];
const hull: Band[] = [
  [0.06, 0.135, 0],
  [0.004, 0.071, 90],
];
const cover: Band[] = [[half - coverHalf, 0.129, 0]];

type Triple = [number, number, number];

function tokenMesh(printed: boolean) {
  const vertices: string[] = [];
  const normals = objAttribute();
  const uv = objAttribute();
  const swatches = finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const faces: string[] = [];
  const round = (n: number) => Number(n.toFixed(6));
  function vertex([x, y, z]: Triple, [nx, ny, nz]: Triple) {
    vertices.push(`v ${round(x)} ${y} ${round(z)}`);
    normals.add(`vn ${round(nx)} ${round(ny)} ${round(nz)}`);
    /* TTS mirrors OBJ X on import and flips over local Z to show the back. */
    if (printed) {
      uv.add(`vt ${round(0.5 - (Math.sign(y) * x) / (2 * coverHalf))} ${round(0.5 + z / (2 * coverHalf))}`);
    }
    return vertices.length;
  }
  function face([a, b, c]: Triple, texture = 1) {
    const ref = (i: number) => `${i}/${printed ? uv.forVertex(i) : texture}/${normals.forVertex(i)}`;
    faces.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`);
  }
  return {
    vertex,
    face,
    source: () => [...vertices, ...(printed ? uv.lines() : swatches), ...normals.lines(), ...faces, ''].join('\n'),
  };
}

type Mesh = ReturnType<typeof tokenMesh>;
type Corner = { x: number; z: number; nx: number; nz: number };

/**
 * All rings share four arc centres.
 * The straight rails meet each arc tangentially.
 */
function corners(steps: number) {
  const d = half - corner;
  const points: Corner[] = [];
  for (const [q, [x, z]] of [
    [d, d],
    [-d, d],
    [-d, -d],
    [d, -d],
  ].entries()) {
    for (let i = 0; i <= steps; i++) {
      const a = ((q + i / steps) * Math.PI) / 2;
      points.push({ x, z, nx: Math.cos(a), nz: Math.sin(a) });
    }
  }
  return points;
}

function ring(mesh: Mesh, points: Corner[], [inset, y, angle]: Band) {
  const tilt = (angle * Math.PI) / 180;
  const r = corner - inset;
  let last = 0;
  for (const { x, z, nx, nz } of points) {
    last = mesh.vertex([x + r * nx, y, z + r * nz], [nx * Math.sin(tilt), Math.cos(tilt), nz * Math.sin(tilt)]);
  }
  return last - points.length + 1;
}

type Strip = { previous: number; start: number; center: number; y: number; texture: number };
function strip({ face }: Mesh, count: number, { previous, start, center, y, texture }: Strip) {
  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    if (center) {
      face(y > 0 ? [center, start + j, start + i] : [center, start + i, start + j]);
    }
    if (previous) {
      face([previous + i, previous + j, start + j], texture);
      face([previous + i, start + j, start + i], texture);
    }
  }
}

function model(part: (typeof parts)[number]) {
  const printed = part === 'cover';
  const steps = part === 'collider' ? 5 : 12;
  const bands = { base: rim, cover, collider: hull }[part];
  const mesh = tokenMesh(printed);
  const points = corners(steps);
  /**
   * Each strip takes its finish from the second ring.
   * Reverse that order on the back.
   */
  const back = bands.map<Band>(([inset, y, angle], i) => [inset, -y, 180 - angle, bands[i + 1]?.[3]]);
  const profile = [...bands, ...back.toReversed()];
  let previous = 0;
  for (const [index, band] of profile.entries()) {
    const [, y, , finish = 'charcoal'] = band;
    const start = ring(mesh, points, band);
    const texture = finishes.indexOf(finish) + 1;
    const center = index === 0 || index === profile.length - 1 ? mesh.vertex([0, y, 0], [0, Math.sign(y), 0]) : 0;
    strip(mesh, points.length, { previous, start, center, y, texture });
    previous = printed ? 0 : start;
  }
  return mesh.source();
}

export function generateRulesetTokens(objRoot: string) {
  const root = join(objRoot, 'ruleset');
  mkdirSync(root, { recursive: true });
  for (const part of parts) {
    writeFileSync(join(root, part + '.obj'), model(part));
  }
  return parts.length;
}
