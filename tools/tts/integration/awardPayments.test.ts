/* Ported from test-award-payments.py: payment, cancellation and pending receipts after a winning bid. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { AMBER_BID, BLUE_BID, createAuctionTable, expectBalances } from './auction';
import type { AuctionTable } from './auction';

const SECOND_LOT = 'Spice from Amber\nTurn 1 · Bidding · Card 2';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

const white = () => t.s.find('dz:faction:1');
const red = () => t.s.find('dz:faction:2');
const bank = () => t.s.find('dz:bank');

test('a paid sale survives manual mode and a reload', () => {
  t.sale();
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  expect(t.bidOption('Manual', 'White')).toBe(true);
  t.reload();
  expect(t.play.bidder).toBeUndefined();
  expect(t.bidOption('Auto', 'White')).toBe(true);
  expect(t.bidButton('Pay')).toBeUndefined();
  expect([t.play.bidder.high, t.play.bidder.amount]).toEqual([1, 3]);
  t.finishBid('Red');
  expect(t.calls).toHaveLength(1);
  expect(t.hands.Red).toHaveLength(0);
  expect(t.hands.White![0]!.getGUID()).toBe(t.lot.getGUID());
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('an old receipt without a winner never reopens bidding', () => {
  t.play.auction.payment = { lot: t.lot.getGUID(), step: 0 };
  t.play.bidder = undefined;
  t.reload();
  expect(t.play.bidder.turn).toBeUndefined();
  expect(t.play.bidder.high).toBeUndefined();
  expect(t.bidButton('Pay')).toBeUndefined();
  expect(t.bidButton('Take')).toBeUndefined();
  expect(t.calls).toHaveLength(0);
});

test('switching bidding modes during payment keeps the receipt', () => {
  t.sale();
  expect(t.payBid('Pay Blue', 'White', 0)).toBe(true);
  expect(t.bidOption('Manual', 'White', 0)).toBe(true);
  expect(t.bidOption('Auto', 'White', 0)).toBe(true);
  expect([t.play.bidder.high, t.play.bidder.amount]).toEqual([1, 3]);
  expect(t.bidButton('Pay')).toBeUndefined();
  t.s.flush();
  expect(t.play.auction.payment.recipient).toBe('Red');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('a paid recipient cannot be charged twice', () => {
  t.sale();
  expect(t.bidClick('Pay', 'White', 0)).toBe(true);
  const payee = t.payButton('Pay Blue');
  expect(payee).toBeDefined();
  t.decks.choose(t.play, 'White', payee);
  t.decks.choose(t.play, 'White', payee);
  t.s.flush();
  expect(t.play.auction.payment.recipient).toBe('Red');
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
  t.reload();
  expect(t.bidButton('Pay')).toBeUndefined();
  t.finishBid('White');
  expect(t.hands.White![0]!.getGUID()).toBe(t.lot.getGUID());
  expectBalances(t, 6, 6, 20, { [AMBER_BID]: 3 });
});

test('the next lot has its own price even for the same winner', () => {
  const waiting = t.card(-21.36);
  t.sale();
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 6, 6, 23);
  t.finishBid('White');
  t.win('White', 5);
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  expectBalances(t, 1, 6, 23, { [SECOND_LOT]: 5 });
  t.finishBid('White');
  expect(t.hands.White![1]!.getGUID()).toBe(waiting.getGUID());
});

test('a recipient can collect two bids in reverse order', () => {
  t.card(-21.36);
  t.sale();
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  t.finishBid('White');
  t.win('White', 5);
  expect(t.payBid('Pay Blue', 'White')).toBe(true);
  expectBalances(t, 1, 6, 20, { [AMBER_BID]: 3, [SECOND_LOT]: 5 });
  const first = t.s.find(AMBER_BID).getPosition();
  const second = t.s.find(SECOND_LOT).getPosition();
  expect(first.z).toBeGreaterThan(0);
  expect(second.z).toBeGreaterThan(0);
  expect([first.x, first.z]).not.toEqual([second.x, second.z]);
  t.s.dropOn(t.s.find(SECOND_LOT), red(), 'Red');
  expectBalances(t, 1, 11, 20, { [AMBER_BID]: 3 });
  t.s.dropOn(t.s.find(AMBER_BID), red(), 'Red');
  expectBalances(t, 1, 14);
});

test('a reload during the transfer keeps the receipt', () => {
  t.sale();
  expect(t.payBid('Pay Blue', 'White', 0)).toBe(true);
  t.reload();
  expect(t.play.auction.payment.amount).toBe(3);
  expect(t.play.auction.payment.recipient).toBeUndefined();
  expect(t.bidButton('Pay')).toBeUndefined();
  expect(bank().getQuantity()).toBe(20);
});

test('claiming without payment moves no spice', () => {
  t.sale();
  t.finishBid('White');
  expect(t.hands.White![0]!.getGUID()).toBe(t.lot.getGUID());
  expectBalances(t);
});

test('taking the card invalidates an open payment', () => {
  t.card(-21.36);
  t.sale();
  t.bidClick('Pay', 'White');
  const stale = t.payButton('Bank');
  expect(stale).toBeDefined();
  t.finishBid('White');
  t.decks.choose(t.play, 'White', stale);
  t.s.flush();
  expect(t.hands.White![0]!.getGUID()).toBe(t.lot.getGUID());
  expectBalances(t);
});

test("other players cannot pay or cancel a winner's choice", () => {
  t.sale('Red');
  t.bidClick('Pay', 'Red');
  const target = t.payButton('Bank');
  const cancel = t.payButton('Cancel');
  expect(target).toBeDefined();
  expect(cancel).toBeDefined();
  t.decks.choose(t.play, 'White', target);
  t.decks.choose(t.play, 'White', cancel);
  t.s.flush();
  expectBalances(t);
  t.decks.choose(t.play, 'Red', target);
  t.s.flush();
  expectBalances(t, 9, 3, 23);
});

test.each(['disconnect', 'late roster update'])('the next player must reopen Pay after a %s', (event) => {
  t.sale('Red');
  t.bidClick('Pay', 'Red');
  const stale = t.payButton('Bank');
  expect(stale).toBeDefined();
  if (event === 'disconnect') {
    t.g.Player.Red.seated = false;
    t.g.onPlayerDisconnect(t.g.Player.Red);
    t.g.Player.Red.seated = true;
    t.g.onPlayerChangeColor('Red');
  } else {
    t.g.onPlayerChangeColor('Grey');
    t.s.runTable();
    t.g.Player.Red.seated = false;
    t.g.onPlayerChangeColor('Red');
    t.s.runTable();
    t.g.Player.Red.seated = true;
    expect(t.payButton('Bank')).toBeUndefined();
  }
  t.decks.choose(t.play, 'Red', stale);
  t.s.flush();
  expectBalances(t);
  expect(t.payBid('Bank', 'Red')).toBe(true);
  expectBalances(t, 9, 3, 23);
});

test('a save does not authorize an unfinished payment', () => {
  t.sale('Red');
  t.bidClick('Pay', 'Red');
  const stale = t.payButton('Bank');
  expect(stale).toBeDefined();
  t.reload();
  t.decks.choose(t.play, 'Red', stale);
  t.s.flush();
  expectBalances(t);
  expect(t.payBid('Pay Amber', 'Red')).toBe(true);
  expectBalances(t, 9, 3, 20, { [BLUE_BID]: 3 });
});

test('cancel keeps the sale available', () => {
  t.sale();
  expect(t.payBid('Cancel', 'White')).toBe(true);
  expect(t.play.auction.payment).toBeUndefined();
  expectBalances(t);
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 6, 6, 23);
});

test.each(['Bank', 'Pay Blue'])("a helper gets a private failure notice without the winner's balance (%s)", (payee) => {
  t.sale('White', 2);
  const before = t.s.messages.private.length;
  expect(t.payBid(payee, 'Red')).toBe(true);
  const notices = Object.fromEntries(t.s.messages.private.slice(before).map(({ message, color }) => [color, message]));
  expect(notices.Red).toBe('Payment failed. No spice moved.');
  expect(notices.White).toBe("There isn't enough loose spice in that case.");
  expect(t.play.auction.payment).toBeUndefined();
  expectBalances(t, 2);
});

test('insufficient spice can be paid after receiving funds', () => {
  t.sale('White', 2);
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 2);
  expect(t.g.onObjectNumberTyped(red(), 'Red', 1)).toBe(true);
  t.s.dropOn(red(), white(), 'Red');
  expectBalances(t, 2, 5, 20, { [BLUE_BID]: 1 });
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 2, 5, 20, { [BLUE_BID]: 1 });
  t.s.dropOn(t.s.find(BLUE_BID), white());
  expectBalances(t, 3, 5);
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 0, 5, 23);
});

test('a disconnect clears an order from the previous winner', () => {
  t.sale('Red');
  expect(t.g.onObjectNumberTyped(red(), 'Red', 3)).toBe(true);
  t.g.onPlayerDisconnect(t.g.Player.Red);
  t.s.dropOn(red(), bank(), 'Red');
  expectBalances(t);
});

test('a split payment by crest blocks the full price', () => {
  t.sale();
  expect(t.g.onObjectNumberTyped(white(), 'White', 1)).toBe(true);
  t.payBid('Bank', 'White');
  expectBalances(t);
  t.s.dropOn(white(), red());
  expectBalances(t, 8, 6, 20, { [AMBER_BID]: 1 });
  t.reload();
  expect(t.play.auction.payment.amount).toBe(3);
  expect(t.play.auction.payment.recipient).toBeUndefined();
  expect(t.bidButton('Pay')).toBeUndefined();
  t.finishBid('White');
  expect(t.hands.White).toHaveLength(1);
  expectBalances(t, 8, 6, 20, { [AMBER_BID]: 1 });
});

test('an unfunded crest order leaves the winning price available', () => {
  t.sale();
  expect(t.g.onObjectNumberTyped(white(), 'White', 10)).toBe(true);
  t.s.dropOn(white(), red());
  expectBalances(t);
  expect(t.payBid('Bank', 'White')).toBe(true);
  expectBalances(t, 6, 6, 23);
});

const changes: [string, (table: AuctionTable) => void][] = [
  [
    'the lot is replaced',
    (table) => {
      table.lot.destruct();
      table.card(-19.03);
    },
  ],
  [
    'a player holds the lot',
    (table) => {
      table.lot.held_by_color = 'White';
    },
  ],
  ['the lot left its well', (table) => table.lot.setPosition([30, 2, 20])],
  [
    'the lot is face up',
    (table) => {
      table.lot.is_face_down = false;
    },
  ],
  ['a second card arrives', (table) => table.card(-19.03)],
];
test.each(changes)('a changed or held lot cannot be paid for (%s)', (_name, change) => {
  t.sale();
  t.bidClick('Pay', 'White');
  const target = t.payButton('Bank');
  expect(target).toBeDefined();
  change(t);
  t.decks.choose(t.play, 'White', target);
  t.s.flush();
  expectBalances(t);
  expect(t.calls).toHaveLength(0);
});
