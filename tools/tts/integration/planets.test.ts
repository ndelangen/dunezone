/* Ported from test-planets.py: the planet artwork and native stacks in a faction kit. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data } from './fakeTable';
import { createTestSession, sessionOptions, staticUrl } from './session';
import type { TestSession } from './session';

type Kit = (...args: unknown[]) => [Data[], string[], Data[]];

let s: TestSession;
const art = sessionOptions().planetArt as Record<string, { path: string; aspect: number }>;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  s.start();
});

afterEach(() => {
  s.uninstall();
});

function station(planets: [string, string | undefined][], assignments: (string | undefined)[]) {
  const token = '/published/faction-tokens/t/token.jpg';
  const images = planets.map(([name, image]) => ({ name, image, description: 'Lore' }));
  const troops = assignments.map((planet, i) => ({ troopId: i + 1, name: `Unit ${i + 1}`, count: 3, planet }));
  const definition = {
    data: { planets: images, name: 'House', themeColor: '#FF6633', troops, rules: { spiceCount: 1 }, leaders: [] },
    troops: troops.map((troop) => ({ troopId: troop.troopId, front: token })),
    cardbacks: { alliance: token },
    alliance: token,
    token,
    tokenBack: token,
  };
  const kit = s.modules().Kit as unknown as Kit;
  const [pieces, issues, printed] = kit(definition, { name: 'House', variantName: 'Test' }, [], { front: token }, 1);
  expect(issues).toEqual([]);
  return [
    Object.fromEntries(pieces.map((piece) => [piece.object.GMNotes, piece])) as Record<string, Data>,
    printed,
  ] as const;
}

test('the published planet art and its fallbacks reach the kit', () => {
  const items = Object.values(art);
  expect(items.length).toBeGreaterThan(0);
  for (const item of items) {
    expect(item.path).toMatch(/^\/m\/[a-f0-9]{20}\.[a-f0-9]{10}\.png$/);
    expect(item.aspect).toBeGreaterThan(0);
  }
  const [data] = station(
    [
      ['Old', undefined],
      ['Two', '/image/planet/08.png'],
    ],
    ['Two', 'Old', 'Unknown', undefined]
  );
  const [first, second] = [data['dz:planet:1:1']!, data['dz:planet:1:2']!];
  expect(data['dz:troop:1:1']!.object.Description).toContain('Two');
  for (const index of [2, 3, 4]) {
    expect(data[`dz:troop:1:${index}`]!.object.Description).toContain('Old');
  }
  expect(Object.keys(data).some((tag) => tag.startsWith('dz:reserve:'))).toBe(false);
  const [solo] = station([['Old', 'https://example.org/world.png']], [undefined]);
  expect(solo['dz:planet:1:1']!.object.CustomMesh.DiffuseURL).toBe(first.object.CustomMesh.DiffuseURL);
  expect(second.object.CustomMesh.DiffuseURL).toBe(staticUrl(art['/image/planet/08.png']!.path));
  expect(solo).not.toHaveProperty('dz:reserve:1:1');
  const [wide] = station(
    [
      ['Kaitain', '/image/planet/06.png'],
      ['', '/image/planet/01.png'],
    ],
    []
  );
  const kaitain = wide['dz:planet:1:1']!;
  const shape = kaitain.object.Transform;
  expect(shape.scaleX).toBeGreaterThan(shape.scaleZ);
  expect(shape.scaleX / shape.scaleZ).toBeCloseTo(art['/image/planet/06.png']!.aspect, 7);
  expect(kaitain.z - 50 * shape.scaleZ).toBeGreaterThan(6.05);
  expect(kaitain.z + 50 * shape.scaleZ).toBeLessThan(9.6);
});

test.each([true, false])('native stacks and wells use the printed positions and diameters (worlds %s)', (hasWorlds) => {
  const worlds: [string, string][] = hasWorlds ? [['Home', '/image/planet/09.png']] : [];
  const [data, printed] = station(
    worlds,
    Array.from({ length: 7 }, () => (hasWorlds ? 'Home' : undefined))
  );
  expect('dz:planet:1:1' in data).toBe(hasWorlds);
  expect(data).not.toHaveProperty('dz:planet:1:2');
  expect(printed).toHaveLength(7);
  printed.forEach((group, index) => {
    const i = index + 1;
    const pile = data[`dz:troop:1:${i}`]!;
    expect([pile.object.Name, pile.object.Number]).toEqual(['Custom_Tile_Stack', 3]);
    expect([pile.x, pile.z]).toEqual([group.x, group.z]);
    expect(pile.object.Transform.scaleX).toBe(group.width / 2);
    if (!hasWorlds) {
      const plate = data[`dz:reserve:1:${i}`]!;
      expect([plate.x, plate.z]).toEqual([pile.x, pile.z]);
      expect(plate.object.Transform.scaleX).toBe(group.plate / 2);
      expect(plate.z).toBeGreaterThan(6.05);
    }
  });
});
