import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Mesh } from 'three';
import { Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { GEAR_OUTLINE } from '../../src/shared/assets/tokenOutline';
import { generateTech } from './tech';

function token() {
  const root = mkdtempSync(join(tmpdir(), 'tts-tech-'));
  try {
    expect(generateTech(root)).toBe(1);
    const source = readFileSync(join(root, 'cases', 'tech.obj'), 'utf8');
    return new OBJLoader().parse(source).children[0] as Mesh;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('the side wall follows every tooth and gap within the collider triangle limit', () => {
  const mesh = token();
  expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(255);
  for (const [i, [x, y]] of GEAR_OUTLINE.entries()) {
    const [nextX, nextY] = GEAR_OUTLINE[(i + 1) % GEAR_OUTLINE.length]!;
    const midpoint = new Vector3(-(x + nextX) / 2, 0, -(y + nextY) / 2);
    const ray = new Raycaster(midpoint.clone().multiplyScalar(2), midpoint.clone().normalize().negate());
    const [wall] = ray.intersectObject(mesh);
    expect(wall!.point.distanceTo(midpoint)).toBeLessThan(0.00001);
    expect(wall!.face!.normal.y).toBeCloseTo(0);
  }
});

test('the artwork stays upright after a flip and reaches the bevel', () => {
  const mesh = token();
  for (const side of [-1, 1]) {
    const ray = new Raycaster(new Vector3(-side * 0.37, side, 0.43), new Vector3(0, -side, 0));
    const [face] = ray.intersectObject(mesh);
    expect(face?.point.y).toBeCloseTo(side * 0.05, 6);
    expect(face?.uv?.x).toBeCloseTo(0.685, 6);
    expect(face?.uv?.y).toBeCloseTo(0.715, 6);
  }
  const ray = new Raycaster(new Vector3(-0.983, 1, -0.1), new Vector3(0, -1, 0));
  const [edge] = ray.intersectObject(mesh);
  expect(edge?.point.y).toBeGreaterThan(0.036);
  expect(edge?.point.y).toBeLessThan(0.05);
  expect(edge?.uv?.x).toBeCloseTo(0.9915, 6);
  expect(edge?.uv?.y).toBeCloseTo(0.45, 6);
});
