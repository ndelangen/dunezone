import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createPlan, wheelTag } from './plan';
import { createPlanPieces } from './planPieces';
import type { PlanPiecesPlay } from './planPieces';
import { transform } from './prints';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('both wheel tags accept alphanumeric modes and reject trailing fields', () => {
  expect(wheelTag('dz:wheel:White:gf92')).toEqual({ owner: 'White', mode: 'gf92' });
  expect(wheelTag('dz:reveal:Mint:old2', 'dz:reveal:')).toEqual({ owner: 'Mint', mode: 'old2' });
  for (const tag of [
    'dz:wheel:Red1:basic',
    'dz:wheel:Red:',
    'dz:wheel:Red:a_b',
    'dz:wheel:Red:kiss:1',
    'dz:reveal:Red:kiss',
  ]) {
    expect(wheelTag(tag)).toBeUndefined();
  }
});

function setup() {
  const seats: PlayerSeatColor[] = ['Red', 'White'];
  const plan = createPlan({
    seats: () => seats,
    table: { covers: () => true },
    seating: { occupant: () => true },
    pieces: { tileFront: (data) => data.CustomImage?.ImageURL, rounded: (url) => url },
    forces: { identify: () => $multi(undefined, undefined) },
  });
  const inventory = createPlanPieces({
    plan,
    pieces: { battlePriority: () => 3 },
    table: { notify: vi.fn(), shieldPiece: vi.fn() },
    fan: { suspend: vi.fn(), solid: vi.fn() },
    leaders: { drop: vi.fn() },
  });
  return { plan, seats, inventory };
}

test('leader prints retain their order under the seat colors in effect when dealt', () => {
  const { plan, seats } = setup();
  const tile = (seat: string, front: string): GObjectData => ({
    Name: 'Custom_Tile',
    GMNotes: 'dz:leader:' + seat,
    Transform: transform(1),
    CustomImage: { ImageURL: front },
  });
  seats.reverse();
  const { leaders } = plan.prepare([tile('01', 'B'), tile('2', 'C'), tile('1x', 'D'), tile('1', 'A')]);
  expect(leaders).toEqual({ White: ['B', 'A'], Red: ['C'] });
});

test('the inventory returns one-based slots and removes a destroyed card from a sealed plan', () => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const { inventory } = setup();
  const play: PlanPiecesPlay = {
    count: 2,
    wheels: { Red: { pledge: {} } },
    plans: {
      Red: [
        { kind: 'spice', guid: 'a', zone: 'fog' },
        { kind: 'card', guid: 'b', zone: 'fog' },
      ],
    },
  };
  const card = { getGUID: () => 'b' } as GObject;
  expect(inventory.owner(play, card)).toEqual(['Red', 2]);
  expect(inventory.pick(play, card, 'Red')).toEqual([true]);
  expect(inventory.pick(play, card, undefined, true)).toEqual([false, 'Red']);
  expect(inventory.owner(play, card)).toEqual([]);
  expect(inventory.list(play, 'Red').map((item) => item.guid)).toEqual(['a']);
  expect(inventory.signature(play, 'White')).toBe('');
});

test('a sealed piece missing from native zones still needs exactly one shield over its saved position', () => {
  const { inventory } = setup();
  const play: PlanPiecesPlay = {
    count: 2,
    plans: { Red: [{ kind: 'card', guid: 'card', zone: 'fog', pos: [0, 1, 0] }] },
  };
  const point = { x: 0, y: 1, z: 0 };
  const card = {
    getGUID: () => 'card',
    getPosition: () => point,
    isDestroyed: () => false,
    getLock: () => true,
    interactable: false,
    getZones: (): GObject[] => [],
  } as GObject;
  const shield = {
    getGUID: () => 'fog',
    getData: () => ({ FogColor: 'Red' }),
    getGMNotes: () => 'dz:private',
    getPosition: () => point,
    getScale: () => ({ y: 2 }),
  } as GObject;
  const zones = [shield];
  vi.stubGlobal('getObjects', () => zones);
  vi.stubGlobal('getObjectFromGUID', (id: string) => (id === 'card' ? card : shield));
  const resolved: GObject[] = [];
  expect(inventory.signature(play, 'Red', true, resolved)).toBe('card');
  expect(resolved).toEqual([card]);
  zones.push({ ...shield, getGUID: () => 'overlap' });
  expect(inventory.signature(play, 'Red', true)).toBeUndefined();
  zones.pop();
  point.x = 0.121;
  expect(inventory.signature(play, 'Red', true)).toBeUndefined();
});
