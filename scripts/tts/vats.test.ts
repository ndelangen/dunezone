import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Raycaster, Vector3 } from 'three';
import type { Mesh, Object3D } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { generateVats, tanksPad } from './vats';

let pad: Object3D, title: Object3D, tile: Object3D, collider: Object3D;

beforeAll(async () => {
  const root = mkdtempSync(join(tmpdir(), 'tts-vats-'));
  try {
    await generateVats(root);
    function model(name: string) {
      const obj = new OBJLoader().parse(readFileSync(join(root, 'vats', name + '.obj'), 'utf8'));
      if (name.startsWith('revival')) {
        const { inner, outer, revivalAngle, revivalHeight } = tanksPad;
        const r = (inner + outer) / 2;
        obj.rotation.y = revivalAngle;
        obj.position.set(-r * Math.sin(revivalAngle), revivalHeight, -r * Math.cos(revivalAngle));
      } else {
        obj.scale.setScalar(0.01);
      }
      obj.updateMatrixWorld();
      return obj;
    }
    pad = model('pad');
    title = model('name');
    tile = model('revival');
    collider = model('revival-collider');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function surface(radius: number, angle: number) {
  const from = new Vector3(radius * Math.sin(angle), 1, -radius * Math.cos(angle));
  return new Raycaster(from, new Vector3(0, -1, 0)).intersectObject(pad)[0];
}

// Measure perpendicular to the left end of the Tanks. The tile is on
// the positive side of that line. A shot through the seam must miss both.
function across(radius: number, offset: number) {
  const c = Math.cos(tanksPad.halfAngle),
    s = Math.sin(tanksPad.halfAngle);
  const from = new Vector3(-radius * s - offset * c, 1, -radius * c + offset * s);
  return new Raycaster(from, new Vector3(0, -1, 0));
}

test('the tile and Tanks share a level brass strip all the way around both ends of the seam', () => {
  const corner = 0.459;
  for (const [part, sign, edge] of [
    [pad, -1, 0],
    [tile, 1, 0.12],
  ] as const) {
    for (const [radius, dir] of [
      [tanksPad.inner, -1],
      [tanksPad.outer, 1],
    ] as const) {
      const centre = Math.sqrt((radius - dir * corner) ** 2 - (edge + sign * corner) ** 2);
      for (let i = 0; i <= 12; i++) {
        const angle = ((i / 12) * Math.PI) / 2;
        for (const inset of [0.055, 0.064, 0.086, 0.095]) {
          const r = corner - inset;
          const ray = across(centre + dir * r * Math.sin(angle), edge + sign * (corner - r * Math.cos(angle)));
          const hit = ray.intersectObject(part)[0]!;
          if (inset > 0.06 && inset < 0.09) {
            expect(hit.uv!.x).toBeCloseTo(0.5);
            expect(hit.point.y).toBeCloseTo(0.032, 5);
          } else {
            expect(hit.uv!.x).not.toBeCloseTo(0.5);
          }
        }
      }
    }
  }
});

test('the tile has a flat pickup surface and a uniform gap clear of the sorting area', () => {
  const bounds = new Box3().setFromObject(collider);
  expect(bounds.min.y).toBeCloseTo(0, 5);
  expect(bounds.max.y).toBeCloseTo(0.032, 5);
  expect((collider.children[0] as Mesh).geometry.getAttribute('position').count / 3).toBeLessThan(255);
  for (const radius of [18.5, 19.65, 20.8]) {
    for (const gap of [0.001, 0.119]) {
      expect(across(radius, gap).intersectObjects([pad, tile, collider])).toHaveLength(0);
    }
    expect(across(radius, -0.001).intersectObject(pad)).toHaveLength(1);
    expect(across(radius, 0.121).intersectObject(tile)).toHaveLength(1);
    expect(across(radius, 1.01).intersectObject(collider)[0]?.point.y).toBeCloseTo(0.032);
  }
});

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
