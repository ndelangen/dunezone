/* Ported from test-bid-manual.py: card-free auctions through the real seat, dial and phase callbacks. */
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

const noFace = () => expect(() => t.s.find('dz:auction:face')).toThrow();

function outside() {
  t.play.phases = [{ id: 'bidding' }, { id: 'revival' }, { id: 'battle' }];
  t.play.phaseStep = 1;
  t.decks.phase(t.play);
  t.s.flush();
  noFace();
}

test('only bidding shows totals and full hands can join other auctions', () => {
  outside();
  t.spiceCases(9);
  t.receive(t.card(30), 'White');
  t.receive(t.card(32), 'White');
  t.s.find('dz:faction:1').is_face_down = true;
  t.decks.openBidder(t.play, 'Red');
  t.s.flush();
  expect(t.play.phaseStep).toBe(1);
  expect(t.play.bidder).toBeUndefined();
  expect(t.s.find('dz:bay:tray:reserve').xml).toBe('');
  expect(t.clickOpener('Amber', 'Red')).toBe(true);
  expect(t.play.bidder.turn).toBe(1);
  expect(t.s.find('dz:faction:1').is_face_down).toBe(true);
  expect(t.bidClick('History', 'White')).toBe(true);
  expect(t.s.ui.xml).toContain('bidJournal_White');
  t.g.bidHistory(t.g.Player.White, '-1', 'journal_White_close');
  expect(t.bidClick('Close', 'Red')).toBe(true);
  expect(t.play.phaseStep).toBe(1);
  expect(t.play.bidder).toBeUndefined();
  noFace();
  expect(t.lot.getPosition().x).toBe(-19.03);
  expect(t.calls).toHaveLength(0);
  t.play.phaseStep = 3;
  t.decks.phase(t.play);
  t.s.flush();
  expect(t.s.find('dz:bay:tray:reserve').xml).toContain('bidHeld1');
  expect(t.play.bidder.turn).toBe(2);
  expect(t.bidButton('Close')).toBeUndefined();
});

test('repeat rounds without cards or deck actions', () => {
  outside();
  t.lot.destruct();
  t.decks.openBidder(t.play, 'White');
  t.s.flush();
  expect(t.bidButton('Start bidding')).toBeUndefined();
  expect(t.bidButton('Lay out cards')).toBeUndefined();
  expect(t.bidOption('Auto')).toBe(false);
  expect(t.bidOption('Close')).toBe(true);
  expect(t.clickOpener('Blue', 'Red')).toBe(true);
  expect(t.bidClick('Pass', 'White')).toBe(true);
  expect(t.bidClick('Pass', 'Red')).toBe(true);
  expect(t.play.bidder).toBeUndefined();
  expect(t.play.auction.history[0].unsold).toBeTruthy();
  expect(t.clickOpener('Amber')).toBe(true);
  t.win('White', 3);
  expect(t.bidButton('Take')).toBeUndefined();
  expect(t.bidButton('Pay')).toBeDefined();
  expect(t.clickOpener('Blue')).toBe(true);
  expect(t.play.bidder.turn).toBe(2);
  expect(t.play.bidder.amount).toBe(0);
  expect(t.play.auction.history).toHaveLength(3);
  expect(t.play.auction.history[1].winner).toBe(1);
  expect(t.play.phaseStep).toBe(1);
  expect(t.calls).toHaveLength(0);
});

test('setup prompts keep the screen until play starts', () => {
  outside();
  t.play.opening = { steps: [{ kind: 'prediction' }], index: 1 };
  t.decks.openBidder(t.play, 'White');
  expect(t.play.auction.standalone).toBeFalsy();
  t.play.opening.index = 2;
  t.decks.openBidder(t.play, 'White');
  expect(t.play.auction.standalone).toBeTruthy();
});

test('control returns to the auctioneer after everyone passes, then the turn is restored', () => {
  outside();
  t.g.Turns = { enable: true, turn_color: 'Red' };
  t.decks.openBidder(t.play, 'White');
  t.s.flush();
  expect(t.clickOpener('Amber')).toBe(true);
  expect(t.bidClick('Pass', 'White')).toBe(true);
  expect(t.g.Turns.turn_color).toBe('Red');
  expect(t.bidClick('Pass', 'Red')).toBe(true);
  expect(t.g.Turns.turn_color).toBe('White');
  expect(t.bidClick('Close')).toBe(true);
  expect(t.g.Turns.turn_color).toBe('Red');
});

