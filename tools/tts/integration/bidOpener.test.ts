/* Ported from test-bid-opener.py: choosing an opening faction through the auction's crest row. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { AMBER_BID, createAuctionTable, expectBalances, parseXml } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
  t.pair();
});

afterEach(() => {
  t.s.uninstall();
});

function crest(name: string) {
  const face = t.s.find('dz:auction:face');
  const button = [...parseXml(face.xml).querySelectorAll('*')].find(
    (node) => node.getAttribute('tooltip') === `Start bid at ${name}`
  );
  expect(button, face.xml).toBeDefined();
  expect(button!.getAttribute('onClick')).toBe('Global/bidChoice');
  return button!.getAttribute('id');
}

function click(button: string | null | undefined, color = 'White') {
  if (!button) {
    throw new Error('The bid control has no action ID.');
  }
  t.g.bidChoice(t.g.Player[color], '-1', button);
  t.s.flush();
}

function expectOpener(seat: number) {
  const { play } = t;
  expect([play.bidder.opener, play.bidder.turn]).toEqual([seat, seat]);
  expect(play.auction.nextOpener).toBeUndefined();
  expect(play.auction.history.at(-1).opener).toBe(seat);
}

test('the winner can choose once and natural order resumes on the following lot', () => {
  t.win('Red', 4);
  click(crest('Amber'), 'Red');
  expect(t.s.find('dz:auction:face').xml).toContain('>Start bid at Amber</Text>');
  const { play } = t;
  expect(play.auction.nextOpener.seat).toBe(1);
  expect([play.bidder.high, play.bidder.amount, play.bidder.turn]).toEqual([2, 4, undefined]);
  expect(t.calls).toHaveLength(0);
  t.finishBid('Red');
  expect(play.bidder.lot).toBe(t.pile.second!.getGUID());
  expectOpener(1);
  t.win('White');
  t.finishBid('White');
  expect(play.bidder.lot).toBe(t.pile.last!.getGUID());
  expectOpener(2);
  t.win('Red');
  expect(t.s.find('dz:auction:face').xml).not.toContain('Start bid at');
});

test('choosing preserves the payment picker and the choice survives a reload', () => {
  t.sale('White');
  expect(t.bidClick('Pay', 'White')).toBe(true);
  click(crest('Amber'));
  const payment = t.payButton('Pay Blue');
  expect(payment).toBeDefined();
  click(payment);
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  t.reload();
  const { play } = t;
  expect(play.auction.nextOpener.seat).toBe(1);
  expect([play.auction.payment.winner, play.auction.payment.amount]).toEqual([1, 3]);
  expect([play.bidder.high, play.bidder.amount]).toEqual([1, 3]);
  t.finishBid('White');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  expect(t.calls).toHaveLength(1);
  expectOpener(1);
});

test('a reload during the take keeps the choice without replaying the deal', () => {
  t.win('Red');
  click(crest('Amber'), 'Red');
  t.finishBid('Red', 16);
  expect(t.play.auction.award).toBeDefined();
  expect(t.play.auction.nextOpener.seat).toBe(1);
  t.reload();
  expect(t.calls).toHaveLength(1);
  expect(t.play.bidder.lot).toBe(t.pile.second!.getGUID());
  expectOpener(1);
});

test('a guest can change the opener until the first pass', () => {
  const blue = crest('Blue');
  t.decks.tick(t.play, 12);
  click(blue, 'Red');
  expectOpener(2);
  expect(t.play.bidder.seconds).toBe(30);
  expect(t.play.auction.history).toHaveLength(1);
  const stale = crest('Amber');
  t.finishBid('Red');
  click(stale);
  expect(t.play.bidder.opener).toBe(2);
  expect(t.play.bidder.passed['2']).toBeTruthy();
});

test('a card under inspection cannot be redirected', () => {
  const blue = crest('Blue');
  t.lot.held_by_color = 'Red';
  t.lot.resting = false;
  t.lot.setPosition([30, 2, 20]);
  click(blue);
  expectOpener(1);
});

test('another player can choose the next opener but old clicks expire', () => {
  t.win('White');
  click(crest('Amber'), 'Red');
  expect(t.play.auction.nextOpener.seat).toBe(1);
  const stale = crest('Blue');
  t.finishBid('White', 1);
  expect(t.play.auction.award).toBeDefined();
  click(stale, 'Red');
  expectOpener(1);
  click(stale, 'Red');
  expectOpener(1);
});

test('no change during a live raise or while paused', () => {
  let stale = crest('Blue');
  expect(t.bidOption('Pause bidding')).toBe(true);
  click(stale);
  expectOpener(1);
  expect(t.bidOption('Resume bidding')).toBe(true);
  stale = crest('Blue');
  expect(t.setBid('White', 5)).toBe(true);
  click(stale);
  expectOpener(1);
  expect(t.play.bidder.amount).toBe(5);
});

test('a chosen winner taking their last slot is skipped', () => {
  t.win('White');
  click(crest('Amber'));
  t.receive(t.card(30), 'White');
  t.s.flush();
  const xml = t.s.find('dz:auction:face').xml;
  expect(xml).not.toContain('Start bid at Amber');
  expect(xml).toContain('>Start bid at Blue</Text>');
  t.finishBid('White');
  expect(t.hands.White).toHaveLength(2);
  expectOpener(2);
});

test('the choice is checked again if the faction flips down before the take', () => {
  t.spiceCases(9);
  t.win('Red');
  click(crest('Amber'));
  t.s.flip(t.s.find('dz:faction:1'));
  expect(t.s.find('dz:faction:1').is_face_down).toBe(true);
  t.finishBid('Red');
  expectOpener(2);
});

test('a restart and leaving the phase clear the queued opener', () => {
  t.win('White');
  click(crest('Amber'));
  expect(t.bidOption('Restart this lot')).toBe(true);
  expectOpener(1);
  t.win('White');
  click(crest('Amber'));
  expect(t.play.auction.nextOpener.seat).toBe(1);
  t.play.phases[0].id = 'battle';
  t.decks.phase(t.play);
  expect(t.play.auction.nextOpener).toBeUndefined();
});
