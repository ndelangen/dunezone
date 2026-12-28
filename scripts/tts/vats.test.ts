import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Object3D } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { generateVats, tanksPad } from './vats';

let pad: Object3D, title: Object3D;

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-vats-'));
  try {
    await generateVats(root);
    function model(name: string) {
      const obj = new OBJLoader().parse(readFileSync(join(root, 'vats', name + '.obj'), 'utf8'));
      obj.scale.setScalar(0.01);
      obj.updateMatrixWorld();
      return obj;
    }
    pad = model('pad');
    title = model('name');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function surface(radius: number, angle: number) {
  const from = new Vector3(radius * Math.sin(angle), 1, -radius * Math.cos(angle));
  return new Raycaster(from, new Vector3(0, -1, 0)).intersectObject(pad)[0];
}

test('the rounded lip clears the crest ring and the nearest player station', () => {
  const { inner, outer, halfAngle } = tanksPad;
  for (const angle of [-0.5, 0, 0.5]) {
    expect(surface(17.8, angle)).toBeUndefined();
    expect(surface(21.73, angle)).toBeUndefined();
    for (const r of [inner + 0.074, outer - 0.074]) {
      const lip = surface(r, angle)!;
      expect(lip.uv!.x).toBeCloseTo(0.5);
      expect(lip.point.y).toBeGreaterThan(0.02);
    }
  }
  for (const sign of [-1, 1]) {
    expect(surface(19, sign * (halfAngle + 0.01))).toBeUndefined();
    expect(surface(19, sign * (halfAngle - 0.01))).toBeDefined();
    expect(surface(inner + 0.025, sign * (halfAngle - 0.002))).toBeUndefined();
  }
});

test('each faction crest and its casualties sit on the same dark surface at every table size', () => {
  for (let count = 2; count <= 16; count++) {
    for (let seat = 0; seat < count; seat++) {
      const angle = tanksPad.halfAngle * ((2 * seat + 1) / count - 1);
      for (const r of [18.55, 19.65, 20.69]) {
        const bed = surface(r, angle)!;
        expect(bed.uv!.x).toBeCloseTo(0.5 / 7);
        expect(bed.point.y).toBeCloseTo(0.004, 4);
      }
    }
  }
});

test('the title clears the casualty rows and sits between the bed and the brass lip', () => {
  const { min, max } = new Box3().setFromObject(title);
  expect(min.y).toBeGreaterThan(surface(tanksPad.title, 0)!.point.y);
  expect(max.x).toBeCloseTo(-min.x);
  expect(max.x - min.x).toBeGreaterThan(2);
  expect(tanksPad.title - max.z).toBeGreaterThan(20.69);
  expect(Math.hypot(max.x, tanksPad.title - min.z)).toBeLessThan(tanksPad.outer - 0.12);
});
