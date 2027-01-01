/* Ported from test-snaps.py: the rotation snaps and tag filters the table gives its pieces. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createLeaderTable, roster } from './leaders';
import type { LeaderTable } from './leaders';
import { createTestSession } from './session';

type Point = { position: number[]; rotation?: number[]; rotation_snap?: boolean; tags?: string[] };

let t: LeaderTable;
let points: Point[];
let original: Point[];

beforeEach(() => {
  const fixtures = roster(4);
  const first = fixtures['factions/' + 'a'.repeat(32)];
  first.data.planets = [{ name: 'Home', image: '/image/planet/09.png' }];
  first.data.troops = [...first.data.troops, { ...first.data.troops[0], troopId: 's' }];
  first.troops = [...first.troops, { troopId: 's', front: '/published/faction-troops/v/s.jpg' }];
  points = [
    { position: [1, 2, 3] },
    { position: [4, 5, 6], rotation: [0, 60, 0], rotation_snap: true, tags: ['my game'] },
    { position: [0, 0, 0], tags: ['DZ:SNAP:LEADER:99:99'] },
  ];
  original = structuredClone(points.slice(0, 2));
  const s = createTestSession(fixtures);
  s.game.Global = {
    getSnapPoints: () => points,
    setSnapPoints: (list: Point[]) => {
      points = list;
    },
  };
  t = createLeaderTable(4, {}, s);
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const at = (x: number, y: number, z: number) => ({ x, y, z });
const plain = (list: Point[]) => JSON.parse(JSON.stringify(list)) as Point[];

function matching(piece: FakeObject) {
  const tags = new Set(piece.getTags() as string[]);
  return points.filter((p) => p.tags?.some((tag) => tags.has(tag)));
}

function expectSlot(piece: FakeObject, position: { x: number; z: number }, yaw: number) {
  expect(piece.use_snap_points).toBe(true);
  const found = matching(piece);
  expect(found).toHaveLength(1);
  const [spot] = found as [Point];
  expect(spot.rotation_snap).toBe(true);
  expect(Array.from(spot.rotation!)).toEqual([0, yaw, 0]);
  expect(spot.position[0]).toBeCloseTo(position.x, 7);
  expect(spot.position[2]).toBeCloseTo(position.z, 7);
}

const reload = () => t.load(t.s.state());

test("crests match every sector and keep the players' points after a reload", () => {
  const token = find('dz:faction:2');
  token.addTag('personal');
  token.setRotation(at(0, 45, 180));
  reload();
  expect(token.is_face_down).toBe(true);
  expect(token.use_snap_points).toBe(true);
  expect(token.getTags()).toContain('personal');
  const found = matching(token);
  expect(found).toHaveLength(18);
  const radius = Math.hypot(token.getPosition().x, token.getPosition().z);
  found.forEach((p, i) => {
    const angle = 20 * i + 10;
    expect(p.rotation_snap).toBe(true);
    expect(Array.from(p.rotation!)).toEqual([0, (90 + angle) % 360, 0]);
    expect(p.position[0]).toBeCloseTo(radius * Math.cos((angle * Math.PI) / 180), 7);
    expect(p.position[2]).toBeCloseTo(-radius * Math.sin((angle * Math.PI) / 180), 7);
  });
  expect(plain(points.slice(0, 2))).toEqual(original);
  expect(points).toHaveLength(2 + 18 + 3 + 5 + 6 + 8);
});

test('each leader has only its own private well', () => {
  const play = t.s.state();
  play.seats.forEach((owner: string, index: number) => {
    (play.previews.leaders[owner] as string[]).forEach((url, i) => {
      const well = find(`dz:leaderSlot:${index + 1}:${i + 1}`);
      expectSlot(t.tiles[url]!, well.getPosition(), well.getRotation().y);
    });
  });
  const tile = t.tiles[play.previews.leaders.Red[0]]!;
  t.zones.Red!.setPosition(at(0, 5.75, 0));
  t.g.onObjectPickUp('Red', tile);
  expect(tile.use_snap_points).toBeFalsy();
  expect(matching(tile)).toHaveLength(0);
});

test('a new foreign zone over the well turns its native snap off on pickup', () => {
  const tile = find('dz:leader:2');
  const clone = structuredClone(t.zones.Red!.getData()) as Data;
  clone.FogColor = 'White';
  const overlap = t.g.spawnObjectData({ data: clone }) as FakeObject;
  t.g.onObjectPickUp('Red', tile);
  expect(matching(tile)).toHaveLength(0);
  expect(tile.use_snap_points).toBeFalsy();
  overlap.destruct();
  t.g.onObjectPickUp('Red', tile);
  expect(matching(tile)).toHaveLength(1);
  expect(tile.use_snap_points).toBe(true);
});

const STACKS = [
  [1, 1],
  [1, 2],
  [2, 1],
  [3, 1],
  [4, 1],
] as const;

function waitingStacks() {
  const stacks = new Map<string, string>();
  for (const [seat, kind] of STACKS) {
    const tile = find(`dz:troop:${seat}:${kind}`);
    expect(tile.getPosition().y).toBeLessThan(0);
    expect(tile.getLock()).toBe(true);
    expect(tile.interactable).toBeFalsy();
    expect(tile.use_snap_points).toBeFalsy();
    expect(matching(tile)).toHaveLength(0);
    stacks.set(`${seat}:${kind}`, tile.getGUID() as string);
  }
  return stacks;
}

function expectStackSnaps(stacks: Map<string, string>) {
  for (const [key, guid] of stacks) {
    const seat = Number(key.split(':')[0]);
    const tile = find(`dz:troop:${key}`);
    expect(tile.getGUID()).toBe(guid);
    expect(tile.interactable).toBe(true);
    expect(tile.getLock()).toBeFalsy();
    expectSlot(tile, tile.getPosition(), (180 - 90 * (seat - 1) + 360) % 360);
  }
  expect(points).toHaveLength(2 + 18 + 3 + 5 + 6 + 8 + 5);
}

test('troops wait for placement, then match their own stack on planets or wells', () => {
  const stacks = waitingStacks();
  const tags = points.flatMap((p) => p.tags ?? []);
  expect(tags.some((tag) => tag.startsWith('dz:snap:troop:'))).toBe(false);
  t.s.turn(find('dz:setup:coin'), 15);
  expectStackSnaps(stacks);
  reload();
  expectStackSnaps(stacks);
});

test('prebuilt troops in an older save gain snaps only at placement', () => {
  const saved = t.s.state();
  /* Older tables put reserve stacks on the felt before opening setup. */
  const tile = find('dz:troop:1:1');
  /* Reconstruct the legacy position from the new off-table staging record. */
  const [, , , x, z] = JSON.parse((tile.memo as string).slice('dz:stowed:'.length)) as number[];
  tile.memo = '';
  tile.setPosition(at(x!, 0.65, z!));
  tile.setInvisibleTo([]);
  tile.setLock(false);
  tile.interactable = true;
  t.load(saved);
  expect(tile.getPosition().y).toBeLessThan(0);
  expect(tile.getLock() && !tile.interactable).toBe(true);
  expect(tile.use_snap_points).toBeFalsy();
  expect(matching(tile)).toHaveLength(0);
  const guid = tile.getGUID();
  t.s.turn(find('dz:setup:coin'), 15);
  expect(find('dz:troop:1:1').getGUID()).toBe(guid);
  expectSlot(tile, tile.getPosition(), 180);
});

