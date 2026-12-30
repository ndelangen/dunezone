import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generateMedals } from './medals';

test('a troop well has a recessed bed and a narrow inlay outside the stack', () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-reserve-'));
  try {
    expect(generateMedals(root)).toBe(4);
    const load = (name: string) => new OBJLoader().parse(readFileSync(join(root, 'medal', name + '.obj'), 'utf8'));
    const base = load('reserve');
    const inlay = load('reserve-inlay');
    const collider = load('collider');
    inlay.scale.setScalar(0.01);
    inlay.updateMatrixWorld();
    for (let i = 0; i < 96; i++) {
      const angle = ((i + 0.41) * Math.PI) / 48;
      const ray = (radius: number) =>
        new Raycaster(new Vector3(radius * Math.cos(angle), 1, radius * Math.sin(angle)), new Vector3(0, -1, 0));
      const stack = ray(0.75 / 0.93);
      expect(stack.intersectObject(inlay)).toHaveLength(0);
      expect(stack.intersectObject(base)[0]!.point.y).toBeCloseTo(0.012);
      expect(stack.intersectObject(collider)[0]!.point.y).toBeCloseTo(0.125);
      const edge = ray(0.92);
      const brass = edge.intersectObject(inlay);
      expect(brass).toHaveLength(1);
      expect(brass[0]!.point.y).toBeGreaterThan(edge.intersectObject(base)[0]!.point.y + 0.03);
      expect(ray(0.96).intersectObject(inlay)).toHaveLength(0);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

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
