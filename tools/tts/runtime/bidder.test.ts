import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createBidder } from './bidder';
import { createBidHandoff } from './bidHandoff';
import type { BidTable } from './bidRound';
import { change, createBidRound, open } from './bidRound';
import type { SettlementServices } from './bidSettlement';
import { createBidSettlement } from './bidSettlement';
import { createTurnOrder } from './turnOrder';

const seats = () => ['White', 'Red', 'Teal'] as const;
const { nextSeat } = createTurnOrder({ sectors: () => [2, 1, 0], initial: (seat) => 3 - seat });

function table(): BidTable {
  return {
    count: 3,
    storm: 3,
    phaseStep: 0,
    auction: { current: 'lot' },
    tanks: seats().map((name, index) => ({ name, seat: index + 1 })),
    bidder: open('lot', 1),
  };
}

function controls() {
  return createBidder({
    nextSeat,
    seats,
    auction: vi.fn(),
    viewer: () => true,
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
  });
}

afterEach(() => vi.unstubAllGlobals());

test('a late timeout cannot make the seat that inherited the turn pass', () => {
  const play = table();
  const bidder = controls();
  bidder.sync(play, { 2: {}, 3: {} }, 'timeout', 'White');
  expect(play.bidder).toMatchObject({ turn: 2, passed: {} });
  expect(play.auction.history?.[0].events).toEqual([]);
});

test('back preserves an edited bid and gives a previous passer another turn', () => {
  const play = table();
  const bid = open('lot', 3);
  bid.passed = { '1': true, '2': true };
  change(bid, 3);
  const { event } = createBidRound(nextSeat).moderate(play, bid, { 1: {}, 2: {}, 3: {} }, 'back', 'Red');
  expect(event).toEqual({ kind: 'bid', amount: 3, seat: 3 });
  expect(bid).toMatchObject({ turn: 2, high: 3, amount: 3, offers: { '3': 3 }, passed: {} });
});

test('an old receipt without a recorded sale leaves the price unknown on reload', () => {
  const play = table();
  play.auction.payment = { step: 0, lot: 'lot' };
  play.bidder = undefined;
  controls().sync(play, { 1: {}, 2: {} });
  expect(play.bidder).toEqual({ lot: 'lot', seconds: 30 });
});

test('a late delivery belongs to its original receipt even after the next manual sale', () => {
  const play = table();
  const auction = vi.fn<SettlementServices['auction']>(() => 'Red');
  const update = vi.fn();
  const settlement = createBidSettlement({ seats, viewer: () => 'helper', auction });
  const first = { lot: 'lot', high: 2, amount: 8 };
  play.bidder = first;
  settlement.select(play, first, 'Teal', undefined, {});
  settlement.select(play, first, 'Teal', 0, {}, update);
  const receipt = play.auction.payment;
  expect(settlement.paymentStatus(play, first)).toBe('Paying');
  const later = { lot: 'manual:1', high: 1, amount: 4, manualStep: 0 };
  play.bidder = later;
  play.auction.current = later.lot;
  settlement.manual(play, 'White');
  auction.mock.calls[0][4](8, 'the bank');
  expect(receipt?.recipient).toBe('the bank');
  expect(settlement.paymentStatus(play, later)).toBe('Check payment');
  expect(update).not.toHaveBeenCalled();
});

test('a pending hotseat retry reads the current turn even when the previous seat has reconnected', () => {
  const play = table();
  const players = { White: { seated: false }, Red: { seated: true, host: true }, Teal: { seated: true } };
  const turns = { enable: true, turn_color: 'Red' };
  vi.stubGlobal('Player', players);
  vi.stubGlobal('Turns', turns);
  const { handoff } = createBidHandoff(seats);
  handoff(play);
  players.White.seated = true;
  play.bidder = open('lot', 3);
  handoff(play, false, 0.25);
  expect(turns.turn_color).toBe('Red');
  handoff(play, false, 0.25);
  expect(turns.turn_color).toBe('Teal');
});
