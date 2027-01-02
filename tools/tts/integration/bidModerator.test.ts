/* Ported from test-bid-moderator.py: each player's private options through the central bidder. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { modal as style } from '../runtime/modal';
import { bidOptionButton, createAuctionTable, parseXml } from './auction';
import type { AuctionTable } from './auction';
import { createOrderTable } from './auctionOrder';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

function modal(color: string) {
  const root = parseXml(t.s.ui.xml).querySelector('root')!;
  const panel = [...root.children].find(
    (node) => node.tagName === 'Panel' && node.getAttribute('id') === `bidOptions_${color}`
  );
  expect(panel).toBeDefined();
  expect(panel!.getAttribute('visibility')).toBe(color);
  return panel!;
}

function menu(player = 'White') {
  expect(t.bidClick('Options', player)).toBe(true);
  const panel = modal(player);
  expect(panel.getAttribute('rectAlignment')).toBe('MiddleCenter');
  expect(panel.getAttribute('color')).toBe(style.backdrop);
  const choices: Record<string, (color: string) => void> = {};
  for (const button of panel.querySelectorAll('Button')) {
    if (button.getAttribute('onClick') === 'bidChoice') {
      const key = button.getAttribute('id');
      choices[button.textContent ?? ''] = (color) => t.decks.choose(t.play, color, key);
    }
  }
  return choices;
}

function control(label: string, player = 'White') {
  expect(t.bidOption(label, player), label).toBe(true);
}

test('the modal opens from a native click and closes without changing the bid', () => {
  t.setBid('White', 3);
  t.g.bidChoice(t.g.Player.White, '-1', t.bidButton('Options'));
  t.s.flush();
  expect(modal('White').textContent).toContain('Bidding options');
  const close = bidOptionButton(t.s.ui.xml, 'Close');
  t.g.bidChoice(t.g.Player.White, '-1', close);
  t.s.flush();
  expect(t.s.ui.xml).not.toContain('bidOptions_');
  expect(t.play.bidder.amount).toBe(3);
});

test('guests can apply commands from their own panel', () => {
  const white = menu();
  const red = menu('Red');
  expect(new Set(Object.keys(white))).toEqual(new Set(Object.keys(red)));
  white['Pause bidding']!('Red');
  red['Pause bidding']!('White');
  expect(t.play.bidder.paused).toBeFalsy();
  red['Pause bidding']!('Red');
  expect(t.play.bidder.paused).toBe(true);
  expect(t.s.ui.xml).not.toContain('bidOptions_Red');
  control('Resume bidding', 'White');
  expect(t.play.bidder.paused).toBeFalsy();
});

test('closed and replaced panels cannot change settings', () => {
  const first = menu();
  const next = menu();
  first.Unlimited!('White');
  expect(t.play.auction.untimed).toBeFalsy();
  next.Close!('White');
  next.Unlimited!('White');
  expect(t.play.auction.untimed).toBeFalsy();
  expect(t.s.ui.xml).not.toContain('bidOptions_');
});

test('guests can pause, resume and correct the active lot', () => {
  const bid = t.play.bidder;
  control('Pause bidding', 'Red');
  expect(bid.paused).toBe(true);
  control('Resume bidding', 'Red');
  expect(bid.paused).toBeFalsy();
  control('Skip bidder', 'Red');
  expect(bid.turn).toBe(2);
  const event = t.play.auction.history[0].events[0];
  expect([event.kind, event.seat]).toEqual(['skip', 1]);
  control('Restart this lot', 'Red');
  expect(t.play.bidder.turn).toBe(1);
  expect(t.play.auction.history[0].restarted).toBe(true);
});

test('setup and manual mode offer settings without lot corrections', () => {
  t.lot.destruct();
  t.decks.phase(t.play);
  t.s.flush();
  const settings = new Set(['Auto', 'One fewer', 'Manual', '30 seconds', 'Unlimited', 'Close']);
  expect(new Set(Object.keys(menu()))).toEqual(settings);
  control('One fewer');
  expect(t.play.auction.fewer).toBe(true);
  control('Manual');
  expect(t.play.auction.count).toBe(0);
  expect(new Set(Object.keys(menu()))).toEqual(settings);
  control('Auto');
  expect(t.play.auction.fewer).toBeFalsy();
  expect(t.play.auction.count).toBeUndefined();
});

test('a prepared card has no corrections until bidding starts', () => {
  t.lot.destruct();
  t.card(-21.36);
  t.decks.phase(t.play);
  expect(t.bidClick('Lay out cards', 'White')).toBe(true);
  expect(t.play.auction.prepared).toBe(t.play.phaseStep);
  expect(menu()).not.toHaveProperty('Restart this lot');
  expect(menu()).not.toHaveProperty('Skip bidder');
  expect(t.bidClick('Start bidding', 'White')).toBe(true);
  expect(menu()).toHaveProperty('Skip bidder');
});

test('a replacement player cannot inherit an open panel', () => {
  t.g.Player.White.host = false;
  t.g.Player.White.seated = true;
  t.g.Player.White.steam_id = '123';
  const stale = menu()['Pause bidding']!;
  t.g.Player.White.steam_id = '456';
  stale('White');
  expect(t.play.bidder.paused).toBeFalsy();
  control('Pause bidding');
  expect(t.play.bidder.paused).toBe(true);
});

test('the dialog expires on a handoff and survives a host change', () => {
  const bid = t.play.bidder;
  const stale = menu()['Pause bidding']!;
  t.decks.tick(t.play, 30);
  expect(t.s.ui.xml).not.toContain('bidOptions_');
  stale('White');
  expect(bid.turn).toBe(2);
  expect(bid.paused).toBeFalsy();
  const pause = menu()['Pause bidding']!;
  t.g.Player.White.host = false;
  pause('White');
  expect(bid.paused).toBe(true);
});

test('a pause blocks bids and the clock across a reload', () => {
  t.decks.tick(t.play, 9);
  t.setBid('White', 3);
  control('Pause bidding');
  t.reload();
  t.decks.tick(t.play, 50);
  t.setBid('White', 9);
  t.finishBid('White');
  const bid = t.play.bidder;
  expect([bid.amount, bid.turn, bid.seconds]).toEqual([3, 1, 21]);
  expect(t.s.find('dz:auction:face').xml).toContain('Paused');
  control('Resume bidding');
  t.decks.tick(t.play, 21);
  expect([bid.amount, bid.turn, bid.seconds]).toEqual([3, 2, 30]);
});

test('a flip while paused defers the draft until resume', () => {
  t.spiceCases(9);
  t.reload();
  t.decks.tick(t.play, 9);
  t.setBid('White', 3);
  control('Pause bidding');
  t.s.flip(t.s.find('dz:faction:1'));
  t.reload();
  const bid = t.play.bidder;
  expect([bid.turn, bid.seconds, bid.paused]).toEqual([1, 21, true]);
  expect(bid.start).toBeDefined();
  const events = t.play.auction.history[0].events;
  expect(Object.keys(events ?? {})).toHaveLength(0);
  control('Resume bidding');
  expect([bid.turn, bid.seconds, bid.high]).toEqual([2, 30, 1]);
  const after = t.play.auction.history[0].events;
  expect(after).toHaveLength(1);
  expect(after[0].amount).toBe(3);
});

test('the last challenger fills while paused', () => {
  t.setBid('White', 5);
  control('Pause bidding');
  for (let i = 1; i <= 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  const bid = t.play.bidder;
  expect([bid.turn, bid.paused]).toEqual([1, true]);
  expect(bid.start.solo).toBeFalsy();
  const history = t.play.auction.history[0];
  expect(history.winner).toBeFalsy();
  expect(Object.keys(history.events ?? {})).toHaveLength(0);
  control('Resume bidding');
  expect(bid.turn).toBeUndefined();
  expect([history.winner, history.amount]).toEqual([1, 5]);
});

test('the host can correct a full seat during a pause', () => {
  control('Pause bidding');
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush();
  const bid = t.play.bidder;
  expect([bid.turn, bid.paused]).toEqual([1, true]);
  control('Skip bidder');
  expect([bid.turn, bid.paused]).toEqual([2, true]);
  expect(t.play.auction.history[0].events[0].kind).toBe('skip');
  control('Resume bidding');
  expect(bid.turn).toBe(2);
  expect(bid.paused).toBeFalsy();
});

test('back reopens an opportunity and skip keeps the high bid', () => {
  t.finishBid('White');
  control('Back one bidder');
  const bid = t.play.bidder;
  expect(bid.turn).toBe(1);
  expect(bid.passed?.['1']).toBeFalsy();
  t.setBid('White', 4);
  control('Accept this bid');
  expect([bid.turn, bid.high, bid.amount]).toEqual([2, 1, 4]);
  control('Back one bidder');
  expect([bid.turn, bid.high, bid.amount]).toEqual([2, 1, 4]);
  control('Skip bidder');
  expect(bid.turn).toBeUndefined();
  expect([bid.high, bid.amount]).toEqual([1, 4]);
  const events = t.play.auction.history[0].events as { kind: string }[];
  expect(events.map((row) => row.kind)).toEqual(['pass', 'back', 'bid', 'skip']);
});

test('confirm settles without taking or paying', () => {
  t.setBid('White', 7);
  expect(menu()).not.toHaveProperty('End bidding without a sale');
  control('Confirm winner', 'Red');
  expect(t.play.bidder.turn).toBeUndefined();
  expect(t.play.bidder.high).toBe(1);
  expect(menu()).not.toHaveProperty('Confirm winner');
  expect(t.play.auction.history[0].events[0].amount).toBe(7);
  expect(t.play.auction.payment).toBeUndefined();
  expect(t.calls).toHaveLength(0);
  t.finishBid('White');
  expect(t.calls).toHaveLength(1);
});

test('back skips full and flipped seats in storm order', () => {
  t.script.seats = ['White', 'Red', 'Orange', 'Green', 'Blue'];
  t.play.count = 5;
  for (let seat = 3; seat <= 5; seat += 1) {
    t.play.tanks[seat - 1] = { seat, name: 'Faction ' + seat };
  }
  t.reload();
  const sectors = t.ring.sectors() as number[];
  for (let seat = 1; seat <= 5; seat += 1) {
    sectors[seat - 1] = 5 - seat;
  }
  t.g.Player.Orange.seated = true;
  t.g.Player.Green.seated = true;
  t.setBid('White', 5);
  t.finishBid('White');
  t.finishBid('Red');
  t.finishBid('Orange');
  t.finishBid('Green');
  expect(t.play.bidder.turn).toBe(5);
  t.s.spawnObjectData({
    data: { Name: 'Custom_Tile', GMNotes: 'dz:faction:4', Transform: { posX: 16, posY: 1, posZ: 1, rotZ: 180 } },
  });
  t.g.Player.Orange.getHandCount = () => 1;
  const hand = [t.card(30), t.card(30), t.card(30), t.card(30)];
  t.g.Player.Orange.getHandObjects = () => hand;
  control('Back one bidder');
  const bid = t.play.bidder;
  expect([bid.turn, bid.high, bid.amount]).toEqual([2, 1, 5]);
  expect(bid.passed['2']).toBeFalsy();
  expect(bid.passed['3']).toBeTruthy();
  expect(bid.passed['4']).toBeTruthy();
});

test('restarting the same card keeps preceding lots and ignores a stale menu', () => {
  t.card(-21.36);
  t.win('White');
  t.finishBid('White');
  const bid = t.play.bidder;
  const stale = menu()['End bidding without a sale']!;
  t.setBid('Red', 3);
  stale('White');
  expect(bid.amount).toBe(3);
  control('Restart this lot');
  const next = t.play.bidder;
  expect([next.lot, next.opener, next.turn, next.amount]).toEqual([bid.lot, 2, 2, 0]);
  const history = t.play.auction.history;
  expect([history[0].winner, history[1].restarted, history[2].number]).toEqual([1, true, 2]);
  stale('White');
  expect(next.turn).toBe(2);
});

test('a paid sale cannot be restarted with an old menu', () => {
  t.sale();
  const restart = menu()['Restart this lot']!;
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  expect(t.play.auction.payment).toBeDefined();
  restart('White');
  expect(t.play.bidder.turn).toBeUndefined();
  expect(t.play.bidder.amount).toBe(3);
});

test('ending unbid returns the queue in order', () => {
  t.s.uninstall();
  const o = createOrderTable();
  t = o.t;
  o.open(8, 4);
  control('End bidding without a sale');
  o.expectReturned();
  expect(t.play.auction.history.at(-1).unsold).toBeTruthy();
});