test('new stacks get a filter on pickup, but unrelated pieces keep their tags', () => {
  t.s.turn(find('dz:setup:coin'), 15);
  const pile = t.g.spawnObjectData({ data: { Name: 'Stack', Tags: ['personal'], GMNotes: '' } }) as FakeObject;
  const members = [{ gm_notes: 'dz:troop:1:2' }, { gm_notes: 'dz:troop:2:1' }];
  pile.getObjects = () => members;
  t.g.onObjectPickUp('White', pile);
  expect(pile.use_snap_points).toBeUndefined();
  expect(pile.getTags()).toEqual(['personal']);
  for (const [enabled, other] of [
    [false, 'dz:troop:1:1'],
    [true, 'dz:troop:2:1'],
  ] as const) {
    pile.use_snap_points = enabled;
    members[1]!.gm_notes = 'dz:troop:1:2';
    t.g.onObjectPickUp('White', pile);
    expectSlot(pile, find('dz:troop:1:2').getPosition(), 180);
    members[1]!.gm_notes = other;
    t.g.onObjectPickUp('White', pile);
    expect(matching(pile), other).toHaveLength(0);
    expect(pile.getTags()).toEqual(['personal']);
    expect(pile.use_snap_points).toBe(enabled);
  }
  expect(find('dz:bank').use_snap_points).toBeUndefined();
});
