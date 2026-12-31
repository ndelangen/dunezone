import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { OrderPlay } from './order';
import { createOrder } from './order';
import { prepare, revivalRows, territories } from './orderRows';
import { createTurnOrder } from './turnOrder';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('sudden death uses the faction family, including older saves with only the faction name', () => {
  const variant = { slug: 'tabr', name: 'Sietch Tabr', variantName: 'Fremen', token: 'original', color: 'original' };
  const definition = {
    token: 'custom',
    data: {
      themeColor: 'custom',
      troops: [{ vector: '/obj/troop/elite-1_a.obj' }],
      rules: { startText: '[Place]\n<one>' },
    },
  };
  const kits = [
    { seat: 3, variant, definition },
    { seat: 1, variant: { ...variant, slug: 'hunters', name: 'Fremen Hunters' }, definition },
  ];
  const rows = prepare(kits, { tabr: { family: { rows: [{ name: '  THE FREMEN  ' }] } } });
  expect(rows[0]).toMatchObject({
    seat: 3,
    token: 'custom',
    color: 'custom',
    startText: 'Place\none',
    fremen: true,
    fremenTroop: '/obj/troop/elite-1_a.obj',
  });
  expect(rows[1].fremen).toBeUndefined();
  expect(rows[1].fremenTroop).toBeUndefined();
  const old = { seat: 7, name: 'Fremen' };
  const order = [...rows, old];
  expect(revivalRows({ order, suddenDeath: true })).toEqual([rows[0], old]);
  expect(revivalRows({ order })).toBe(order);
});

test('the first Fremen troop supplies artwork only when it names a local troop model', () => {
  for (const vector of ['/obj/troop/.obj', '/obj/troop/sub/a.obj', '/obj/troop/tile.obj?2', 17]) {
    const [row] = prepare([
      {
        seat: 2,
        variant: { name: 'Fremen' },
        definition: { data: { troops: [{ vector }, { vector: '/obj/troop/second.obj' }], rules: {} } },
      },
    ]);
    expect(row.fremen).toBe(true);
    expect(row.fremenTroop).toBeUndefined();
  }
});

test('longer territory names claim each full match and leave separate mentions intact', () => {
  const labels = ['Basin', 'Imperial Basin', 'Tueks Sietch', 'Wind Pass', 'Wind Pass North', 'Café', 'Caf'].map(
    (name) => ({ name })
  );
  expect(territories('Imperial Basin, IMPERIAL-BASIN, Tuek’s Sietch and Café.', labels)).toEqual({
    'dz:terrain:2': true,
    'dz:terrain:3': true,
    'dz:terrain:6': true,
  });
  expect(territories("Wind Pass North, Basin, Wind Pass and Tuek's Sietch.", labels)).toEqual({
    'dz:terrain:1': true,
    'dz:terrain:3': true,
    'dz:terrain:4': true,
    'dz:terrain:5': true,
  });
  expect(territories('In Basin, Imperial   Basin, Wind-Pass North, Wind Pass and Tueks Sietch.', labels)).toEqual({
    'dz:terrain:1': true,
    'dz:terrain:2': true,
    'dz:terrain:3': true,
    'dz:terrain:4': true,
    'dz:terrain:5': true,
  });
  expect(territories('Subbasin, Wind Passing', labels)).toEqual({});
});

function tracked() {
  const show = vi.fn();
  const tick = vi.fn<() => number | undefined>();
  const frames = vi.fn();
  vi.stubGlobal('Wait', { frames });
  vi.stubGlobal('getObjects', () => []);
  const order = createOrder({
    seats: () => ['White', 'Red', 'Orange'],
    table: { phaseHeadingZ: 20.36, participating: (color) => color !== 'Grey', privateZone: () => undefined },
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
    tile: () => {
      throw new Error('Movement and Battle use the existing faction crests.');
    },
    guide: vi.fn(),
    atHome: () => false,
    revealing: () => false,
    ring: { tracking: (turns) => turns?.battle || turns?.movement, home: vi.fn(), faceDown: () => false },
    clock: { show, tick },
    turnOrder: createTurnOrder({ sectors: () => [], initial: (seat) => seat }),
  });
  const play: OrderPlay = {
    order: [
      { name: 'Emperor', seat: 3 },
      { name: 'Guild', seat: 1 },
    ],
    count: 3,
    storm: 1,
    ring: [0, 7, 1],
    phases: [{ id: 'shipment-and-movement' }, { id: 'battle' }, { id: 'storm' }],
    phaseStep: 0,
  };
  order.phase(play);
  return { order, show, tick, play };
}

test('a timeout marks the roster entry, then reopening resets the clock for that seat alone', () => {
  const { order, show, tick, play } = tracked();
  const turns = play.turns!;
  expect(turns.sequence).toEqual([2, 1]);
  turns.elapsed = { '1': 179, '3': 33 };
  tick.mockReturnValueOnce(2);
  order.tick(play, 1);
  expect(turns.done).toEqual([2]);
  expect(show).toHaveBeenLastCalledWith(play, 1, undefined);
  play.ring = [1, 7, 0];
  order.reorder(play, true);
  expect(turns.sequence).toEqual([1, 2]);
  expect(turns.done).toEqual([2]);
  expect(show).toHaveBeenLastCalledWith(play, 1, true);
  const token = { getGMNotes: () => 'dz:faction:1' } as GObject;
  expect(order.rotate(token, 0, 180, 'Grey', 0, 0, play)).toBeUndefined();
  expect(order.rotate(token, 0, 180, 'Red', 0, 0, play)).toBe(true);
  expect(turns.done).toEqual([]);
  expect(turns.elapsed).toEqual({ '1': 0, '3': 33 });
});

test('reloading preserves turn state and the next battle keeps only the original faces', () => {
  const { order, play } = tracked();
  const turns = play.turns!;
  turns.done = [2];
  turns.faces = { '3': true, '1': false };
  turns.elapsed = { '3': 107 };
  order.phase(play);
  expect(play.turns).toBe(turns);
  play.phaseStep = 1;
  order.phase(play);
  expect(play.turns?.battle).toBe(true);
  expect(play.turns?.done).toEqual([]);
  expect(play.turns?.faces).toBe(turns.faces);
  expect(play.turns?.elapsed).toBeUndefined();
  expect(order.ready(play)).toBe(true);
  play.phaseStep = 2;
  order.phase(play);
  expect(play.turns).toBeUndefined();
});
