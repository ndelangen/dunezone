import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { wheel } from './wheel';

let face: Mesh, rim: Mesh, token: Mesh;
let generated: number, files: string[];
let paperSource: string;
beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-wheel-'));
  try {
    generated = await wheel(root);
    files = readdirSync(root);
    const source = (name: string) => readFileSync(join(root, name + '.obj'), 'utf8');
    const load = (obj: string) => new OBJLoader().parse(obj).children[0] as Mesh;
    paperSource = source('paper');
    face = load(paperSource);
    token = load(source('token'));
    rim = load(source('rim'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('wheel bevels share printed coordinates while keeping separate vertices for shading', () => {
  const positions = paperSource.match(/^v .+$/gm)!;
  const uv = paperSource.match(/^vt .+$/gm)!;
  expect(new Set(uv).size).toBe(uv.length);
  expect(uv.length).toBeLessThan(positions.length / 4);
  expect(new Set(positions).size).toBeLessThan(positions.length);
  expect(face.geometry.getAttribute('uv').count).toBe(face.geometry.getAttribute('position').count);
});

test('the wheel build includes a plate, brass trim and collider for each dial layout', () => {
  expect(files).toHaveLength(generated);
  for (const count of [1, 2, 3]) {
    for (const suffix of ['', '-brass', '-collider']) {
      expect(files).toContain(`mount-${count}${suffix}.obj`);
    }
  }
});

/* Shoot through the same point on the private face and its flipped counterpart. */
function hit(mesh: Mesh, sign: number, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x * sign, sign, z), new Vector3(0, -sign, 0), 0, 1);
  return ray.intersectObject(mesh)[0];
}

test('both paper faces keep the printed artwork upright after a flip', () => {
  for (const sign of [-1, 1]) {
    for (const [x, z, u, v] of [
      [1.125, 0.45, 0.25, 0.6],
      [-0.9, 0.9, 0.7, 0.7],
    ] as const) {
      const print = hit(face, sign, x, z)!.uv!;
      expect(print.x).toBeCloseTo(u, 4);
      expect(print.y).toBeCloseTo(v, 4);
    }
  }
});

test('the token print runs continuously around both sides, recessed below the paper', () => {
  const plate = new Box3().setFromObject(face);
  const print = new Box3().setFromObject(token);
  const base = new Box3().setFromObject(rim);
  expect(base.max.x).toBeGreaterThan(print.max.x);
  expect(print.max.x).toBeGreaterThan(plate.max.x);
  for (const sign of [-1, 1]) {
    const paper = hit(face, sign, 0.04, 0.07)!;
    for (let i = 0; i < 96; i++) {
      const t = ((i + 0.25) * Math.PI) / 48;
      const x = 2.16 * Math.cos(t);
      const z = 2.16 * Math.sin(t);
      const ink = hit(token, sign, x, z)!;
      const rimHit = hit(rim, sign, x, z)!;
      expect(hit(face, sign, x, z)).toBeUndefined();
      expect(ink.distance - paper.distance).toBeGreaterThan(0.05);
      expect(rimHit.distance - ink.distance).toBeGreaterThan(0.006);
      /* The faction token's printed circle lies at 92% of the texture radius. */
      expect(Math.hypot(ink.uv!.x - 0.5, ink.uv!.y - 0.5)).toBeCloseTo(0.46, 2);
    }
  }
});

test('the strength window shows the same print as the edge, with the back upright', () => {
  for (const sign of [-1, 1]) {
    const strength = hit(token, sign, 0.19, 1.68)!;
    expect(hit(face, sign, 0.19, 1.68)).toBeUndefined();
    expect(strength.distance).toBeCloseTo(hit(token, sign, 0, 2.15)!.distance, 5);
    expect(strength.uv!.x).toBeLessThan(0.5);
    expect(strength.uv!.y).toBeGreaterThan(0.85);
  }
});

test('the token leaves the Cheap Hero well and the thumb notch clear on either face', () => {
  for (const sign of [-1, 1]) {
    for (const x of [-0.88, 0.04]) {
      expect(hit(face, sign, x, -0.64)).toBeUndefined();
      expect(hit(token, sign, x, -0.64)).toBeUndefined();
      expect(hit(rim, sign, x, -0.64)!.point.y).toBeCloseTo(sign * 0.08, 5);
    }
  }
});
