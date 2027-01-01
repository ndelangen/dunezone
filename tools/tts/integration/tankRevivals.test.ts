/* Ported from test-tank-revivals.py: revival claims when troops split, move or leave the Tanks. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
import { createReserveTable } from './reserves';
import type { ReserveTable } from './reserves';

let t: ReserveTable;

beforeEach(() => {
  t = createReserveTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const fallen = (tag: string) => t.s.objects().filter((o) => o.getGMNotes() === tag && !t.atHome(o));

test('a drag tracks the public origin until the leader lands', () => {
  t.fillTanks(2, 0, 1);
  const marker = t.revival();
  const watched = t.watchTanks();
  const leader = find('dz:leader:2');
  for (const destination of [marker, t.reserve('outside')]) {
    leader.held_by_color = 'White';
    t.g.onObjectPickUp('White', leader);
    leader.setPosition([2, 3, 21]);
    t.s.flush();
    expect(t.occupied()[2]).toBeTruthy();
    expect(watched.exits).toHaveLength(0);
    leader.held_by_color = undefined;
    if (destination.getGMNotes() === 'outside') {
      leader.zones = [t.reserve('dz:private')];
    }
    t.s.dropOn(leader, destination);
  }
  expect(watched.exits).toEqual([2]);
  expect(t.occupied()[2]).toBeFalsy();
  expect(t.occupied()[1]).toBeTruthy();
  expect(watched.changes).toBeGreaterThan(0);
});

test('the container destination and source control the claim', () => {
  t.fillTanks(2, 0, 0);
  t.manualTanks(true);
  const [a, b] = [3, 4].map((n) => t.casualty('dz:troop:2:1', n)) as [FakeObject, FakeObject];
  const [hidden, mixed] = [0, 1].map(() => t.casualty('dz:troop:1:1', 2)) as [FakeObject, FakeObject];
  hidden.zones = [t.reserve('dz:private')];
  mixed.data.ContainedObjects = [{ GMNotes: 'dz:troop:2:1' }];
  t.revival();
  const watched = t.watchTanks();
  expect(t.occupied()[1]).toBeFalsy();
  t.g.onObjectEnterContainer(a, b);
  a.putObject(b);
  t.s.flush();
  expect(a.getQuantity()).toBe(7);
  expect(watched.exits).toHaveLength(0);
  const bag = t.reserve('outside');
  for (const item of [hidden, mixed, a]) {
    t.g.onObjectPickUp('White', item);
    t.g.onObjectEnterContainer(bag, item);
    bag.putObject(item);
    t.s.flush();
  }
  expect(watched.exits).toEqual([2]);
  expect(t.occupied()[2]).toBeFalsy();
});

test('a native split counts the detached tile only after it leaves', () => {
  for (const event of ['drop', 'spawn', 'leave']) {
    t.fillTanks(2, 0, 0);
    const pile = t.casualty('dz:troop:2:1', 4);
    t.revival();
    const watched = t.watchTanks();
    pile.held_by_color = 'White';
    t.g.onObjectPickUp('White', pile);
    pile.setPosition([2, 1, 21]);
    t.s.flush();
    expect(t.occupied()[2], event).toBeTruthy();
    const loose = pile.takeObject();
    if (event === 'drop') {
      t.g.onObjectDrop('White', loose);
    } else if (event === 'spawn') {
      t.g.onObjectSpawn(loose);
    } else {
      loose.held_by_color = 'White';
      t.g.onObjectLeaveContainer(pile, loose);
      t.s.flush();
      expect(watched.exits).toHaveLength(0);
      loose.held_by_color = undefined;
      t.g.onObjectDrop('White', loose);
    }
    t.s.flush();
    expect(t.occupied()[2], event).toBeTruthy();
    expect(watched.exits, event).toEqual([2]);
    pile.held_by_color = undefined;
    t.s.dropOn(pile, find('dz:tanks:2'));
    expect(watched.exits, event).toEqual([2]);
  }
});

test('a simultaneous reserve split cannot claim a tank rearrangement', () => {
  for (const spawnFirst of [true, false]) {
    t.plates({ count: 2, seat: 1, kinds: 1, amount: 17 });
    const reserve = find('dz:troop:1:1');
    const pile = t.casualty('dz:troop:1:1', 6);
    const marker = t.revival();
    const watched = t.watchTanks();
    /*
     * The player holds the tank pile over its reserve. Position and count alone cannot tell the two
     * new tiles apart.
     */
    pile.held_by_color = 'White';
    t.g.onObjectPickUp('White', pile);
    const home = reserve.getPosition();
    pile.setPosition([home.x, 3, home.z]);
    const casualty = pile.takeObject();
    casualty.setPosition([0, 1, -19]);
    const unit = reserve.takeObject();
    if (spawnFirst) {
      t.g.onObjectSpawn(unit);
    }
    t.g.onObjectLeaveContainer(reserve, unit);
    if (!spawnFirst) {
      t.g.onObjectSpawn(unit);
    }
    t.g.onObjectDrop('White', unit);
    t.g.onObjectLeaveContainer(pile, casualty);
    t.s.flush();
    pile.held_by_color = undefined;
    t.s.dropOn(pile, marker);
    expect(watched.exits, String(spawnFirst)).toHaveLength(0);
    expect(pile.getQuantity()).toBe(6);
  }
});

