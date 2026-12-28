import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generateMedals } from './medals';

test('a draft medal rests flat on either side and responds to a pick through the centre of its emblem', () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-medal-'));
  try {
    const load = (name: string) => new OBJLoader().parse(readFileSync(join(root, 'medal', name + '.obj'), 'utf8'));
    generateMedals(root);
    const face = new Box3().setFromObject(load('face'));
    const collider = load('collider');
    const bounds = new Box3().setFromObject(collider);
    expect(face.min.y).toBe(-0.125);
    expect(face.max.y).toBe(0.125);
    expect(face.containsBox(bounds)).toBe(true);
    for (const side of [-1, 1]) {
      const ray = new Raycaster(new Vector3(0, side, 0), new Vector3(0, -side, 0));
      const [hit] = ray.intersectObject(collider);
      expect(hit?.point.y).toBeCloseTo(side * 0.125);
      expect(hit?.face?.normal.y).toBe(side);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
