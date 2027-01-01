/* Ported from test-revival-claims.py: revival claims when a transfer stalls or casualties move by hand. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function start(rule: string | null = '2 forces', multiple = false, count = 2) {
  t?.s.uninstall();
  t = createRevivalTable().start(rule, multiple, count);
  return t;
}

function clearTanks(table: RevivalTable, ...seats: number[]) {
  const tags = new Set(seats.map((seat) => `dz:troop:${seat}:1`));
  for (const piece of table.s.objects()) {
    if (tags.has(piece.getGMNotes()) && piece.getQuantity() === 6) {
      piece.destruct();
    }
  }
  table.s.flush();
}

test('a blocked reserve leaves the claim available', () => {
  const r = start();
  r.stock(1, 1)!.setLock(true);
  r.take();
  r.expectStatus('Pending');
  expect(r.quantity()).toBe(2);
  r.stock(1, 1)!.setLock(false);
  r.take();
  expect(r.quantity()).toBe(4);
});

test('a manual withdrawal survives a failed automatic split', () => {
  const r = start();
  const leader = r.casualty(1, 'leader');
  r.s.find('dz:revival:coin').click('White');
  r.g.onObjectPickUp('White', leader);
  leader.setPosition([5, 1, -7]);
  r.g.onObjectDrop('White', leader);
  r.stock(1, 1)!.setLock(true);
  r.s.flush();
  r.expectStatus('Taken');
  r.stock(1, 1)!.setLock(false);
  const count = r.quantity();
  r.take();
  expect(r.quantity()).toBe(count);
});

test('a load mid-split requires a manual verification', () => {
  const r = start();
  r.s.find('dz:revival:coin').click('White');
  r.expectStatus('Moving');
  let crest = r.s.find('dz:order:1');
  for (const label of ['Pass', 'Mark as revived']) {
    crest.menu[label]?.('White');
  }
  r.expectStatus('Moving');
  r.reload();
  r.expectStatus('Check');
  r.s.find('dz:revival:coin').menu['Revive one troop']('White');
  r.take();
  expect(r.quantity()).toBe(2);
  crest = r.s.find('dz:order:1');
  crest.menu.Pass?.('White');
  r.expectStatus('Check');
  crest.menu['Mark as revived']('White');
  r.expectStatus('Taken');
  r.take();
  expect(r.quantity()).toBe(2);
});

test('a hidden bag blocks a revival before and during a split', () => {
  for (const kind of ['Hand', 'FogOfWar']) {
    const r = start();
    const bag = r.legacyBag();
    const pile = r.s.objects().find((o) => o.getGMNotes() === 'dz:troop:1:1')!;
    const hidden = [{ type: kind, getGMNotes: () => '' }];
    bag.zones = hidden;
    expect(r.g.onObjectNumberTyped(pile, 'Red', 2)).toBe(true);
    expect(pile.getQuantity(), kind).toBe(6);
    bag.zones = [];
    expect(r.g.onObjectNumberTyped(pile, 'Red', 2)).toBe(true);
    expect(pile.getQuantity()).toBe(4);
    bag.zones = hidden;
    r.s.flush();
    expect([pile.getQuantity(), bag.getQuantity()]).toEqual([6, 0]);
    r.expectStatus('Pending');
  }
});

test('a whole stack to a legacy bag waits for the last tile', () => {
  for (const [frames, deposited] of [
    [0, 0],
    [1, 5],
    [2, 6],
  ] as const) {
    const r = start('6 troops');
    const bag = r.legacyBag();
    r.s.find('dz:revival:coin').click('White');
    r.s.flush(frames);
    expect(bag.getQuantity(), `${frames} frames`).toBe(deposited);
    const claim = JSON.parse(r.g.onSave() as string).revival.claims['1'];
    const complete = deposited === 6;
    expect(claim).toEqual(complete ? { count: 6 } : { pending: true });
    r.expectStatus(complete ? 'Taken' : 'Moving');
    r.reload();
    r.expectStatus(complete ? 'Taken' : 'Check');
    r.take();
    expect(bag.getQuantity()).toBe(deposited);
    const remaining = r.s
      .objects()
      .filter((o) => o.getGMNotes() === 'dz:troop:1:1')
      .reduce((sum, o) => sum + Math.max(1, o.getQuantity()), 0);
    expect(remaining + deposited).toBe(6);
  }
});

test('a repair uses the same claim and rejects stale clicks', () => {
  const r = start();
  const medal = r.s.find('dz:revival:coin');
  r.s.find('dz:order:1').destruct();
  medal.destruct();
  r.s.flush();
  medal.click('White');
  r.s.flush();
  expect(r.quantity()).toBe(2);
  r.take();
  expect(r.quantity()).toBe(4);
  r.s.find('dz:order:2').destruct();
  r.s.flush();
  r.expectStatus('Pending', 2);
  r.expectStatus('Taken');
});

test('empty bays count without spending an allowance', () => {
  const r = start();
  const title = () => r.s.find('dz:phase:title').data.Text.Text;
  r.expectProgress('0 of 2 done');
  clearTanks(r, 1);
  r.expectStatus('Clear');
  expect(r.pendingSeats()).toBe('2');
  expect(title()).toBe('Turn 1 / Revival (1 not ready)');
  r.expectProgress('1 of 2 done');
  r.reload();
  r.expectStatus('Clear');
  r.casualty(1, 'troop');
  r.expectStatus('Pending');
  expect(r.pendingSeats()).toBe('1,2');
  expect(title()).toBe('Turn 1 / Revival (2 not ready)');
  r.expectProgress('0 of 2 done');
  r.take();
  r.expectStatus('Taken');
  expect(r.quantity()).toBe(3);
  clearTanks(r, 2);
  expect(r.pendingSeats()).toBe('');
  expect(title()).toBe('Turn 1 / Revival (all ready)');
  r.expectProgress('2 of 2 done');
  r.s.find('dz:phase:2').menu['Next phase']('White');
  r.s.flush();
  expect(r.play.phaseStep).toBe(2);
});

test('moving a leader only counts when it leaves the tanks', () => {
  const r = start();
  clearTanks(r, 1, 2);
  const leader = r.casualty(2, 'leader');
  expect(r.pendingSeats()).toBe('2');
  for (const [z, status] of [
    [-19, 'Pending'],
    [-13, 'Taken'],
  ] as const) {
    leader.held_by_color = 'White';
    r.g.onObjectPickUp('White', leader);
    r.s.flush();
    expect(r.pendingSeats()).toBe('2');
    leader.held_by_color = '';
    leader.setPosition([0, 1, z]);
    r.g.onObjectDrop('White', leader);
    r.s.flush();
    r.expectStatus(status, 2);
  }
  expect(r.pendingSeats()).toBe('');
  r.reload();
  r.expectStatus('Clear');
  r.expectStatus('Taken', 2);
});

test('drawing a stack by hand credits its faction once', () => {
  const r = start('2 forces', true);
  const pile = r.s.objects().find((o) => o.getGMNotes() === 'dz:troop:1:2' && o.getQuantity() === 6)!;
  r.g.onObjectPickUp('White', pile);
  pile.setPosition([6, 1, -6]);
  r.g.onObjectDrop('White', pile);
  r.s.flush();
  r.expectStatus('Taken');
  expect(r.pendingSeats()).toBe('2');
  r.g.onObjectNumberTyped(r.s.find('dz:revival:coin'), 'White', 2);
  r.s.flush();
  expect(r.quantity()).toBe(2);
  expect(r.quantity(1, 2)).toBe(2);
});

test('only the standard phase shows the optional checklist', () => {
  const r = start('2 forces', false, 16);
  for (let seat = 1; seat <= 16; seat += 1) {
    r.expectStatus('Pending', seat);
  }
  expect(r.s.objects().some((o) => o.type === '3DText' && o.getGMNotes().startsWith('dz:revival:'))).toBe(false);
  r.s.find('dz:phase:2').menu['Next phase']('White');
  r.s.flush(30);
  expect(r.play.phaseStep).toBe(1);
  r.s.find('dz:phase:2').menu['Next phase']('White');
  r.s.flush();
  expect(r.play.phaseStep).toBe(2);
  for (const index of [2, 0]) {
    r.step(index);
    expect(r.s.find('dz:revival:coin').getLock()).toBe(true);
    expect(r.s.objects().some((o) => o.getGMNotes().startsWith('dz:order:'))).toBe(false);
  }
});
