import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { choose, clear } from './battlePlace';

function piece(tag: string, x: number, z: number, { width = 1, depth = 1, y = 0.71 } = {}) {
  const center = { x, y, z };
  return {
    type: tag ? 'Stack' : 'Card',
    getGMNotes: () => tag,
    getLock: () => true,
    getPosition: () => center,
    getBounds: () => ({ center, size: { x: width, z: depth } }),
  };
}

function table(...pieces: ReturnType<typeof piece>[]) {
  vi.stubGlobal('getObjects', () => pieces);
}

beforeEach(() => table());
afterEach(() => {
  vi.unstubAllGlobals();
});

function place(x: number, z: number, above?: boolean) {
  const point = { x, z };
  const play = { battle: { point, above } };
  const center = choose(play, point, above);
  if (!center) {
    throw new Error(`No space for the battle at ${x}, ${z}`);
  }
  expect(clear(play, center)).toBe(true);
  return { play, center };
}

test('an unobstructed panel lines up with the pin across the midline', () => {
  for (const [z, target] of [
    [-8, 0.024],
    [8, -0.024],
    [-2.5, 3.5],
    [1, -5.53],
    [0, 6],
  ]) {
    for (const x of [-2, 2]) {
      const { center } = place(x, z);
      expect(center).toMatchObject({ x, y: 0.93 });
      expect(center.z).toBeCloseTo(target, 7);
    }
  }
});

test("near Tuek's Sietch and its reflections, extra reach keeps the pointer close to vertical", () => {
  for (const x of [-10.6614, 10.6614]) {
    for (const [z, edge, maxAngle] of [
      [-5.5093, 3.576, 41],
      [5.5093, 2.688, 30],
    ]) {
      const { center } = place(x, z);
      expect(center.x * Math.sign(x)).toBeGreaterThan(7);
      expect(center.z * z).toBeLessThan(0);
      const run = Math.abs(center.z - z) - edge;
      const drift = Math.abs(center.x - x);
      expect((Math.atan2(drift, run) * 180) / Math.PI).toBeLessThan(maxAngle);
      expect(Math.hypot(drift, run)).toBeLessThan(6);
    }
  }
});

test('a centre pin reserves space for the revealed cards before either side claims', () => {
  const { center, play } = place(0, 0, false);
  expect(center.z + 5.45).toBeCloseTo(-1.08, 7);
  expect(clear(play, { x: 0, z: -6 })).toBe(false);
  expect(place(0, 0, true).center.z).toBe(6);
});

test('selecting a side keeps the pointer on that edge', () => {
  for (const { z, above } of [
    { z: 1, above: true },
    { z: -1, above: false },
    { z: -12, above: true },
    { z: 12, above: false },
  ]) {
    const { center, play } = place(1.5, z, above);
    expect(center.x).toBe(1.5);
    if (above) {
      expect(center.z - 3.576).toBeGreaterThanOrEqual(z + 1);
    } else {
      expect(center.z + 5.45).toBeLessThanOrEqual(z - 1);
    }
    play.battle.above = !above;
    expect(clear(play, center)).toBe(false);
  }
});

test('the panel aligns beyond a troop and rechecks the board when spice arrives', () => {
  const troop = piece('dz:troop:1:1', 4.3, 1.5, { y: 3.1 });
  table(troop);
  const { center, play } = place(0, -7, true);
  expect(center.x).toBe(0);
  expect(center.z).toBeCloseTo(1.5 + 0.58 + 2.688, 7);
  table(troop, piece('dz:spice', center.x, center.z + 4));
  expect(clear(play, center)).toBe(false);
});

test('a diagonal pointer leaves room for the pin beyond the panel', () => {
  for (const x of [-14, 14]) {
    for (const side of [-1, 1]) {
      const edge = side === 1 ? 3.576 : 2.688;
      const { center, play } = place(x, 0, side === 1);
      expect(center.x * x).toBeGreaterThan(0);
      expect(center.z * side).toBeGreaterThan(6);
      expect(Math.hypot(center.x - x, center.z * side - edge)).toBeLessThan(Math.abs(x));
      expect(clear(play, { x: 0, z: side * (edge + 1.07) })).toBe(false);
    }
  }
});

test.each([true, false])('the panel, actions and cards have distinct widths when above is %s', (above) => {
  const { center, play } = place(0, 0, above);
  for (const [x, z] of [
    [5.99, -2.68],
    [-5.99, 2.68],
    [2.25, -3.57],
    [-5.44, 5.44],
  ]) {
    table(piece('dz:spice', x, center.z + z, { width: 0.2, depth: 0.2 }));
    expect(clear(play, center)).toBe(false);
    expect(place(0, 0, above).center).not.toEqual(center);
  }
  for (const [x, z] of [
    [2.5, -3.26],
    [-5.8, 4],
  ]) {
    table(piece('dz:spice', x, center.z + z, { width: 0.2, depth: 0.2 }));
    expect(clear(play, center)).toBe(true);
  }
});