test('an unrelated spawn far from a split does not spend a revival', () => {
  t.plates({ count: 2, seat: 1, kinds: 1, amount: 17 });
  const reserve = find('dz:troop:1:1');
  const pile = t.casualty('dz:troop:1:1', 6);
  t.revival();
  const watched = t.watchTanks();
  const casualty = pile.takeObject();
  const unit = reserve.takeObject();
  t.g.onObjectSpawn(unit);
  t.g.onObjectDrop('White', casualty);
  t.s.flush();
  expect(watched.exits).toHaveLength(0);
  expect(pile.getQuantity()).toBe(6);
});

test('the end of revival and a reload discard unconfirmed splits', () => {
  for (const restart of [false, true]) {
    t.fillTanks(2, 0, 0);
    const pile = t.casualty('dz:troop:1:1', 2);
    t.revival();
    const watched = t.watchTanks();
    const loose = pile.takeObject();
    loose.setPosition([2, 1, 21]);
    t.g.onObjectLeaveContainer(pile, loose);
    if (restart) {
      t.reloadTanks();
    } else {
      t.nextPhase();
    }
    t.s.flush();
    expect(watched.exits, String(restart)).toHaveLength(0);
  }
});

test('a smooth removal keeps the last casualty pending until it lands', () => {
  t.fillTanks(2, 0, 0);
  const pile = t.casualty('dz:troop:1:1', 3);
  t.revival();
  const watched = t.watchTanks();
  t.g.onObjectPickUp('White', pile);
  pile.isSmoothMoving = () => true;
  pile.setPosition([2, 1, 21]);
  t.g.onObjectDrop('White', pile);
  t.s.flush(8);
  expect(t.occupied()[1]).toBeTruthy();
  expect(watched.exits).toHaveLength(0);
  pile.isSmoothMoving = () => false;
  t.s.flush();
  expect(t.occupied()[1]).toBeFalsy();
  expect(watched.exits).toEqual([1]);
});

test('scripted bag puts never report a second manual revival', () => {
  t.fillTanks(2, 0, 0);
  t.casualty('dz:troop:1:1', 4);
  t.revival();
  const watched = t.watchTanks();
  const bag = t.reserve('dz:reserve:1:1');
  const put = bag.putObject;
  bag.putObject = (piece: FakeObject) => {
    t.g.onObjectEnterContainer(bag, piece);
    return put(piece);
  };
  expect(t.freeRevival(4)[0]).toBe(true);
  t.s.flush();
  expect([t.revivals.revived, bag.getQuantity()]).toEqual([4, 4]);
  expect(watched.exits).toHaveLength(0);
});

