import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { dialMounts } from './dialMount';

function height(mesh: Mesh, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
  return ray.intersectObject(mesh)[0]?.point.y;
}

test('the dial sockets fit a one-inch tile and keep the brass clear of the tile face', () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-mount-'));
  try {
    expect(dialMounts(root)).toBe(9);
    for (const centers of [[0], [-0.73, 0.73], [-1.46, 0, 1.46]]) {
      const read = (suffix: string) => {
        const file = join(root, 'mount-' + centers.length + suffix + '.obj');
        return new OBJLoader().parse(readFileSync(file, 'utf8')).children[0] as Mesh;
      };
      const plate = read('');
      const collider = read('-collider');
      const brass = read('-brass');
      const bounds = new Box3().setFromObject(plate);
      expect(bounds.min.y).toBe(0);
      expect(bounds.max.y).toBeCloseTo(0.073, 5);
      expect(bounds.min.x).toBe(-0.75);
      expect(bounds.max.x).toBe(0.75);
      expect(bounds.min.z).toBeCloseTo(centers[0]! - 0.75, 5);
      expect(bounds.max.z).toBeCloseTo(centers.at(-1)! + 0.75, 5);
      expect(collider.geometry.getAttribute('position').count / 3).toBeLessThan(255);
      for (const z of centers) {
        expect(height(plate, 0, z)).toBeCloseTo(0.05, 5);
        expect(height(brass, 0.685, z)).toBeCloseTo(0.081, 5);
        for (let i = 0; i < 24; i++) {
          const a = (i * Math.PI) / 12;
          const at = (mesh: Mesh, r: number) => height(mesh, r * Math.cos(a), z + r * Math.sin(a));
          expect(at(plate, 0.5)).toBeCloseTo(0.05, 5);
          expect(at(collider, 0.5)).toBeCloseTo(0.05, 5);
          expect(at(brass, 0.5)).toBeUndefined();
          expect(at(plate, 0.53)).toBeGreaterThan(0.05);
          expect(at(brass, 0.55)).toBeCloseTo(0.081, 5);
          expect(at(plate, 0.6)).toBeCloseTo(0.073, 5);
          expect(at(brass, 0.6)).toBeCloseTo(0.081, 5);
          expect(at(brass, 0.635) !== undefined).toBe(i % 3 === 0);
        }
      }
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
