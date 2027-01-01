/* Ported from test-award-rounds.py: bidding eligibility and switching between automatic and manual rounds. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable, expectBalances } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

test('the opener cannot bid before the host starts', () => {
  const oldRaise = t.bidButton('+');
  expect(oldRaise).toBeDefined();
  const turns = t.prepareTurns();
  turns.enter(1);
  expect(t.bidClick('Lay out cards', 'White')).toBe(true);
  expect(t.play.auction.prepared).toBe(t.play.phaseStep);
  const opener = t.play.bidder.opener as number;
  const color = opener === 1 ? 'White' : 'Red';
  t.decks.choose(t.play, color, oldRaise);
  expect(t.setBid(color, 7)).toBe(false);
  expect(t.bidClick('+', color)).toBe(false);
  expect([t.play.bidder.turn, t.play.bidder.amount]).toEqual([opener, 0]);
  expect(t.bidClick('Start bidding', 'White')).toBe(true);
  expect(t.setBid(color, 7)).toBe(true);
  expect(t.play.bidder.amount).toBe(7);
});

test('entering bidding again leaves the draw until the host lays out cards', () => {
  const turns = t.prepareTurns();
  for (const step of [1, 3]) {
    turns.enter(step);
    expect(turns.draw.getPosition().z).toBe(3.34);
    t.dealLots();
    expect(turns.draw.getPosition().z).toBe(0);
    turns.draw.destruct();
    turns.refill();
    turns.enter(step + 1);
  }
  t.reload();
  for (const step of [3, 2, 1, 2, 3]) {
    turns.enter(step);
    expect(turns.draw.getPosition().z).toBe(3.34);
  }
  t.dealLots();
  expect(turns.draw.getPosition().z).toBe(0);
  turns.draw.destruct();
  turns.refill();
  turns.enter(4);
  turns.enter(5);
  expect(turns.draw.getPosition().z).toBe(3.34);
  t.dealLots();
  expect(turns.draw.getPosition().z).toBe(0);
});

test('the host can start an earlier round after skipping it', () => {
  const turns = t.prepareTurns();
  turns.enter(1);
  turns.enter(2);
  turns.enter(3);
  expect(turns.draw.getPosition().z).toBe(3.34);
  t.dealLots();
  expect(turns.draw.getPosition().z).toBe(0);
  turns.draw.destruct();
  turns.refill();
  t.reload();
  turns.enter(2);
  turns.enter(1);
  expect(turns.draw.getPosition().z).toBe(3.34);
  t.dealLots();
  expect(turns.draw.getPosition().z).toBe(0);
});

test('a legacy round waits for the host', () => {
  const turns = t.prepareTurns();
  t.play.auction.round = 1;
  t.reload();
  turns.enter(1);
  expect(turns.draw.getPosition().z).toBe(3.34);
  t.dealLots();
  expect(turns.draw.getPosition().z).toBe(0);
  turns.draw.destruct();
  turns.refill();
  turns.enter(2);
  turns.enter(3);
  expect(turns.draw.getPosition().z).toBe(3.34);
});

test('cards in the current well do not start or end a manual auction', () => {
  t.spiceCases(9);
  t.reload();
  expect(t.bidOption('Manual', 'White')).toBe(true);
  expect(t.play.bidder).toBeUndefined();
  expect(t.bidButton('Start bidding')).toBeUndefined();
  const waiting = t.card(-21.36);
  t.lot.setPosition([30, 2, 20]);
  t.decks.drop(t.lot, t.play, 'White');
  t.s.flush();
  expect(t.play.bidder).toBeUndefined();
  expect(waiting.getPosition().x).toBe(-21.36);
  expect(t.clickOpener('Blue', 'White')).toBe(true);
  expect(t.play.bidder.turn).toBe(2);
  waiting.setPosition([-19.03, 1, 0]);
  t.decks.drop(waiting, t.play, 'Red');
  t.s.flush();
  expect(t.play.bidder.turn).toBe(2);
  expect(t.bidButton('Pass')).toBeDefined();
  expect(t.bidButton('Start bidding')).toBeUndefined();
  expect(t.setBid('Red', 4)).toBe(true);
  waiting.setPosition([-19.03, 1, 3.34]);
  t.decks.drop(waiting, t.play, 'Red');
  t.s.flush();
  expect(t.play.bidder.turn).toBe(2);
  expect(t.play.bidder.amount).toBe(4);
  expect(t.bidButton('Confirm')).toBeDefined();
  expect(t.calls).toHaveLength(0);
  expect(waiting.getPosition().z).toBe(3.34);
});

test('a manual winner pays and the next opener starts without dealing', () => {
  t.spiceCases(9);
  const waiting = t.pair();
  expect(t.bidOption('Manual', 'White')).toBe(true);
  expect(t.clickOpener('Amber', 'White')).toBe(true);
  t.win('White', 3);
  expect(t.bidButton('Take')).toBeUndefined();
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  expect(t.bidButton('Pay')).toBeUndefined();
  expect(t.bidButton('Take')).toBeUndefined();
  expect(t.clickOpener('Blue', 'White')).toBe(true);
  expect(t.play.bidder.turn).toBe(2);
  expect(t.play.bidder.amount).toBe(0);
  expect(t.calls).toHaveLength(0);
  expect(t.hands.White).toHaveLength(0);
  expect(t.hands.Red).toHaveLength(0);
  expect(waiting.getQuantity()).toBe(2);
  expect(waiting.getPosition().x).toBe(-21.36);
  expect(t.lot.getPosition().x).toBe(-19.03);
  expect(t.lot.getPosition().z).toBe(0);
  expectBalances(t, 6, 6, 20, { 'Spice from Amber\nTurn 1 · Bidding · Lot 2': 3 });
});

test('a guest can cancel a pending offer and resume', () => {
  const waiting = t.card(-21.36);
  t.lot.setPosition([30, 2, 20]);
  t.decks.drop(t.lot, t.play, 'White');
  expect(t.bidOption('Manual', 'Red', 0)).toBe(true);
  expect(t.play.auction.current).toBeFalsy();
  expect(t.play.auction.count).toBe(0);
  expect(t.bidOption('Auto', 'Red')).toBe(true);
  expect(t.play.auction.count).toBeFalsy();
  expect(waiting.getPosition().x).toBe(-21.36);
  t.dealLots();
  expect(waiting.getPosition().x).toBe(-19.03);
  expect(t.play.bidder.lot).toBe(waiting.getGUID());
});

test('manual mode can be switched back with no eligible factions', () => {
  t.spiceCases(9);
  t.s.find('dz:faction:1').is_face_down = true;
  t.s.find('dz:faction:2').is_face_down = true;
  t.reload();
  expect(t.play.auction.count).toBeFalsy();
  expect(t.play.bidder.turn).toBeFalsy();
  expect(t.bidOption('Manual', 'White')).toBe(true);
  expect(t.play.auction.count).toBe(0);
  expect(t.play.bidder).toBeUndefined();
  expect(t.bidOption('Auto', 'White')).toBe(true);
  expect(t.play.auction.count).toBeFalsy();
  expect(t.play.bidder.turn).toBeFalsy();
});

test('automatic deals leave the faction reserve alone', () => {
  t.lot.destruct();
  const reserve = t.pair();
  reserve.setPosition([-21.51, 1, -3.49]);
  t.decks.drop(reserve, t.play, 'Red');
  const untouched = () => {
    const p = reserve.getPosition();
    expect(reserve.isDestroyed()).toBe(false);
    expect(reserve.getQuantity()).toBe(2);
    expect([p.x, p.z]).toEqual([-21.36, -3.34]);
    expect(reserve.is_face_down).toBe(true);
  };
  t.decks.phase(t.play);
  t.dealLots();
  expect(t.play.auction.current).toBeFalsy();
  untouched();
  const draw = t.pair();
  draw.setPosition([-19.03, 1, 3.34]);
  t.decks.phase(t.play);
  t.s.flush();
  t.dealLots();
  expect(draw.isDestroyed()).toBe(true);
  expect(t.play.auction.current).toBe(t.pile.second!.getGUID());
  for (const next of [t.pile.second!, t.pile.last!]) {
    expect(t.play.auction.current).toBe(next.getGUID());
    next.setPosition([30, 2, 20]);
    t.decks.drop(next, t.play, 'White');
    t.s.flush();
  }
  expect(t.play.auction.current).toBeFalsy();
  untouched();
});
