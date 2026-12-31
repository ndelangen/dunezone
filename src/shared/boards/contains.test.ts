import { expect, test } from 'vite-plus/test';

import { contains } from './contains';

const ring = [
  [-3, -3],
  [3, -3],
  [3, 3],
  [-3, 3],
] as const;
const hole = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
] as const;

test('a token may touch a territory edge or the rim of a hole without crossing it', () => {
  const rings = [ring, hole];
  expect(contains(rings, [0, 0])).toBe(false);
  expect(contains(rings, [1.25, 0])).toBe(true);
  expect(contains(rings, [1.25, 0], 0.5)).toBe(false);
  expect(contains(rings, [1.5, 0], 0.5)).toBe(true);
  expect(contains(rings, [2.5, 0], 0.5)).toBe(true);
  expect(contains(rings, [2.51, 0], 0.5)).toBe(false);
});

test('the closing edge counts even when the last vertex differs from the first', () => {
  expect(contains([ring], [-3.1, 0])).toBe(false);
  expect(contains([ring], [-2.51, 0], 0.5)).toBe(false);
});

test('a point on a shared edge belongs to one territory', () => {
  const neighbor = [
    [3, -3],
    [6, -3],
    [6, 3],
    [3, 3],
  ] as const;
  for (const y of [-3, 0, 2]) {
    expect(contains([ring], [3, y])).toBe(false);
    expect(contains([neighbor], [3, y])).toBe(true);
  }
});

test('the nearest point can be a repeated corner of a hole', () => {
  expect(contains([ring, hole], [-1.25, -1.25], 0.4)).toBe(false);
  expect(contains([ring, hole], [-1.25, -1.25], 0.3)).toBe(true);
});
