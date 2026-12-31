import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { transform } from './tableGeometry';
import { positions } from './tankLayout';
import { identity, inside, matching, middle, roster, selectTroop, valid } from './tankPieces';
import type { Group, Row } from './tankPieces';
import { createVats } from './vats';

beforeEach(() => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const vats = createVats({
  pad: { inner: 18, outer: 21.3, halfAngle: 0.61, revivalHeight: 0.016 },
  model: (path) => path,
  url: (path) => path,
  inlay: { model: () => undefined },
  version: 'test',
  onlyFor: vi.fn(),
});

function piece(notes: string, type = 'Tile', members: string[] = [], count = members.length) {
  return {
    type,
    getGMNotes: () => notes,
    getObjects: () => members.map((gm_notes) => ({ gm_notes })),
    getQuantity: () => count,
    getData: () => ({ ContainedObjects: members.map((GMNotes) => ({ GMNotes })) }),
  } as unknown as GObject;
}

test('duplicate troop names and skipped prints keep their seat and original troop number', () => {
  const definition = { data: { troops: [{ name: 'Guard' }, { name: 'Guard' }], rules: { revivalText: '2' } } };
  const rows = roster(
    [12, 1].map((seat) => ({ seat, definition, variant: { name: 'Faction' } })),
    [
      { Name: 'Custom_Tile', GMNotes: 'dz:troop:1:1', Transform: transform(3, 5, 7, 180, 0.4, 1, 0.4) },
      { Name: 'Custom_Tile_Stack', GMNotes: 'dz:troop:12:2', Transform: transform(-3, 8, 4, 90, 0.5, 1, 0.5) },
    ]
  );
  expect(rows[0]).toMatchObject({
    seat: 12,
    centered: true,
    revival: '2',
    troops: [
      { name: 'Guard', home: undefined, width: undefined },
      { name: 'Guard', home: [-3, 1, 4], width: 1 },
    ],
  });
  expect(rows[1].troops?.[0]).toEqual({ name: 'Guard', home: [3, 1, 7], width: 0.8 });
});

test('older troop tags keep the empty kind while current tags require decimal digits', () => {
  expect(identity(piece('dz:troop:12'))).toEqual([12, '']);
  expect(identity(piece('dz:troop:12:'))).toEqual([12, '']);
  expect(identity(piece('dz:troop:12:01'))).toEqual([12, '01']);
  expect(identity(piece('dz:leader:3'))).toEqual([3, 'leader']);
  for (const tag of ['dz:leader:3:1', 'dz:troop:-1:2', 'dz:troop:12:2x', 'dz:troop:1:2:', 'dz:troop:2:1.0']) {
    expect(identity(piece(tag))).toEqual([]);
  }
  expect(valid(piece('dz:troop:12'), { seat: 12 }, '')).toBe(true);
  expect(valid(piece('dz:troop:12'), { seat: 12, troops: [{ name: 'Guard' }] }, '')).toBe(false);
});

test('a stack must account for every member before it can move', () => {
  const tag = 'dz:troop:2:1';
  const stack = piece('', 'Stack', [tag, tag]);
  expect(identity(stack)).toEqual([2, '1']);
  expect(matching(stack, 2, '1')).toBe(true);
  expect(matching(piece('', 'Stack', [tag, tag], 3), 2, '1')).toBe(false);
  expect(identity(piece('', 'Stack', [tag, 'dz:troop:2:2']))).toEqual([]);
  expect(matching(piece(tag, 'Custom_Tile_Stack', [tag, 'dz:troop:2:2']), 2, '1')).toBe(false);
  expect(identity(piece(tag, 'Bag', [tag, tag]))).toEqual([]);
});

test('a pickup preserves the saved selection until a player cycles past it', () => {
  const row: Row = { seat: 3, selected: '4' };
  const troops = { '': [piece('dz:troop:3')], '2': [piece('dz:troop:3:2')], '10': [piece('dz:troop:3:10')] };
  const group: Group = { row, angle: 0, leaders: [], kinds: ['', '2', '10'], troops };
  expect(selectTroop(row, group, 0)).toBeUndefined();
  expect(row.selected).toBe('4');
  expect(selectTroop(row, group, 1)).toBe(troops['10']);
  expect(selectTroop(row, group, 1)).toBe(troops['']);
  expect(selectTroop(row, group, -1)).toBe(troops['10']);
  expect(selectTroop(row, group, -1)).toBe(troops['2']);
});

test('a piece already flying home stays out of the next sort', () => {
  const current = { getPosition: () => ({ x: 0, z: -19 }) };
  const moving = { ...current, getPositionSmooth: () => ({ x: 0, z: -24 }) };
  expect(inside(vats, current as unknown as GObject)).toBe(true);
  expect(inside(vats, moving as unknown as GObject)).toBe(false);
});

test('the outermost crowded bay follows the arc while a clear bay keeps a straight row', () => {
  const straight = positions(vats, middle(vats, 0, 2), 2, 1, 1, 3);
  expect(straight.portraits[0].z).toBe(straight.portraits[2].z);
  const crowded = positions(vats, middle(vats, 0, 16), 16, 1, 5, 8);
  const [first, , third] = crowded.portraits;
  expect(first.z).not.toBe(third.z);
  expect(Math.hypot(first.x, first.z)).toBeCloseTo(Math.hypot(third.x, third.z), 12);
});
