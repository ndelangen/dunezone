import { expect, test, vi } from 'vite-plus/test';

import { createPlanets } from './planets';
import type { Planets } from './planets';

const depth = 7.91;
const planets: Planets = createPlanets({
  depth,
  art: { rings: { aspect: 2, path: 'rings.png' }, round: { aspect: 1, path: 'round.png' } },
  fallback: { aspect: 1, path: 'default.png' },
  pieces: { model: (path) => path, tint: () => ({ r: 1, g: 1, b: 1, a: 1 }) },
  url: (path) => path,
});
type Printed = Parameters<typeof planets.place>[1];
type Place = Parameters<typeof planets.place>[3];

function stacks(count: number): Printed {
  return Array.from({ length: count }, (_, i) => ({ index: i + 1 }));
}

test('an unknown home uses the first world and repeated names refer to the first match', () => {
  const printed: Printed = [{ index: 2 }, { index: 4 }];
  const place = vi.fn<Place>();
  planets.place(
    {
      planets: [{ name: 'First' }, { name: 'Home', image: 'rings' }, { name: 'Home' }],
      troops: [{}, { planet: 'Home' }, {}, { planet: 'Unknown' }],
    },
    printed,
    3,
    place
  );
  const [first, home, last] = place.mock.calls;
  expect(printed[0]).toMatchObject({ x: home[1], z: depth, planet: 'Home' });
  expect(printed[1]).toMatchObject({ x: first[1], z: depth, planet: 'First' });
  expect(home[0].GMNotes).toBe('dz:planet:3:2');
  expect(home[0].Transform.scaleX).toBe(2 * first[0].Transform.scaleX);
  expect(last[1]).toBeCloseTo(-first[1]);
});

test('a world without artwork keeps its place beside a published one', () => {
  const printed = stacks(4);
  const place = vi.fn<Place>();
  const worlds = [{ name: 'Old' }, { name: 'Two', image: 'round' }];
  const troops = [{ planet: 'Two' }, { planet: 'Old' }, { planet: 'Unknown' }, {}];
  planets.place({ planets: worlds, troops }, printed, 1, place);
  const [[first, left], [second, right]] = place.mock.calls;
  expect(first.CustomMesh.DiffuseURL).toBe('default.png');
  expect(second.CustomMesh.DiffuseURL).toBe('round.png');
  expect(left).toBeLessThan(right);
  expect(left).toBeCloseTo(-right, 7);
  expect(printed[0]).toMatchObject({ x: right, planet: 'Two' });
  for (const stack of printed.slice(1)) {
    expect(stack.x).toBeLessThan(0);
    expect(stack.planet).toBe('Old');
    expect(stack.plate).toBeUndefined();
  }
});

test('worlds without troops fit side by side in front of the shield', () => {
  const place = vi.fn<Place>();
  const worlds = [
    { name: 'Kaitain', image: 'rings' },
    { name: '', image: 'https://example.org/world.png' },
  ];
  planets.place({ planets: worlds, troops: [] }, [], 1, place);
  const [[first, x, z], [second, otherX, otherZ]] = place.mock.calls;
  expect(second.CustomMesh.DiffuseURL).toBe('default.png');
  const left = first.Transform;
  const right = second.Transform;
  expect(left.scaleX / left.scaleZ).toBeCloseTo(2, 7);
  expect(left.scaleZ).toBeCloseTo(right.scaleZ, 7);
  expect(z).toBe(otherZ);
  expect(x - 50 * left.scaleX).toBeCloseTo(-(otherX + 50 * right.scaleX), 7);
  expect(x + 50 * left.scaleX).toBeLessThan(otherX - 50 * right.scaleX);
  expect(z - 50 * left.scaleZ).toBeGreaterThan(6.05);
  expect(z + 50 * left.scaleZ).toBeLessThan(9.6);
});

test.each([1, 2, 3, 4, 7, 64])('a round planet keeps stacks apart at a count of %i', (count) => {
  const printed = stacks(count);
  const place = vi.fn<Place>();
  const troops = printed.map(() => ({ planet: 'Home' }));
  planets.place({ planets: [{ name: 'Home' }], troops }, printed, 1, place);
  expect(place).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ Locked: true, DragSelectable: false, Hands: false }),
    0,
    depth
  );
  for (const [i, stack] of printed.entries()) {
    expect(Math.hypot(stack.x, stack.z - depth) + stack.width / 2).toBeLessThan(1.5);
    for (const other of printed.slice(0, i)) {
      expect(Math.hypot(stack.x - other.x, stack.z - other.z)).toBeGreaterThan((stack.width + other.width) / 2);
    }
  }
});

test('the short final row stays centered on the planet', () => {
  const printed = stacks(5);
  planets.place({ planets: [{ name: 'One' }], troops: printed.map(() => ({})) }, printed, 1, vi.fn());
  expect(printed[1].x).toBe(0);
  expect(printed[3].x).toBeCloseTo(-(printed[4].x ?? 0));
  expect(printed[3].z).toBeLessThan(depth);
  expect(printed[0].z).toBeGreaterThan(depth);
  expect(printed[0].plate).toBeUndefined();
});

test.each([1, 2, 3, 7])('reserve wells stay centered within the seat at a count of %i', (count) => {
  const printed = stacks(count);
  const place = vi.fn<Place>();
  planets.place({ planets: [], troops: printed.map(() => ({})) }, printed, 1, place);
  expect(place).not.toHaveBeenCalled();
  for (const [i, stack] of printed.entries()) {
    expect.assert(stack.plate !== undefined);
    expect(stack.x).toBeCloseTo(-printed[count - i - 1].x, 7);
    expect(stack.z).toBe(depth);
    expect(stack.width).toBeLessThan(stack.plate);
    expect(Math.abs(stack.x) + stack.plate / 2).toBeLessThan(2.6);
  }
});

test('without planets each stack gets a well sized for the number of printed stacks', () => {
  const printed = stacks(8);
  const place = vi.fn<Place>();
  planets.place({ troops: [] }, printed, 1, place);
  expect(place).not.toHaveBeenCalled();
  expect(printed[0].plate).toBeCloseTo(0.65 * 0.93);
  expect(printed[0].width).toBeCloseTo(0.65 * 0.75);
  expect(printed[0].x).toBeCloseTo(-0.65 * 3.5);
  expect(printed[7].x).toBeCloseTo(0.65 * 3.5);
});