test('a full side never moves the panel to the other side on its own', () => {
  for (const z of [12, -12]) {
    expect(choose({}, { x: 0, z }, z > 0)).toBeUndefined();
    place(0, z, z < 0);
  }
  table(piece('scenario', 0, 7.5, { width: 29, depth: 15 }));
  expect(choose({}, { x: 0, z: 0 }, true)).toBeUndefined();
  place(0, 0, false);
});

test('both wheels, cards and the claim strip stay inside the board around the entire rim', () => {
  for (let i = 0; i < 36; i++) {
    const z = 14.8 * Math.cos(i);
    const { center } = place(14.8 * Math.sin(i), z);
    expect(z * center.z).toBeLessThan(0);
    for (const side of [-1, 1]) {
      expect(Math.hypot(center.x + side * 3.312, center.z) + 2.04).toBeLessThanOrEqual(14.8);
      for (const [half, edge] of [
        [5.45, 5.45],
        [2.256, -3.576],
        [6, -2.688],
        [6, 2.688],
      ]) {
        expect(Math.hypot(center.x + side * half, center.z + edge)).toBeLessThanOrEqual(14.80001);
      }
    }
  }
});

test('the rim clips the desired reach where the panel would overhang', () => {
  const { center } = place(0, 3, true);
  expect(Math.hypot(5.45, center.z + 5.45)).toBeCloseTo(14.8, 7);
});

test('older saves keep safe positions without an explicit side', () => {
  const { play } = place(2.7, -13);
  for (const z of [-6.8, 6.2]) {
    const center = { x: 2.7, z };
    expect(clear(play, center)).toBe(true);
    expect(center).toEqual({ x: 2.7, z });
  }
});

test('only the projected pin takes space while the beacon lands', () => {
  const scenery = [
    'beacon',
    'beacon:scan',
    'battle:side:1',
    'map',
    'terrain:4',
    'table:3:6',
    'letters:1',
    'storm',
    'phase:rail',
    'tanks:rim',
  ];
  table(
    ...scenery.map((tag) => piece('dz:' + tag, 0, 0, { width: 30, depth: 30 })),
    piece('dz:parked:order:1', 0, 0, { width: 30, depth: 30, y: -5 })
  );
  expect(place(0, 9).center.z).toBe(-0.024);
  const { center, play } = place(0, 0.1);
  expect(center.z + 5.45).toBeLessThanOrEqual(-0.9);
  expect(clear(play, { x: 0, z: -6.2 })).toBe(false);
});

test('locked stacks, spice and untagged cards keep their positions', () => {
  for (const object of [
    piece('dz:troop:1:1', -3.312, 0.024, { y: 3.2 }),
    piece('dz:spice', 6.4, 0.024 - 2.688, { y: 0.72 }),
    piece('', -5.78, 0.024 + 5.45, { y: 0.69 }),
  ]) {
    const { center, play } = place(0, -9);
    const before = { ...object.getPosition() };
    table(object);
    expect(clear(play, center)).toBe(false);
    place(0, -9);
    expect(object.getPosition()).toEqual(before);
    expect(object.getLock()).toBe(true);
    table();
    expect(clear(play, center)).toBe(true);
  }
});

test('the bounds centre can block a panel even when the pivot is clear', () => {
  const { center, play } = place(0, -9);
  const stack = piece('dz:troop', 11, 0);
  table(stack);
  expect(clear(play, center)).toBe(true);
  vi.stubGlobal('getObjects', () => [
    {
      ...stack,
      getBounds: undefined,
      getBoundsNormalized: () => ({ center, size: { x: 1, z: 1 } }),
    },
  ]);
  expect(clear(play, center)).toBe(false);
});

test('a narrow gap between stacks accepts a centre between grid columns', () => {
  table(...[1, -1].map((side) => piece('dz:troop:2:1', 0.33 + side * 6.51, 0, { width: 0.8, depth: 30 })));
  const { center } = place(1.3, -9);
  expect(center.z).toBe(0.024);
  expect(center.x).toBeCloseTo(0.36, 7);
  expect(place(-1.3, -9).center.x).toBeCloseTo(0.3, 7);
});

test('a single row fits between the foot and revealed cards', () => {
  table(piece('scenario', 0, -4.8, { width: 30, depth: 10.4 }), piece('scenario', 0, 11.1, { width: 30, depth: 3 }));
  expect(place(0, -9).center.z).toBeCloseTo(4.056, 7);
});

test('a full board has no safe position', () => {
  const { play } = place(0, -2);
  expect(clear(play, { x: 0, z: 10 })).toBe(false);
  table(piece('scenario', 0, 0, { width: 26, depth: 26 }));
  expect(choose(play, play.battle.point)).toBeUndefined();
  expect(clear(play)).toBe(false);
});
