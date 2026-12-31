import { expect, test, vi } from 'vite-plus/test';

import { createPlanets } from './planets';
import type { Planets } from './planets';
const depth = 7.8;
const planets: Planets = createPlanets({
  depth,
  art: { rings: { aspect: 2, path: 'rings.png' } },
  fallback: { aspect: 1, path: 'default.png' },
  pieces: { model: (path) => path, tint: () => ({ r: 1, g: 1, b: 1, a: 1 }) },
  url: (path) => path,
});
type Printed = Parameters<typeof planets.place>[1];
type Place = Parameters<typeof planets.place>[3];

test('a missing assignment uses the first world and repeated names refer to the first match', () => {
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

test('the short final row stays centered on the planet', () => {
  const printed: Printed = Array.from({ length: 5 }, (_, i) => ({ index: i + 1 }));
  planets.place({ planets: [{ name: 'One' }], troops: printed.map(() => ({})) }, printed, 1, vi.fn());
  expect(printed[1].x).toBe(0);
  expect(printed[3].x).toBeCloseTo(-(printed[4].x ?? 0));
  expect(printed[3].z).toBeLessThan(depth);
  expect(printed[0].z).toBeGreaterThan(depth);
  expect(printed[0].plate).toBeUndefined();
});

test('without planets each stack gets a well sized for the number of printed stacks', () => {
  const printed: Printed = Array.from({ length: 8 }, (_, i) => ({ index: i + 1 }));
  const place = vi.fn<Place>();
  planets.place({ troops: [] }, printed, 1, place);
  expect(place).not.toHaveBeenCalled();
  expect(printed[0].plate).toBeCloseTo(0.65 * 0.93);
  expect(printed[0].width).toBeCloseTo(0.65 * 0.75);
  expect(printed[0].x).toBeCloseTo(-0.65 * 3.5);
  expect(printed[7].x).toBeCloseTo(0.65 * 3.5);
});
