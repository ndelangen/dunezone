import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createTerrain } from './terrain';
import type { Face, Mark, Pieces } from './terrain';
import { fittedSize } from './terrainDecals';
import type { Decal } from './terrainDecals';
import { battleRim } from './terrainOutline';

afterEach(() => {
  vi.unstubAllGlobals();
});

function square(r: number): Mark[] {
  return [
    [-r, -r],
    [r, -r],
    [r, r],
    [-r, r],
    [-r, -r],
  ];
}

function face(): Face {
  return { boundaries: [square(1)], width: 0.07, decals: [] };
}

const tint = { r: 0.7, g: 0.5, b: 0.2, a: 1 };

function terrain(centres: Mark[] = []) {
  const pieces: Pieces = {
    board: { center: { sand: 0.6 }, sector: 0.66 },
    model: (path) => path,
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
    landscape: () =>
      centres.map(([x, z], i) => ({
        Name: 'Custom_Model',
        GMNotes: 'dz:terrain:' + (i + 1),
        ColorDiffuse: i === 0 ? tint : undefined,
        Transform: { posX: x, posY: 0.6, posZ: z, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
        CustomMesh: { ColliderURL: '', Convex: false, TypeIndex: 4 },
      })),
  };
  return createTerrain({ pieces, footprints: {} });
}

test('the sweep starts at the pole and saves each destination against its original face', () => {
  vi.stubGlobal('Time', { time: 0 });
  const centres: Mark[] = [
    [-3, 0],
    [0, -3],
    [3, 0],
    [0, 3],
    [0, 0],
  ];
  const board = {
    name: 'Basin',
    details: centres.map(face),
    territories: centres.map(([x, z]) => ({
      x,
      z,
      name: 'Basin',
      model: 'boards/abc/basin.obj',
      type: x === 0 && z === 0 ? ('polar' as const) : ('sand' as const),
    })),
    sectors: [],
  };
  const table = terrain(centres);
  const parts = table.plan(board);
  expect(parts.map((part) => part.GMNotes)).toEqual([5, 4, 3, 2, 1].map((id) => 'dz:terrain:' + id));
  expect(parts.every((part) => part.Transform.posY === 0.25)).toBe(true);
  expect(board.details.map((detail) => detail.landing?.fraction)).toEqual([1, 0.75, 0.5, 0.25, 0]);
  expect(board.details[0].landing).toEqual({ x: -3, y: 0.6, z: 0, tint, fraction: 1 });
  expect(table.reveal(board)).toBe(6);
});

test('older covered saves recover both parking depths and the custom skin colour', () => {
  vi.stubGlobal('Time', { time: 10 });
  const tile = (index: number, x: number, y: number) => ({
    getGMNotes: () => 'dz:terrain:' + index,
    getPosition: () => ({ x, y, z: 0 }),
    getData: () => ({ ColorDiffuse: tint }),
  });
  vi.stubGlobal('getObjects', () => [tile(2, 2, -4.5), tile(1, 0, -0.5)]);
  const details = [face(), face()];
  expect(terrain().reveal({ details })).toBe(6);
  expect(details.map((item) => item.landing)).toEqual([
    { x: 0, y: 0.5, z: 0, tint, fraction: 0 },
    { x: 2, y: 0.5, z: 0, tint, fraction: 1 },
  ]);
});

test('the preview disc uses convex colliders and reverses the printed sector axis', () => {
  const disc = terrain([[0, 0]]).sample({
    name: 'Basin',
    details: [face()],
    territories: [{ type: 'sand', x: 0, z: 0, name: 'Basin', model: 'boards/abc/basin.obj' }],
    sectors: [
      [
        [0, 0],
        [1, 1],
      ],
    ],
  });
  expect(disc.Nickname).toBe('Basin   /   Classic');
  expect(disc.ChildObjects[0].GMNotes).toBeUndefined();
  expect(disc.ChildObjects[0].CustomMesh).toEqual({
    ColliderURL: '/obj/cases/collider.obj',
    Convex: true,
    TypeIndex: 0,
  });
  expect(disc.AttachedVectorLines[1].points3).toEqual([
    { x: -0.4325, y: 0.129, z: 0.4325 },
    { x: 0.4325, y: 0.129, z: -0.4325 },
  ]);
});

test('the inset limits the rotated footprint, even where an ink dash has a gap', () => {
  const detail = face();
  detail.band = {
    tracks: [
      [
        [-1, 0.3],
        [1, 0.3],
      ],
    ],
    color: '#123',
  };
  const decal: Decal = { model: 'tower', center: [0, 0], rotation: 0, size: 1, outline: true };
  const hull: Mark[] = [
    [-25_000, -50_000],
    [25_000, -50_000],
    [25_000, 50_000],
    [-25_000, 50_000],
  ];
  expect(fittedSize(detail, decal, { tower: hull })).toBeCloseTo(0.45);
  expect(fittedSize(detail, { ...decal, rotation: 90 }, { tower: hull })).toBeCloseTo(0.9);
  expect(fittedSize(detail, decal, {})).toBe(1);
  expect(fittedSize(detail, { ...decal, center: [0, 0.3] }, { tower: hull })).toBe(0);
  expect(fittedSize(detail, { ...decal, outline: false, center: [0, 0.3] }, { tower: hull })).toBe(1);
});

test('battle rims stay outside the face and inside its hole regardless of winding', () => {
  for (const hole of [square(1), square(1).reverse()]) {
    const [outer, inner] = battleRim({ x: 0, z: 0 }, [square(4), hole]);
    expect(outer.every(([x, z]) => Math.abs(x) > 4 && Math.abs(z) > 4)).toBe(true);
    expect(inner.every(([x, z]) => Math.abs(x) < 1 && Math.abs(z) < 1)).toBe(true);
    expect(inner[0]).toEqual(inner.at(-1));
  }
});

test('a coastal battle outline stops at the map edge in the territory’s local coordinates', () => {
  const [trace] = battleRim({ x: 3, z: -2 }, [
    [
      [10, 1.8],
      [11.93, 1.8],
      [11.93, 2.2],
      [10, 2.2],
      [10, 1.8],
    ],
  ]);
  expect(trace).toHaveLength(4);
  expect(trace[0][0]).toBeCloseTo(11.93);
  expect(trace[3][0]).toBeCloseTo(11.93);
  expect(trace[0][1]).toBeGreaterThan(2.2);
  expect(trace[3][1]).toBeLessThan(1.8);
});

test('the board edge closes a coastal rim, but a chord across the board still gets a stroke', () => {
  const [north, south] = battleRim({ x: 0, z: 0 }, [
    [
      [-14.93, -0.2],
      [14.93, -0.2],
      [14.93, 0.2],
      [-14.93, 0.2],
    ],
  ]);
  expect(north).toHaveLength(2);
  expect(south).toHaveLength(2);
  expect(north.map(([x]) => x)).toEqual([14.93, -14.93]);
  expect(south.map(([x]) => x)).toEqual([-14.93, 14.93]);
  expect(north[0][1]).toBeGreaterThan(0.2);
  expect(south[0][1]).toBeLessThan(-0.2);
});
