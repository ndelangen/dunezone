import { expect, test } from 'vite-plus/test';

import { bySeat, note, offerSlot, proposal, settled, short, valid, waiting } from './swappingOffers';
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

test('offer arcs centre an incomplete arc and shrink to fit every other seat', () => {
  expect(offerSlot(0, 1)).toMatchObject({ side: 0, diameter: 1.36 });
  expect(offerSlot(0, 2).side).toBeCloseTo(-offerSlot(1, 2).side, 10);
  expect(offerSlot(3, 4).diameter).toBe(1.12);
  expect(offerSlot(5, 8).diameter).toBe(0.94);
  /* Five fit in the first arc, seven in the second, the rest in the third. */
  const reach = Array.from({ length: 15 }, (_, i) => Math.hypot(offerSlot(i, 15).side, offerSlot(i, 15).depth));
  expect(new Set(reach.map((r) => r.toFixed(6))).size).toBe(3);
  expect(reach[4]).toBeLessThan(reach[5]);
  expect(reach[11]).toBeLessThan(reach[12]);
  expect(offerSlot(13, 15).side).toBeCloseTo(0, 10);
});

test('setup starts once every seated player is ready, and Start works with one seat open', () => {
  const picks: SwapState['picks'] = [1, 2, 3, 4].map((seat) => ({ id: String(seat), name: String(seat) }));
  picks[0].ready = true;
  const state: SwapState = { picks, offers: [] };
  expect(settled(state, () => true)).toEqual({ missing: [2, 3, 4], done: false, startable: false });
  /* Start on a table with nobody seated names a waiting crest instead of failing. */
  expect(settled(state, () => false)).toEqual({ missing: [2, 3, 4], done: false, startable: false });
  expect(settled(state, (seat) => seat === 1)).toEqual({ missing: [], done: true, startable: true });
  expect(settled(state, (seat) => seat <= 2)).toEqual({ missing: [2], done: false, startable: false });
  picks[1].ready = true;
  picks[2].ready = true;
  expect(settled(state, () => true)).toEqual({ missing: [4], done: false, startable: true });
  /* With nobody seated, every crest must be ready before setup starts by itself. */
  expect(settled(state, () => false)).toEqual({ missing: [4], done: false, startable: true });
  picks[3].ready = true;
  expect(settled(state, () => false)).toEqual({ missing: [], done: true, startable: true });
});

test('the first offer arc clears the crest rim at every table size', () => {
  for (const scale of [1, 0.787]) {
    const { side, depth, diameter } = offerSlot(0, 1, scale);
    expect(Math.hypot(side, depth) - diameter / 2).toBeGreaterThan(1.9);
  }
});

test('offer arcs of neighbouring crests never touch on a full sixteen-seat table', () => {
  /* Two neighbours can each hold one offer from every other seat. */
  const scale = 0.787;
  const ring = 11.55;
  const sector = Math.PI / 16;
  function arc(seat: number) {
    const turn = seat * 2 * sector;
    return Array.from({ length: 14 }, (_, i) => {
      const { side, depth, diameter } = offerSlot(i, 14, scale, ring, sector);
      const r = ring + depth;
      return { x: r * Math.sin(turn) + side * Math.cos(turn), z: r * Math.cos(turn) - side * Math.sin(turn), diameter };
    });
  }
  const [left, right] = [arc(0), arc(1)];
  for (const a of left) {
    for (const b of [...right, ...left.filter((other) => other !== a)]) {
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan((a.diameter + b.diameter) / 2);
    }
  }
});

test('labels collapse whitespace, strip TTS markup and avoid a trailing UTF-8 byte fragment', () => {
  expect(short(' [House]\n\t<Atreides> ', 20)).toBe(' House Atreides ');
  expect(short('Atreides', 8)).toBe('Atreides');
  expect(short('Atreides', 6)).toBe('Atrei…');
  const bytes = 'B\xC3\xA9ne';
  expect(short(bytes, 3)).toBe('B…');
  expect(short(bytes, 4)).toBe('B…');
});
