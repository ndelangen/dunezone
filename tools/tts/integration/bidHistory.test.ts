/* Ported from test-bid-history.py: the public bid history in the saved state. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable, isEmpty, parseXml } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

function history() {
  return (t.s.state().auction.history ?? []) as Record<string, unknown>[];
}

test('only submissions survive edits, reloads and repeated peeks', () => {
  t.lot.setName('Secret face');
  t.g.onObjectPeek(t.lot, 'Red');
  t.g.onObjectPeek(t.lot, 'Red');
  expect(t.setBid('White', 8)).toBe(true);
  expect(t.setBid('Red', 2)).toBe(true);
  expect(isEmpty(history()[0]!.events)).toBe(true);
  t.reload();
  t.finishBid('Red');
  expect(t.setBid('White', 4)).toBe(true);
  t.decks.tick(t.play, 30);
  t.g.onObjectPeek(t.lot, 'White');
  t.finishBid('White');
  t.reload();
  expect(history()).toEqual([
    {
      number: 1,
      opener: 1,
      peeks: [2, 1],
      peekAfter: [0, 2],
      events: [
        { seat: 1, kind: 'bid', amount: 2 },
        { seat: 2, kind: 'bid', amount: 4, timeout: true },
        { seat: 1, kind: 'pass' },
      ],
      winner: 2,
      amount: 4,
    },
  ]);
});

test('each lot keeps its own peeks, opener and result', () => {
  const waiting = t.card(-21.36);
  t.g.onObjectPeek(t.lot, 'Red');
  t.win('White');
  t.finishBid('White');
  t.g.onObjectPeek(waiting, 'White');
  t.finishBid('Red');
  t.finishBid('White');
  const [first, second] = history();
  expect([first!.number, first!.opener, first!.peeks]).toEqual([1, 1, [2]]);
  expect([first!.winner, first!.amount]).toEqual([1, 3]);
  expect([second!.number, second!.opener, second!.peeks]).toEqual([2, 2, [1]]);
  expect(second!.unsold).toBeTruthy();
  expect(second).not.toHaveProperty('winner');
  expect(second!.events).toEqual([
    { seat: 2, kind: 'pass' },
    { seat: 1, kind: 'pass' },
  ]);
});

test('a host restart preserves the prior attempt without advancing the lot', () => {
  t.spiceCases(9);
  t.finishBid('White');
  expect(t.bidOption('Restart this lot')).toBe(true);
  const face = t.s.find('dz:auction:face');
  const button = [...parseXml(face.xml).querySelectorAll('*')].find(
    (node) => node.getAttribute('tooltip') === 'Start bid at Blue'
  )!;
  t.g.bidChoice(t.g.Player.White, '-1', button.getAttribute('id'));
  t.s.flush();
  t.win('Red', 5);
  t.reload();
  const [first, second] = history();
  expect([first!.number, first!.opener]).toEqual([1, 1]);
  expect(first!.restarted).toBeTruthy();
  expect(first!.events).toEqual([{ seat: 1, kind: 'pass' }]);
  expect([second!.number, second!.opener, second!.winner]).toEqual([1, 2, 2]);
  expect(second).not.toHaveProperty('restarted');
});

test('a full challenger skips without recording a pass', () => {
  expect(t.setBid('White', 3)).toBe(true);
  for (let i = 1; i <= 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  const entries = history();
  expect(entries).toHaveLength(1);
  expect(entries[0]!.winner).toBe(1);
  expect(entries[0]!.events).toEqual([{ seat: 1, kind: 'bid', amount: 3 }]);
});

test('switching to manual ends the physical attempt and keeps its history', () => {
  t.g.onObjectPeek(t.lot, 'White');
  t.finishBid('White');
  expect(t.bidOption('Manual')).toBe(true);
  const entries = history();
  expect(entries).toHaveLength(1);
  const first = entries[0]!;
  expect(first.interrupted).toBeTruthy();
  expect(first.peeks).toEqual([1]);
  expect(first.events).toEqual([{ seat: 1, kind: 'pass' }]);
  t.reload();
  expect(t.play.bidder).toBeUndefined();
  expect(history()).toEqual([first]);
  expect(t.clickOpener('Blue')).toBe(true);
  expect(t.setBid('Red', 3)).toBe(true);
  t.finishBid('Red');
  t.finishBid('White');
  const [previous, current] = history();
  expect(previous).toEqual(first);
  expect([current!.opener, current!.winner, current!.amount]).toEqual([2, 2, 3]);
  expect(current!.events).toEqual([
    { seat: 2, kind: 'bid', amount: 3 },
    { seat: 1, kind: 'pass' },
  ]);
  expect(t.bidOption('Auto')).toBe(true);
  t.play.phases[0].id = 'revival';
  t.play.phaseStep = 1;
  t.decks.phase(t.play);
  expect(history()).toHaveLength(0);
  t.play.phases[0].id = 'bidding';
  t.play.phaseStep = 2;
  t.decks.phase(t.play);
  const [entry, ...rest] = history();
  expect(rest).toHaveLength(0);
  expect(entry!.number).toBe(1);
  expect(isEmpty(entry!.events)).toBe(true);
});
