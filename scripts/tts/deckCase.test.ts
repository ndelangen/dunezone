import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generateDeckCase } from './deckCase';

test('the deck case leaves the rail and adjacent card wells clear', () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-case-'));
  try {
    expect(generateDeckCase(root)).toBe(2);
    const load = (name: string) => {
      const source = readFileSync(join(root, 'cases', name + '.obj'), 'utf8');
      return new OBJLoader().parse(source).children[0] as Mesh;
    };
    const body = load('deck');
    const collider = load('deck-collider');
    const bounds = new Box3().setFromObject(body);
    expect(19.03 - bounds.max.x).toBeGreaterThan(17.84);
    expect(21.36 - 19.03 - 1.12).toBeGreaterThan(bounds.max.x);
    expect(3.34 - 1.55).toBeGreaterThan(bounds.max.z);
    expect(bounds.min.y).toBe(0);
    expect(bounds.containsBox(new Box3().setFromObject(collider))).toBe(true);
    expect(collider.geometry.getAttribute('position').count / 3).toBeLessThan(255);
    const pick = (mesh: Mesh, x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
      return ray.intersectObject(mesh)[0];
    };
    /**
     * The emblem lies at 0.58.
     * The raised lip protects it, and the flat picking surface covers the whole top even across the recessed centre.
     */
    expect(pick(body, 0, 0)?.point.y).toBeLessThan(0.58);
    expect(pick(body, 1, 0)?.point.y).toBeGreaterThan(0.58);
    expect(pick(body, 1, 0)?.uv?.x).toBe(0.875);
    expect(pick(collider, 0, 0)?.point.y).toBeCloseTo(bounds.max.y);
    expect(pick(collider, 1, 1.12)).toBeDefined();
    expect(pick(collider, 1.07, 1.39)).toBeUndefined();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
