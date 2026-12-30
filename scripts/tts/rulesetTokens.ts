import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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

function model(part: (typeof parts)[number]) {
  const printed = part === 'cover';
  const steps = part === 'collider' ? 5 : 12;
  const bands = { base: rim, cover, collider: hull }[part];
  const vertices: string[] = [];
  const normals: string[] = [];
  const uv = printed ? [] : finishes.map((_, i) => `vt ${(i + 0.5) / finishes.length} 0.5`);
  const faces: string[] = [];
  const round = (n: number) => Number(n.toFixed(6));
  function vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    vertices.push(`v ${round(x)} ${y} ${round(z)}`);
    normals.push(`vn ${round(nx)} ${round(ny)} ${round(nz)}`);
    /* TTS mirrors OBJ X on import and flips over local Z to show the back. */
    if (printed) {
      uv.push(`vt ${round(0.5 - (Math.sign(y) * x) / (2 * coverHalf))} ${round(0.5 + z / (2 * coverHalf))}`);
    }
    return vertices.length;
  }
  function face(a: number, b: number, c: number, texture = 1) {
    const ref = (i: number) => `${i}/${printed ? i : texture}/${i}`;
    faces.push(`f ${ref(a)} ${ref(b)} ${ref(c)}`);
  }
  /**
   * All rings share four arc centres.
   * The straight rails meet each arc tangentially.
   */
  const count = 4 * (steps + 1);
  function ring(inset: number, y: number, angle: number) {
    const first = vertices.length + 1;
    const tilt = (angle * Math.PI) / 180;
    const r = corner - inset;
    const d = half - corner;
    for (let q = 0; q < 4; q++) {
      for (let i = 0; i <= steps; i++) {
        const a = ((q + i / steps) * Math.PI) / 2;
        const x = Math.cos(a),
          z = Math.sin(a);
        vertex(
          (q === 0 || q === 3 ? d : -d) + r * x,
          y,
          (q < 2 ? d : -d) + r * z,
          x * Math.sin(tilt),
          Math.cos(tilt),
          z * Math.sin(tilt)
        );
      }
    }
    return first;
  }

  type Strip = { previous: number; start: number; center: number; y: number; texture: number };
  function strip({ previous, start, center, y, texture }: Strip) {
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      if (center) {
        if (y > 0) {
          face(center, start + j, start + i);
        } else {
          face(center, start + i, start + j);
        }
      }
      if (previous && !printed) {
        face(previous + i, previous + j, start + j, texture);
        face(previous + i, start + j, start + i, texture);
      }
    }
  }

  /**
   * Each strip takes its finish from the second ring.
   * Reverse that order on the back.
   */
  const back = bands.map<Band>(([inset, y, angle], i) => [inset, -y, 180 - angle, bands[i + 1]?.[3]]);
  const profile = [...bands, ...back.toReversed()];
  let previous = 0;
  for (const [index, [inset, y, angle, finish = 'charcoal']] of profile.entries()) {
    const start = ring(inset, y, angle);
    const texture = finishes.indexOf(finish) + 1;
    const center = index === 0 || index === profile.length - 1 ? vertex(0, y, 0, 0, Math.sign(y), 0) : 0;
    strip({ previous, start, center, y, texture });
    previous = start;
  }
  return [...vertices, ...uv, ...normals, ...faces, ''].join('\n');
}

export function generateRulesetTokens(objRoot: string) {
  const root = join(objRoot, 'ruleset');
  mkdirSync(root, { recursive: true });
  for (const part of parts) {
    writeFileSync(join(root, part + '.obj'), model(part));
  }
  return parts.length;
}
