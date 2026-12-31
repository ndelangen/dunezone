import { expect, test } from 'vite-plus/test';

import { bySeat, note, offerSlot, proposal, short, valid, waiting } from './swappingOffers';
import type { SwapState } from './swappingOffers';

function deal(): SwapState {
  return {
    picks: ['Atreides', 'Guild', 'Bene Gesserit', 'Fremen'].map((name) => ({ id: name + '-1', name })),
    offers: [],
  };
}

test('a saved offer requires both original variants and both seats still open', () => {
  const state = deal();
  const offer = proposal(state, 1, 4);
  expect(offer).toEqual({ origin: 1, target: 4, fromId: 'Atreides-1', toId: 'Fremen-1' });
  expect(valid(state, offer)).toBe(true);
  expect(valid(state, proposal(state, 1, 1))).toBe(false);
  expect(valid(state, { ...offer, target: 5 })).toBe(false);
  expect(valid(state, { ...offer, fromId: 'Atreides-2' })).toBe(false);
  expect(valid(state, { ...offer, toId: 'Fremen-2' })).toBe(false);
  for (const seat of [1, 4]) {
    const next = deal();
    next.picks[seat - 1].ready = true;
    expect(valid(next, offer)).toBe(false);
  }
});

test('readiness and offer notes follow seat order and preserve the order of offers on a mat', () => {
  const state = deal();
  state.picks[2].ready = true;
  expect(waiting(state)).toEqual([1, 2, 4]);
  const seats: PlayerSeatColor[] = ['Red', 'Green', 'Blue', 'Purple'];
  state.offers.push(proposal(state, 4, 2), proposal(state, 1, 2), proposal(state, 2, 4));
  const rows = bySeat(state);
  expect(rows[1].incoming.map((offer) => offer.origin)).toEqual([4, 1]);
  expect(rows.map((row) => note(state, seats, row))).toEqual([
    'Offered to Green',
    '2 received   /   1 sent',
    'Open to trade',
    '1 received   /   1 sent',
  ]);
  state.offers.splice(1);
  expect(note(state, seats, bySeat(state)[1])).toBe('Purple offers Fremen');
});

test('offer rows centre an incomplete row and shrink to fit every other seat', () => {
  expect(offerSlot(0, 1)).toMatchObject({ side: 0, diameter: 3.08 });
  expect(offerSlot(0, 2).side).toBe(-offerSlot(1, 2).side);
  expect(offerSlot(3, 4).diameter).toBe(2.32);
  expect(offerSlot(5, 6)).toMatchObject({ side: 0, diameter: 1.72 });
  expect(offerSlot(14, 15).side).toBe(-offerSlot(0, 15).side);
  expect(offerSlot(14, 15).depth - offerSlot(0, 15).depth).toBeCloseTo(4.24);
});

test('labels collapse whitespace, strip TTS markup and avoid a trailing UTF-8 byte fragment', () => {
  expect(short(' [House]\n\t<Atreides> ', 20)).toBe(' House Atreides ');
  expect(short('Atreides', 8)).toBe('Atreides');
  expect(short('Atreides', 6)).toBe('Atrei…');
  const bytes = 'B\xC3\xA9ne';
  expect(short(bytes, 3)).toBe('B…');
  expect(short(bytes, 4)).toBe('B…');
});
