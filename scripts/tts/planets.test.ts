import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Raycaster, Vector3 } from 'three';
import type { Object3D } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generatePlanets } from './planets';

const down = (x: number, z: number) => new Raycaster(new Vector3(x, 100, z), new Vector3(0, -1, 0));

function checkSurface(planet: Object3D, support: Object3D, x: number, z: number) {
  const ray = down(x, z);
  const face = ray.intersectObject(planet)[0]!;
  expect(face.uv!.x).toBeCloseTo(0.5 - x / 100);
  expect(face.uv!.y).toBeCloseTo(0.5 + z / 100);
  if (Math.hypot(x, z) > 46) {
    expect(ray.intersectObject(support)).toHaveLength(0);
  } else {
    expect(face.point.y).toBeCloseTo(50);
    expect(ray.intersectObject(support)[0]!.point.y).toBeCloseTo(face.point.y);
  }
}

test('a world keeps the whole illustration and supports the stacks on one level', () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-worlds-'));
  try {
    expect(generatePlanets(root)).toBe(2);
    const load = (name: string) => new OBJLoader().parse(readFileSync(join(root, 'planet', name + '.obj'), 'utf8'));
    const planet = load('world');
    const support = load('support');

    for (const x of [-49, -10, 0, 10, 49]) {
      for (const z of [-49, -10, 0, 10, 49]) {
        checkSurface(planet, support, x, z);
      }
    }
    for (const x of [-44, -30, 30, 44]) {
      const hit = down(x, 0).intersectObject(support)[0]!;
      expect(hit.point.y).toBeCloseTo(50);
      expect(hit.face?.normal.y).toBeCloseTo(1, 10);
    }
  } finally {
    rmSync(root, { force: true, recursive: true });
  }
});
