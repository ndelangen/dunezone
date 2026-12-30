import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { assert, beforeAll, expect, test } from 'vite-plus/test';

import { generateBattleCallout } from './battleCallout';

function loadModels() {
  const root = mkdtempSync(join(tmpdir(), 'tts-battle-'));
  try {
    expect(generateBattleCallout(root)).toBe(11);
    const load = (name: string) => {
      const source = readFileSync(join(root, 'battle', name + '.obj'), 'utf8');
      return new OBJLoader().parse(source).children[0] as Mesh;
    };
    return {
      panel: load('panel'),
      projection: load('projection'),
      pointerLeft: load('pointer-left'),
      pointerRight: load('pointer-right'),
      pointCollider: load('point-collider'),
      claim: load('claim'),
      collider: load('claim-collider'),
      cancel: load('cancel'),
      left: load('left'),
      right: load('right'),
      choice: load('choice'),
    };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

let models: ReturnType<typeof loadModels>;

beforeAll(() => {
  models = loadModels();
});

/* Probe in CSS pixels from the middle of the piece, after TTS mirrors X. */
function pick(mesh: Mesh, x: number, y: number, side = 1) {
  const ray = new Raycaster(new Vector3(-x * 0.024, side, -y * 0.024), new Vector3(0, -side, 0));
  return ray.intersectObject(mesh)[0];
}

function hit(mesh: Mesh, x: number, y: number, side = 1) {
  const point = pick(mesh, x, y, side);
  assert.isDefined(point, `Missing face at (${x}, ${y}) on side ${side}`);
  return point;
}

test('the 500px panel has the CalloutSurface capsule, concave shoulders and one-pixel tab overlap', () => {
  const { panel } = models;
  const bounds = new Box3().setFromObject(panel);
  expect(bounds.min.x).toBeCloseTo(-6);
  expect(bounds.max.x).toBeCloseTo(6);
  expect(bounds.min.z).toBeCloseTo(-3.576);
  expect(bounds.max.z).toBeCloseTo(2.688);
  for (const sign of [-1, 1]) {
    expect(hit(panel, 0, 0, sign).point.y).toBeCloseTo(sign * 0.02);
    for (const y of [-1, 1]) {
      expect(pick(panel, sign * (250 - 112 * 0.27), y * 112 * 0.73)).toBeUndefined();
      expect(pick(panel, sign * (250 - 112 * 0.31), y * 112 * 0.69)).toBeDefined();
    }
    expect(pick(panel, sign * 95, 114)).toBeDefined();
    expect(pick(panel, sign * 95, 122)).toBeUndefined();
    expect(pick(panel, sign * 85, 140)).toBeDefined();
    expect(pick(panel, sign * 90, 145)).toBeUndefined();
  }
  expect(pick(panel, 0, 148)).toBeDefined();
  expect(pick(panel, 0, 150)).toBeUndefined();
});

test('the projection has open rims and a smooth outward face between them', () => {
  const { geometry } = models.projection;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  expect(positions.count).toBe(80 * 6);
  for (let i = 0; i < positions.count; i += 3) {
    const vertices = [i, i + 1, i + 2].map((j) => new Vector3().fromBufferAttribute(positions, j));
    expect(new Set(vertices.map((p) => p.y))).toEqual(new Set([0, 1]));
    const [a, b, c] = vertices as [Vector3, Vector3, Vector3];
    const face = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const [k, p] of vertices.entries()) {
      const radius = Math.hypot(p.x, p.z);
      expect(radius).toBeCloseTo(p.y === 0 ? 0.78 : 0.42, 6);
      const outward = new Vector3(p.x / radius, 0.36, p.z / radius).normalize();
      const normal = new Vector3().fromBufferAttribute(normals, i + k);
      expect(normal.distanceTo(outward)).toBeLessThan(0.000001);
      expect(face.dot(outward)).toBeGreaterThan(0.999);
      expect([uv.getX(i + k), uv.getY(i + k)]).toEqual([0.5, 0.5]);
    }
  }
});

test('the claim disc and its collider reach the bevel', () => {
  const { claim, collider } = models;
  for (const mesh of [claim, collider]) {
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    expect(size.x).toBeCloseTo(4.32);
    expect(size.z).toBeCloseTo(4.32);
    expect(hit(mesh, 89.6, 0).normal!.x).toBeLessThan(0);
    expect(pick(mesh, 64, 64)).toBeUndefined();
    for (const side of [-1, 1]) {
      expect(hit(mesh, 0, 0, side).point.y).toBeCloseTo(side * 0.04);
    }
  }
  expect(collider.geometry.getAttribute('position').count / 3).toBeLessThan(255);
});

test('the claim disc shows upright artwork on both faces', () => {
  const { claim } = models;
  for (const side of [-1, 1]) {
    const { uv } = hit(claim, side * 45, -45, side);
    assert.isDefined(uv);
    expect(uv.x).toBeCloseTo(0.75);
    expect(uv.y).toBeCloseTo(0.75);
  }
});

const pointerFaces = [
  { part: 'pointerLeft', x: -1, side: 1, start: 0 },
  { part: 'pointerLeft', x: -1, side: -1, start: 3 },
  { part: 'pointerRight', x: 1, side: 1, start: 0 },
  { part: 'pointerRight', x: 1, side: -1, start: 3 },
] as const;

test.each(pointerFaces)(
  '$part meets the other half from the origin to +Z on side $side',
  ({ part, x, side, start }) => {
    const mesh = models[part];
    const positions = mesh.geometry.getAttribute('position');
    expect(positions.count).toBe(6);
    const vertices = [start, start + 1, start + 2].map((i) => new Vector3().fromBufferAttribute(positions, i));
    expect(vertices).toEqual(expect.arrayContaining([new Vector3(), new Vector3(0, 0, 1), new Vector3(-x, 0, 0)]));
    const ray = new Raycaster(new Vector3(-x * 0.25, side, 0.25), new Vector3(0, -side, 0));
    const hits = ray.intersectObject(mesh);
    expect(hits).toHaveLength(1);
    expect(hits[0]!.face!.normal.y).toBe(side);
    expect(hits[0]!.normal!.y).toBe(side);
  }
);

test('the pointer collider is a closed 0.01 inch cube centred on the shared origin', () => {
  const { pointCollider } = models;
  expect(pointCollider.geometry.getAttribute('position').count / 3).toBe(12);
  const bounds = new Box3().setFromObject(pointCollider);
  expect(bounds.getCenter(new Vector3())).toEqual(new Vector3());
  for (const axis of ['x', 'y', 'z'] as const) {
    expect(bounds.getSize(new Vector3())[axis]).toBeCloseTo(0.01, 7);
    for (const sign of [-1, 1]) {
      const start = new Vector3();
      start[axis] = sign;
      const ray = new Raycaster(start, start.clone().negate());
      const [face] = ray.intersectObject(pointCollider);
      assert.isDefined(face);
      expect(face.face!.normal[axis]).toBe(sign);
    }
  }
});

test.each([
  { part: 'left', width: 86, largeLeft: true, largeRight: false },
  { part: 'right', width: 86, largeLeft: false, largeRight: true },
  { part: 'cancel', width: 176, largeLeft: true, largeRight: true },
  { part: 'choice', width: 106, largeLeft: false, largeRight: false },
] as const)(
  '$part has the correct corners after import and uses its own mesh for picking',
  ({ part, width, largeLeft, largeRight }) => {
    const mesh = models[part];
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    expect(size.x).toBeCloseTo(width * 0.024);
    expect(size.z).toBeCloseTo(32 * 0.024);
    expect(size.y).toBeCloseTo(0.08);
    expect(mesh.geometry.getAttribute('position').count / 3).toBeLessThan(255);
    for (const [sign, large] of [
      [-1, largeLeft],
      [1, largeRight],
    ] as const) {
      const x = sign * (width / 2 - 2);
      expect(pick(mesh, x, -14)).toBeDefined();
      expect(pick(mesh, sign * (width / 2 - 0.5), -15.5)).toBeUndefined();
      expect(Boolean(pick(mesh, x, 14))).toBe(!large);
      expect(pick(mesh, sign * (width / 2 - 6), 10)).toBeDefined();
    }
  }
);
