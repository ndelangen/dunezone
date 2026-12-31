import { afterEach, expect, test, vi } from 'vite-plus/test';

import { sync } from './bidHistory';
import type { PaymentPlay } from './paymentLabel';
import { createPaymentLabel } from './paymentLabel';

afterEach(() => {
  vi.unstubAllGlobals();
});

const label = createPaymentLabel(() => ['White', 'Red']);

function table() {
  const auction: NonNullable<PaymentPlay['auction']> = {};
  const play: PaymentPlay = {
    order: [
      { seat: 2, name: 'Emperor' },
      { seat: 1, name: 'Atreides' },
    ],
    phases: [
      { id: 'bidding', label: 'Bidding' },
      { id: 'battle', label: 'Battle' },
    ],
    phaseStep: 0,
    auction,
  };
  function open(lot: string, manualStep?: number) {
    auction.current = lot;
    const bid: NonNullable<PaymentPlay['bidder']> = { lot, opener: 1, turn: 1, manualStep };
    play.bidder = bid;
    sync(play, bid, undefined, true);
    return bid;
  }
  return { play, auction, open };
}

test('restarting and winning a bid leave the public card number intact', () => {
  const { play, open } = table();
  open('first');
  open('second');
  open('secret');
  const key = label.group(play, 1);
  const bid = open('secret');
  const expected = 'Spice from Atreides\nTurn 1 · Bidding · Card 3';
  expect(label.name(play, 1)).toBe(expected);
  expect(label.group(play, 1)).not.toBe(key);
  bid.turn = undefined;
  bid.high = 1;
  bid.amount = 8;
  sync(play, bid);
  expect(label.name(play, 1)).toBe(expected);
});

test('one pile per sender, card and bidder turn keeps the saved memo format', () => {
  const { play, open } = table();
  const bid = open('first');
  const key = label.group(play, 1);
  expect(key).toBe('1:0:0:0:1:1:0:1');
  expect(label.group(play, 1)).toBe(key);
  expect(label.group(play, 2)).not.toBe(key);
  bid.turn = 2;
  expect(label.group(play, 1)).not.toBe(key);
  bid.turn = 1;
  sync(play, bid, { kind: 'pass', seat: 2 });
  expect(label.group(play, 1)).toBe('1:0:0:0:1:1:1:1');
  open('second');
  expect(label.group(play, 1)).toBe('1:0:0:0:2:2:0:1');
  open('manual:14', 0);
  expect(label.group(play, 1)).toBe('1:0:0:0:3:3:0:1');
});

test('a preview at step zero and the gap between lots have no card number', () => {
  const { play, auction, open } = table();
  const bid = open('secret');
  const expected = 'Spice from Emperor\nTurn 1 · Bidding';
  auction.prepared = 0;
  expect(label.name(play, 2)).toBe(expected);
  auction.prepared = undefined;
  auction.current = 'next';
  expect(label.name(play, 2)).toBe(expected);
  auction.current = 'secret';
  bid.unsold = true;
  expect(label.name(play, 2)).toBe(expected);
  play.bidder = undefined;
  expect(label.name(play, 2)).toBe(expected);
});

test('manual auctions use the public lot number in the current phase', () => {
  const { play, auction, open } = table();
  open('first');
  open('manual:14', 0);
  expect(label.name(play, 1)).toBe('Spice from Atreides\nTurn 1 · Bidding · Lot 2');
  play.phaseStep = 3;
  auction.standalone = { step: 3 };
  open('manual:15', 3);
  expect(label.name(play, 1)).toBe('Spice from Atreides\nTurn 2 · Battle · Lot 1');
  auction.standalone = undefined;
  expect(label.name(play, 1)).toBe('Spice from Atreides\nTurn 2 · Battle');
});

test('a new turn or mismatched card ID drops the previous number', () => {
  const { play, auction, open } = table();
  open('first');
  play.phaseStep = 2;
  const expected = 'Spice from Atreides\nTurn 2 · Bidding';
  expect(label.name(play, 1)).toBe(expected);
  open('second');
  auction.lotGuid = 'first';
  expect(label.name(play, 1)).toBe(expected);
});

test('a custom phase keeps its own title even when it shares the bidding ID', () => {
  const { play, open } = table();
  open('first');
  play.phases = [{ id: 'bidding', before: 'bidding', label: ' [Private]\n<Audience> ' }];
  expect(label.name(play, 1)).toBe('Spice from Atreides\nTurn 1 · Private Audience');
});

test('setup and sudden death omit the turn number', () => {
  const { play } = table();
  play.opening = { steps: [{ title: 'Choose traitors' }], index: 1 };
  expect(label.name(play, 1)).toBe('Spice from Atreides\nSetup · Choose traitors');
  expect(label.group(play, 1)).toBe('1:0:1:0:0:0:0:');
  play.opening.index = 2;
  play.suddenDeath = true;
  play.phaseStep = 31;
  expect(label.name(play, 1)).toBe('Spice from Atreides\nSudden death · Battle');
});

test('missing names fall back to the current seating and missing phases omit the timestamp', () => {
  const { play } = table();
  play.phases = undefined;
  play.order = [{ seat: 1, name: '  [<>]\n ' }];
  let color: PlayerSeatColor = 'White';
  const receipts = createPaymentLabel(() => [color]);
  expect(receipts.name(play, 1)).toBe('Spice from White');
  color = 'Navy';
  expect(receipts.name(play, 1)).toBe('Spice from Navy');
  expect(label.faction(play)).toBe('the bank');
  expect(label.faction(play, 0)).toBe('the bank');
  expect(label.faction(play, 3)).toBe('Seat 3');
  play.order = [{ seat: 1, name: ' [Écaz] \t \x7f<Moritani>' }];
  expect(label.name(play, 1)).toBe('Spice from Écaz Moritani');
  play.order = undefined;
  play.tanks = [{ seat: 1, name: ' [Bene]\n<Gesserit> ' }];
  play.phases = [{ id: 'battle' }];
  expect(label.name(play, 1)).toBe('Spice from Bene Gesserit\nTurn 1 · Battle');
});

test('movement piles follow the next unfinished faction in ring order', () => {
  const { play } = table();
  vi.stubGlobal('Turns', { enable: true, turn_color: 'Navy' });
  play.paymentTurn = 5;
  play.battleSerial = 3;
  expect(label.group(play, 2)).toBe('2:0:0:3:0:0:5:Navy');
  play.phases = [{ id: 'shipment-and-movement' }];
  expect(label.name(play, 1)).toBe('Spice from Atreides\nTurn 1 · Shipment and movement');
  play.turns = { movement: true, sequence: [2, 1], done: [] };
  expect(label.group(play, 2)).toBe('2:0:0:3:0:0:0:1');
  play.turns.done.push(2);
  expect(label.group(play, 2)).toBe('2:0:0:3:0:0:1:2');
  play.turns.done.push(1);
  expect(label.group(play, 2)).toBe('2:0:0:3:0:0:2:Navy');
  vi.stubGlobal('Turns', { enable: false, turn_color: 'Navy' });
  expect(label.group(play, 2)).toBe('2:0:0:3:0:0:2:');
});
