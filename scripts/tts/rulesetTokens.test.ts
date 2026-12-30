import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { expect, test } from 'vite-plus/test';

import { generateRulesetTokens } from './rulesetTokens';

function token() {
  const root = mkdtempSync(join(tmpdir(), 'tts-ruleset-'));
  try {
    const load = (name: string) => {
      const source = readFileSync(join(root, 'ruleset', name + '.obj'), 'utf8');
      return new OBJLoader().parse(source).children[0] as Mesh;
    };
    expect(generateRulesetTokens(root)).toBe(3);
    return { base: load('base'), cover: load('cover'), collider: load('collider') };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

function pick(mesh: Mesh, side: number, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x, side, z), new Vector3(0, -side, 0));
  return ray.intersectObject(mesh)[0];
}

test('the rounded square rests on either rim and can be picked near the corners', () => {
  const { base, collider } = token();
  const bounds = new Box3().setFromObject(base);
  const size = bounds.getSize(new Vector3());
  expect(size.x).toBeCloseTo(5.3);
  expect(size.z).toBeCloseTo(5.3);
  expect(size.y).toBeCloseTo(0.27);
  expect(bounds.containsBox(new Box3().setFromObject(collider))).toBe(true);
  expect(collider.geometry.getAttribute('position').count / 3).toBeLessThan(255);
  for (const side of [-1, 1]) {
    for (const mesh of [base, collider]) {
      expect(pick(mesh, side, 2.4, 2.4)).toBeDefined();
      expect(pick(mesh, side, 2.6, 2.6)).toBeUndefined();
    }
    expect(pick(collider, side, 0, 0)?.point.y).toBeCloseTo(side * 0.135);
    expect(pick(base, side, 2.57, 0)?.uv?.x).toBe(0.875);
    expect(pick(base, side, 2.61, 0)?.normal?.x).toBeGreaterThan(0);
  }
});

test('the cover sits below the rim and reads upright after the TTS import and flip', () => {
  const { base, cover } = token();
  for (const side of [-1, 1]) {
    /* The upper-right quadrant after TTS mirrors X and flips about Z. */
    const x = -side * 1.265;
    const hit = pick(cover, side, x, 1.265);
    expect(hit?.uv?.x).toBeCloseTo(0.75);
    expect(hit?.uv?.y).toBeCloseTo(0.75);
    expect(hit?.face?.normal.y).toBe(side);
    expect(hit!.point.y * side).toBeGreaterThan(pick(base, side, x, 1.265)!.point.y * side);
    expect(hit!.point.y * side).toBeLessThan(pick(base, side, 2.57, 0)!.point.y * side);
  }
});
