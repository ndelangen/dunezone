/* Ported from test-reserves.py: single troops and native tile stacks dropped on public crests. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createReserveTable } from './reserves';
import type { ReserveTable } from './reserves';

let t: ReserveTable;

beforeEach(() => {
  t = createReserveTable();
});

afterEach(() => {
  t.s.uninstall();
});

const zone = (type: string) => ({ type, getGMNotes: () => '' });

test('a return keeps count, type and orientation', () => {
  t.s.dropOn(t.guard, t.crest);
  expect(t.guards.getQuantity()).toBe(1);
  for (const n of [2, 3, 17]) {
    t.s.dropOn(t.stack('dz:troop:1:2', n), t.crest);
  }
  expect(t.elites.getQuantity()).toBe(22);
  for (const unit of t.elites.data.ContainedObjects as Data[]) {
    expect(unit.GMNotes).toBe('dz:troop:1:2');
    expect(unit.Transform.rotZ).toBe(0);
    expect(unit.Transform.rotY).toBe(180);
    expect(unit.Number).toBeUndefined();
  }
});

test('an unbagged singleton returns to its own spot', () => {
  const scout = t.stack('dz:troop:1:3', 1);
  t.s.dropOn(scout, t.crest);
  expect(scout.is_face_down).toBeFalsy();
  expect([scout.getPosition().x, scout.getPosition().z]).toEqual([7, -23]);
});

test('troops return to another faction even when the seat is empty', () => {
  t.g.Player.Red.seated = true;
  t.s.dropOn(t.stack('dz:troop:2:1', 2), t.other, 'White');
  expect(t.enemy.getQuantity()).toBe(2);
  t.g.Player.Red.seated = false;
  t.s.dropOn(t.stack('dz:troop:2:1', 3), t.other, 'White');
  expect(t.enemy.getQuantity()).toBe(5);
});

test('a wrong crest and unrelated pieces stay put', () => {
  t.s.dropOn(t.guard, t.other);
  t.s.dropOn(t.guard, t.crest, 'Red');
  t.s.dropOn(t.stack('dz:leader:1', 1), t.crest);
  t.s.dropOn(t.elites, t.crest);
  const pile = t.stack('dz:troop:1:1', 2);
  pile.data.ContainedObjects = [{ GMNotes: 'dz:troop:1:1' }, { GMNotes: 'dz:troop:1:2' }];
  t.s.dropOn(pile, t.crest);
  pile.type = 'Stack';
  t.s.dropOn(pile, t.crest);
  expect(t.guards.getQuantity() + t.enemy.getQuantity() + t.elites.getQuantity()).toBe(0);
  expect(t.guard.is_face_down).toBe(true);
});

test('only the dropped troops move', () => {
  t.crest.zones = [t.reserve('dz:private')];
  t.s.dropOn(t.guard, t.crest);
  expect(t.guards.getQuantity()).toBe(0);
  t.crest.zones = [];
  t.s.dropOn(t.guard, t.guards);
  expect(t.guard.is_face_down).toBe(true);
  t.s.dropOn(t.stack('dz:troop:1:1', 3), t.crest);
  expect(t.guards.getQuantity()).toBe(3);
  expect(t.guard.isDestroyed()).toBe(false);
  expect(t.guard.getPosition().x).toBe(t.guards.getPosition().x);
});

test('returns wait for a public troop, crest and bag', () => {
  t.g.Player.Red.seated = true;
  for (const piece of [t.guard, t.crest, t.guards]) {
    for (const kind of ['Hand', 'FogOfWarTrigger']) {
      piece.zones = [zone(kind)];
      t.s.dropOn(t.guard, t.crest, 'Red');
      expect(t.guards.getQuantity(), `${piece.getGMNotes()} ${kind}`).toBe(0);
      piece.zones = [];
    }
  }
  t.s.dropOn(t.guard, t.crest);
  expect(t.guards.getQuantity()).toBe(1);
});

test('a hidden bag stops delayed deposits, including the last tile', () => {
  t.g.Player.Red.seated = true;
  t.s.dropOn(t.stack('dz:troop:1:1', 3), t.crest, 'Red', 0);
  t.guards.zones = [zone('Hand')];
  t.s.flush();
  expect(t.guards.getQuantity()).toBe(0);
  /* The three returned tiles and the original guard. */
  expect(t.s.objects().filter((o) => o.getGMNotes() === 'dz:troop:1:1')).toHaveLength(4);
});

