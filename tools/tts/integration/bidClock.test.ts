/* Ported from test-bid-clock.py: the auction clock through the table's frame callback. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { AMBER_BID, createAuctionTable, expectBalances } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
  t.g.Time = { delta_time: 1 / 60 };
});

afterEach(() => {
  t.s.uninstall();
});

function elapse(seconds: number) {
  for (let frame = 1; frame <= seconds * 60; frame += 1) {
    t.g.onUpdate();
  }
}

test('editing a raise keeps the deadline and expiry hands off', () => {
  const bid = t.play.bidder;
  expect(bid.seconds).toBe(30);
  elapse(17);
  expect(t.setBid('White', 4)).toBe(true);
  expect(t.bidClick('+', 'White')).toBe(true);
  expect(bid.amount).toBe(5);
  expect(t.bidClick('-', 'White')).toBe(true);
  expect(bid.seconds).toBeCloseTo(13, 7);
  elapse(14);
  expect([bid.turn, bid.high, bid.amount]).toEqual([2, 1, 4]);
  expect(bid.passed?.['1']).toBeFalsy();
  expect(bid.seconds).toBeCloseTo(29, 7);
  elapse(30);
  expect(bid.turn).toBeUndefined();
  expect(bid.high).toBe(1);
  expect(t.calls).toHaveLength(0);
});

test('expiry passes and a raise reopens bidding', () => {
  const bid = t.play.bidder;
  elapse(31);
  expect(bid.turn).toBe(2);
  expect(bid.passed['1']).toBeTruthy();
  expect(t.setBid('Red', 3)).toBe(true);
  t.finishBid('Red');
  expect(bid.turn).toBe(1);
  expect(bid.passed['1']).toBeFalsy();
  expect(bid.seconds).toBe(30);
  const events = t.s.state().auction.history[0].events;
  expect(events[0]).toEqual({ seat: 1, kind: 'pass', timeout: true });
});

test('sitting out skips a previous passer', () => {
  t.spiceCases(9);
  t.reload();
  t.finishBid('White');
  const bid = t.play.bidder;
  expect(bid.passed['1']).toBeTruthy();
  t.decks.rotate(t.s.find('dz:faction:2'), 180, 0, t.play, 0, 0, 'Red');
  expect(bid.turn).toBeUndefined();
  expect(bid.high).toBeFalsy();
});

test('an untimed auction waits for a manual pass', () => {
  expect(t.bidOption('Unlimited', 'White')).toBe(true);
  expect(t.s.find('dz:auction:face').xml).not.toContain('No timer');
  elapse(35);
  expect(t.play.bidder.turn).toBe(1);
  t.finishBid('White');
  expect(t.play.bidder.turn).toBe(2);
});

test('the queue pauses the clock', () => {
  t.play.queue = true;
  elapse(35);
  expect(t.play.bidder.turn).toBe(1);
  expect(t.play.bidder.seconds).toBe(30);
});

test('inspection does not pause another bidder or block their raise', () => {
  t.lot.held_by_color = 'Red';
  t.lot.resting = false;
  t.lot.setPosition([30, 2, 20]);
  elapse(20);
  expect(t.setBid('White', 5)).toBe(true);
  elapse(10);
  const bid = t.play.bidder;
  expect([bid.turn, bid.high, bid.offers['1']]).toEqual([2, 1, 5]);
  elapse(30);
  expect(bid.turn).toBeUndefined();
  t.finishBid('White');
  expect(t.calls).toHaveLength(0);
});

test('a missing lot cannot trigger a pass', () => {
  t.lot.destruct();
  elapse(35);
  if (t.play.bidder) {
    expect(t.play.bidder.turn).not.toBe(2);
    expect(t.play.bidder.passed?.['1']).toBeFalsy();
  }
  expect(t.calls).toHaveLength(0);
});

test('the manual clock runs from crest selection and an all-pass returns to the picker', () => {
  elapse(7);
  expect(t.bidOption('Manual')).toBe(true);
  elapse(35);
  expect(t.play.bidder).toBeUndefined();
  expect(t.clickOpener('Blue')).toBe(true);
  expect([t.play.bidder.turn, t.play.bidder.seconds]).toEqual([2, 30]);
  elapse(30);
  expect(t.play.bidder.turn).toBe(1);
  expect(t.play.bidder.passed['2']).toBeTruthy();
  elapse(30);
  expect(t.play.bidder).toBeUndefined();
  expect(t.bidOption('Unlimited')).toBe(true);
  expect(t.clickOpener('Amber')).toBe(true);
  elapse(35);
  expect([t.play.bidder.turn, t.play.bidder.seconds]).toEqual([1, 30]);
  expect(t.calls).toHaveLength(0);
});

test('a paid lot waits for the winner', () => {
  t.sale();
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  elapse(65);
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  expect(t.calls).toHaveLength(0);
  expect(t.play.bidder.turn).toBeUndefined();
  expect(t.play.bidder.high).toBe(1);
});