test('the picker keeps the current hotseat host', () => {
  t.g.Player.Red.host = true;
  t.g.Turns = { enable: true, turn_color: 'Red' };
  expect(t.bidOption('Manual', 'Red')).toBe(true);
  expect(t.play.bidder).toBeUndefined();
  expect(t.g.Turns.turn_color).toBe('Red');
});

test('unrelated payments are ignored and transfers finish before closing', () => {
  outside();
  t.spiceCases(9);
  t.decks.openBidder(t.play, 'White');
  t.s.flush();
  expect(t.clickOpener('Amber')).toBe(true);
  t.win('White', 3);
  t.decks.manualPayment(t.play, 'White');
  t.s.flush();
  expect(t.bidButton('Pay')).toBeDefined();
  expect(t.payBid('Pay Blue', 'White', 0)).toBe(true);
  expect(t.bidClick('Close', 'White', 0)).toBe(true);
  expect(t.play.auction.standalone).toBeTruthy();
  t.s.flush();
  expect(t.bidClick('Close')).toBe(true);
  expect(t.play.auction.standalone).toBeFalsy();
  expectBalances(t, 6, 6, 20, { 'Spice from Amber\nTurn 1 · Revival · Lot 1': 3 });
});

test('switching back to auto preserves the unstarted deal', () => {
  const turns = t.prepareTurns();
  turns.enter(1);
  expect(t.bidClick('Lay out cards')).toBe(true);
  const preview = t.play.auction.preparedLot;
  expect(preview).toBeTruthy();
  expect(t.bidOption('Manual')).toBe(true);
  expect(t.play.bidder).toBeUndefined();
  expect(t.bidOption('Auto')).toBe(true);
  expect(t.play.auction.preparedLot).toBe(preview);
  expect(t.bidButton('Start bidding')).toBeDefined();
});

test('a standalone auction survives a reload and ends on a phase change', () => {
  outside();
  t.play.auction.count = 3;
  t.decks.openBidder(t.play, 'White');
  t.s.flush();
  expect(t.bidOption('Unlimited')).toBe(true);
  expect(t.clickOpener('Blue')).toBe(true);
  expect(t.bidClick('+', 'Red')).toBe(true);
  t.decks.openBidder(t.play, 'Red');
  expect(t.play.auction.standalone.owner).toBe('White');
  t.reload();
  expect(t.play.bidder.amount).toBe(1);
  expect(t.play.bidder.turn).toBe(2);
  expect(t.s.find('dz:bay:tray:reserve').xml).toBe('');
  expect(t.bidButton('Take')).toBeUndefined();
  const stale = t.bidButton('Confirm');
  expect(stale).toBeDefined();
  t.play.phaseStep = 2;
  t.decks.phase(t.play);
  t.s.flush();
  t.decks.choose(t.play, 'Red', stale);
  expect(t.play.auction.standalone).toBeFalsy();
  expect(t.play.bidder).toBeUndefined();
  noFace();
  expect(t.play.auction.count).toBe(3);
  expect(t.play.auction.untimed).toBeFalsy();
});

test('another player can close an active standalone bidder', () => {
  outside();
  t.decks.openBidder(t.play, 'White');
  t.s.flush();
  expect(t.clickOpener('Amber', 'Red')).toBe(true);
  expect(t.bidClick('+', 'Red')).toBe(true);
  expect(t.play.bidder.high).toBe(1);
  expect(t.bidClick('Close', 'Red')).toBe(true);
  expect(t.play.auction.standalone).toBeFalsy();
  expect(t.play.bidder).toBeUndefined();
  noFace();
});

test('the manual picker at load with stacks in both slots', () => {
  t.lot.destruct();
  const stack = t.pair();
  stack.setPosition([-19.03, 1, 0]);
  const loose = t.card(-21.36);
  t.play.auction.count = 0;
  t.play.bidder = undefined;
  t.play.auction.current = undefined;
  t.reload();
  expect(t.play.bidder).toBeUndefined();
  expect(t.clickOpener('Blue')).toBe(true);
  t.win('Red', 4);
  expect(t.play.bidder.amount).toBe(4);
  expect(t.clickOpener('Amber')).toBe(true);
  expect(stack.getQuantity()).toBe(2);
  expect(stack.getPosition().x).toBe(-19.03);
  expect(loose.getPosition().x).toBe(-21.36);
  expect(t.calls).toHaveLength(0);
});