test('there is no return for held, locked or fallen troops', () => {
  for (const held of [t.guard, t.crest, t.guards]) {
    held.held_by_color = 'White';
    t.s.dropOn(t.guard, t.crest);
    held.held_by_color = undefined;
  }
  t.guard.setLock(true);
  t.s.dropOn(t.guard, t.crest);
  t.guard.setLock(false);
  t.s.dropOn(t.guard, t.tank);
  t.g.onObjectPickUp('White', t.guard);
  t.s.dropOn(t.guard, t.crest);
  expect(t.guards.getQuantity()).toBe(0);
  t.g.onObjectPickUp('White', t.guard);
  t.s.dropOn(t.guard, t.crest);
  expect(t.guards.getQuantity()).toBe(1);
});

test('six includes the sample and is face up', () => {
  const [bag, spot] = t.station(6, 1, 13, true);
  expect(t.g.onObjectNumberTyped(bag, 'White', 6)).toBe(true);
  expect([t.draws.length, bag.getQuantity()]).toEqual([5, 8]);
  expect(t.guard.is_face_down).toBeFalsy();
  t.draws.forEach((draw, i) => {
    const p = draw.unit.getPosition();
    expect([p.x, p.z]).toEqual([spot[0], spot[2]]);
    expect(p.y).toBeCloseTo(0.65 + 0.13 * (i + 1), 7);
    expect(draw.unit.is_face_down).toBeFalsy();
    expect(draw.unit.getRotation().y).toBe(180);
  });
});

test('a case draw requires a public bag and sample', () => {
  const [bag] = t.station(6, 1, 8, true);
  t.g.Player.Red.seated = true;
  for (const piece of [bag, t.guard]) {
    for (const kind of ['HandTrigger', 'FogOfWarZone']) {
      piece.zones = [zone(kind)];
      expect(t.g.onObjectNumberTyped(bag, 'Red', 3)).toBe(true);
      expect([t.draws.length, bag.getQuantity()], `${piece.getGMNotes()} ${kind}`).toEqual([0, 8]);
      expect(t.guard.is_face_down).toBe(true);
      piece.zones = [];
    }
  }
  expect(t.g.onObjectNumberTyped(bag, 'White', 3)).toBe(true);
  expect([t.draws.length, bag.getQuantity()]).toEqual([2, 6]);
});

test('sixteen seats take two digits without a sample', () => {
  const [bag, spot, row] = t.station(16, 16, 14, false);
  /* The case was taken from a larger homebrew bag. */
  delete row.troops[0].home;
  t.g.Player.Red.seated = true;
  expect(t.g.onObjectNumberTyped(bag, 'Red', 12)).toBe(true);
  expect([t.draws.length, bag.getQuantity()]).toEqual([12, 2]);
  for (const draw of t.draws) {
    const p = draw.unit.getPosition();
    expect(p.x).toBeCloseTo(spot[0]!, 7);
    expect(p.z).toBeCloseTo(spot[2]!, 7);
    expect(draw.unit.getRotation().y).toBeCloseTo(202.5, 7);
  }
});

test('wrong kinds and bagged stacks are ignored before any draw', () => {
  const [bag] = t.station(6, 1, 7, true);
  bag.data.ContainedObjects[1].GMNotes = 'dz:troop:1:2';
  bag.data.ContainedObjects[3].Number = 3;
  t.g.onObjectNumberTyped(bag, 'White', 7);
  expect(t.notes.notice).toContain('enough');
  expect(t.guard.is_face_down).toBe(true);
  expect(bag.getQuantity()).toBe(7);
  t.g.onObjectNumberTyped(bag, 'White', 6);
  expect(t.draws.map((d) => d.index)).toEqual([6, 5, 4, 2, 0]);
  expect(bag.getQuantity()).toBe(2);
});

test('the native draw is suppressed when blocked or unseated', () => {
  const [bag, spot] = t.station(6, 1, 8, false);
  expect(t.g.onObjectNumberTyped(bag, 'Red', 3)).toBe(true);
  expect(t.g.onObjectNumberTyped(bag, 'White', 0)).toBe(true);
  t.crest.setPosition(spot);
  expect(t.g.onObjectNumberTyped(bag, 'White', 4)).toBe(true);
  expect(t.notes.notice).toContain('Clear');
  expect([t.draws.length, bag.getQuantity()]).toEqual([0, 8]);
  expect(t.g.onObjectNumberTyped(t.guard as FakeObject, 'White', 3)).toBeFalsy();
});
