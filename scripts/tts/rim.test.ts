import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Box3, Group, Mesh, Raycaster, Vector3 } from 'three';
import type { Object3D } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test } from 'vite-plus/test';

import { generateRim, rimHeight, stationDistance } from './rim';

let plain: Object3D, station: Object3D, compass: Object3D, support: Object3D;
let count: number;
let files: string[];

beforeAll(() => {
  const root = mkdtempSync(join(tmpdir(), 'tts-rim-'));
  try {
    count = generateRim(root);
    const model = (name: string, scale: number) => {
      const source = readFileSync(join(root, 'rim', name + '.obj'), 'utf8');
      const mesh = new OBJLoader().parse(source);
      mesh.name = name;
      mesh.scale.setScalar(scale);
      mesh.updateMatrixWorld();
      return mesh;
    };
    files = readdirSync(join(root, 'rim')).sort();
    function assembly(name: string) {
      const group = new Group();
      for (const file of files.filter((f) => f.startsWith(name + '-'))) {
        group.add(model(file.slice(0, -4), 0.01));
      }
      return group;
    }
    plain = assembly('plain');
    station = assembly('station');
    support = model('support', 0.01);
    compass = model('compass', 0.46);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function hit(model: Object3D, x: number, z: number) {
  const ray = new Raycaster(new Vector3(x, 2, z), new Vector3(0, -1, 0));
  return ray.intersectObject(model)[0];
}

test('the rim uses separate tinted meshes with no texture files', () => {
  expect(files).toEqual([
    'compass.obj',
    'plain-bevel.obj',
    'plain-body.obj',
    'plain-brass.obj',
    'station-bevel.obj',
    'station-body.obj',
    'station-brass.obj',
    'station-seat.obj',
    'support.obj',
  ]);
  expect(count).toBe(files.length);
  expect(plain.children).toHaveLength(3);
  expect(station.children).toHaveLength(4);
  for (const model of [plain, station, compass, support]) {
    model.traverse((part) => {
      if (part instanceof Mesh) {
        expect(part.geometry.getAttribute('position').array.every(Number.isFinite)).toBe(true);
      }
    });
  }
});

function expectUpward(point: ReturnType<typeof hit>) {
  expect(point?.face?.normal.y).toBeGreaterThan(0);
}

test('both rim pieces cover the edge of the board within a single twenty-degree sector', () => {
  for (const mesh of [plain, station]) {
    const size = new Box3().setFromObject(mesh).getSize(new Vector3());
    expect(size.y).toBeGreaterThan(0.17);
    expect(size.y).toBeLessThan(0.25);
    for (const sign of [-1, 1]) {
      const at = (degrees: number, radius: number) => {
        const angle = (sign * degrees * Math.PI) / 180;
        return hit(mesh, radius * Math.sin(angle), radius * Math.cos(angle));
      };
      expectUpward(at(9, 15.5));
      expect(at(9, 14.8)).toBeUndefined();
      expect(at(9, 15)?.point.y).toBeGreaterThan(0.17);
      expect(at(9, 16.9)).toBeUndefined();
      expect(at(10.2, 15.5)).toBeUndefined();
    }
  }
  expectUpward(hit(plain, 0, 15.5));
  expect(hit(plain, 0, 16.5)?.point.y).toBeCloseTo(rimHeight / 100);
});

test('the rail supports a flat crest and storm marker without adding collision to the map', () => {
  expect(hit(support, 0, 15)).toBeUndefined();
  expect(hit(support, 0, 16.9)).toBeUndefined();
  expect(hit(support, 0, 16.5)?.point.y).toBeCloseTo(rimHeight / 100);
  const angle = Math.PI / 30;
  expect(hit(support, 15.55 * Math.sin(angle), 15.55 * Math.cos(angle))?.point.y).toBeCloseTo(rimHeight / 100);
});

function expectRaisedBrass(point: ReturnType<typeof hit>) {
  expect(point!.object.parent!.name).toMatch(/-brass$/);
  expect(point!.point.y).toBeGreaterThan(rimHeight / 100);
}

test('the raised brass arrow points from storm sector zero toward sector seventeen after TTS import', () => {
  for (const section of [plain, station]) {
    const model = section.clone();
    model.scale.x = -1;
    model.rotation.y = (100 * Math.PI) / 180;
    model.updateMatrixWorld();
    /* At the east edge of the board the storm advances toward +Z. */
    const angle = (3 * Math.PI) / 180;
    const at = (out: number, advance: number) => {
      const r = 15.66 + out;
      return hit(
        model,
        r * Math.cos(angle) + advance * Math.sin(angle),
        -r * Math.sin(angle) + advance * Math.cos(angle)
      );
    };
    for (const side of [-1, 1]) {
      /* The SVG has a split tip and broad swept wings. */
      expectRaisedBrass(at(side * 0.06, 0.22));
      expectRaisedBrass(at(side * 0.16, -0.22));
      expect(at(side * 0.16, 0.22)!.point.y).toBeCloseTo(rimHeight / 100);
      expect(at(side * 0.46, -0.22)!.object.parent!.name).toMatch(/-body$/);
      expect(at(0, side * 0.5)!.object.parent!.name).toMatch(/-body$/);
    }
    expect(at(0, 0.22)!.point.y).toBeCloseTo(rimHeight / 100);
  }
});

test('a station has a recessed bed and a raised edge around the crest', () => {
  const bed = hit(station, 0, 16.5);
  expect(bed?.face?.normal.y).toBeGreaterThan(0);
  for (const sign of [-1, 1]) {
    const lip = Array.from({ length: 25 }, (_, i) => hit(station, sign * (1.2 + i * 0.01), 16.5));
    expect(lip.some((p) => p && p.point.y > bed!.point.y && p.face!.normal.y > 0)).toBe(true);
  }
  expect(hit(station, 0, 18)).toBeUndefined();
});

test.each([0.9, 1.17, 1.25, 1.29])(
  'only the recessed bed faces the camera at radius %f, including along the rail cut',
  (r) => {
    /**
     * Crossing the bed with a long rail triangle used to leave flickering fragments along its inner edge.
     * Check every direction on both sides.
     */
    const heights = new Set<number>();
    for (let i = 0; i < 360; i++) {
      const a = ((i + 0.37) * Math.PI) / 180;
      const ray = new Raycaster(
        new Vector3(r * Math.cos(a), 2, stationDistance / 100 + r * Math.sin(a)),
        new Vector3(0, -1, 0)
      );
      const hits = ray.intersectObject(station);
      if (hits.length !== 1) {
        throw new Error(`Overlapping or missing faces at ${i}°, radius ${r}`);
      }
      heights.add(Math.round(hits[0].point.y * 100));
    }
    expect([...heights]).toEqual([rimHeight - 3]);
  }
);

test('the Dreamrules compass fits the station at its original table scale', () => {
  const size = new Box3().setFromObject(compass).getSize(new Vector3());
  expect(Math.max(size.x, size.z)).toBeCloseTo(4 * 0.46, 1);
  expect(Math.min(size.x, size.z)).toBeGreaterThan(1.7);
});