test("a revival from another player's stack goes to that player's bag once", () => {
  t.fillTanks(2, 0, 0);
  t.revival();
  t.g.Player.Red.seated = true;
  const bag = t.reserve('dz:reserve:2:1');
  const marker = find('dz:tanks:2');
  const pile = t.casualty('dz:troop:2:1', 3);
  t.s.dropOn(pile, marker);
  expect(t.g.onObjectNumberTyped(pile, 'White', 1)).toBe(true);
  t.s.flush();
  expect(bag.getQuantity()).toBe(1);
  expect(t.g.onObjectNumberTyped(pile, 'Red', 1)).toBe(true);
  t.s.flush();
  expect(bag.getQuantity()).toBe(1);
});

test('a free revival uses only the selected type and real tiles', () => {
  t.plates({ count: 6, seat: 1, kinds: 2, amount: 17 });
  const marker = t.revival();
  const [regular, elite] = [find('dz:troop:1:1'), find('dz:troop:1:2')];
  for (const pile of [regular, elite]) {
    for (let i = 0; i < 5; i += 1) {
      t.s.dropOn(pile.takeObject(), marker, 'White', 0);
    }
  }
  t.s.flush();
  t.s.turn(find('dz:revival:coin'), 15);
  expect(t.freeRevival(3)[0]).toBe(true);
  expect(t.freeRevival(1)[1]).toContain('current revival');
  t.s.flush();
  expect([regular.getQuantity(), elite.getQuantity()]).toEqual([12, 15]);
  expect([t.revivals.revived, t.revivals.callbacks]).toEqual([3, 1]);
  expect(t.freeRevival(5)[0]).toBe(true);
  t.s.flush();
  expect([regular.getQuantity(), elite.getQuantity()]).toEqual([12, 17]);
  expect([t.revivals.revived, t.revivals.callbacks]).toEqual([2, 2]);
  t.nextPhase();
  expect(t.freeRevival(1)[1]).toContain('revival phase');
});

test('a held selection does not spend a different type', () => {
  t.plates({ count: 6, seat: 1, kinds: 2, amount: 17 });
  const marker = t.revival();
  const [regular, elite] = [find('dz:troop:1:1'), find('dz:troop:1:2')];
  const held = regular.takeObject();
  t.s.dropOn(held, marker);
  t.s.dropOn(elite.takeObject(), marker);
  held.held_by_color = 'White';
  t.g.onObjectPickUp('White', held);
  t.s.flush();
  expect(t.freeRevival(1)[1]).toContain('available troop type');
  t.s.flush();
  expect([regular.getQuantity(), elite.getQuantity()]).toEqual([16, 16]);
});

test('a split revival stays in the Tanks if the phase or the destination changes', () => {
  for (const phaseChange of [true, false]) {
    t.plates({ count: 6, seat: 1, kinds: 1, amount: 17 });
    const marker = t.revival();
    const reserve = find('dz:troop:1:1');
    for (let i = 0; i < 4; i += 1) {
      t.s.dropOn(reserve.takeObject(), marker, 'White', 0);
    }
    t.s.flush();
    expect(t.freeRevival(3)[0]).toBe(true);
    if (phaseChange) {
      t.nextPhase();
    } else {
      reserve.setLock(true);
    }
    t.s.flush();
    expect(t.revivals.revived).toBe(0);
    expect(reserve.getQuantity()).toBe(13);
    expect(fallen('dz:troop:1:1').map((o) => o.getQuantity())).toEqual([4]);
  }
});

test('a failed automatic split does not hide a manual exit', () => {
  for (const tag of ['dz:leader:1', 'dz:troop:1:2']) {
    t.plates({ count: 2, seat: 1, kinds: 2, amount: 17 });
    const reserve = find('dz:troop:1:1');
    t.casualty('dz:troop:1:1', 4);
    const manual = t.casualty(tag, 1);
    t.revival();
    const watched = t.watchTanks();
    expect(t.freeRevival(2)[0]).toBe(true);
    t.g.onObjectPickUp('White', manual);
    t.s.dropOn(manual, t.reserve('outside'), 'White', 0);
    reserve.setLock(true);
    t.s.flush();
    expect(t.revivals.revived, tag).toBe(0);
    expect(watched.exits, tag).toEqual([1]);
  }
});
