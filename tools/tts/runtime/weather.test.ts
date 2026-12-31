import { expect, test, vi } from 'vite-plus/test';

import { fits, target } from './weatherSpot';
import type { WeatherMap } from './weatherSpot';

function square(half: number): [number, number][] {
  return [
    [-half, -half],
    [half, -half],
    [half, half],
    [-half, half],
    [-half, -half],
  ];
}

test('the whole footprint clears both the tile edge and a hole, even with repeated vertices', () => {
  const rings = [square(3), square(1)];
  expect(fits(rings, 0, 0)).toBe(false);
  expect(fits(rings, 1.25, 0, 0.5)).toBe(false);
  expect(fits(rings, 1.5, 0, 0.5)).toBe(true);
  expect(fits(rings, 2.5, 0, 0.5)).toBe(true);
  expect(fits(rings, 2.51, 0, 0.5)).toBe(false);
});

function at(x: number, z = 0) {
  return { getPosition: () => ({ x, z }) } as unknown as GObject;
}

function map() {
  const hill = at(0);
  const valley = at(7.5);
  const play: WeatherMap = {
    labels: [
      { key: 'hill', name: '[Hill]\n', x: 0.5, y: 0.5 },
      { key: 'valley', name: 'Valley', x: 0.75, y: 0.5 },
    ],
    details: [{ boundaries: [square(3)] }, { boundaries: [square(3)] }],
  };
  const board = { tiles: { 1: hill, 2: valley }, occupied: [], spice: [] };
  return { play, board, hill, valley };
}

test('a native mark takes priority across named territories while a drop selects a specific territory', () => {
  const { play, board, hill, valley } = map();
  const guide = vi.fn();
  const keys = ['valley', 'hill'];
  const result = target(play, board, keys, [[244, 244]], undefined, guide);
  expect(result).toMatchObject({ name: 'Hill', x: 0, z: 0 });
  expect(guide.mock.calls).toEqual([
    [hill, true],
    [valley, false],
  ]);
  expect(target(play, board, keys, [[244, 244]], { x: 7.5, z: 0 })?.tile).toBe(valley);
  expect(target(play, board, keys, [[244, 244]], { x: 4, z: 0 })).toBeUndefined();
});

test('spice joins a loose pile, but a printed token must find clear space beside it', () => {
  const { play, board } = map();
  const pile = at(0);
  const busy = { ...board, spice: [pile], occupied: [{ x: 0, z: 0, radius: 0.7 }] };
  expect(target(play, busy, ['hill'], [[244, 244]])?.pile).toBe(pile);
  const token = target(play, busy, [false], [[244, 244]], undefined, undefined, 0.4);
  expect(token?.pile).toBeUndefined();
  expect(token?.x).toBeCloseTo(Math.sin(Math.PI / 8) * 1.92);
  expect(token?.z).toBeCloseTo(Math.cos(Math.PI / 8) * 1.92);
  expect(target(play, busy, [false], undefined, undefined, undefined, 0.4)).toBeUndefined();
});
