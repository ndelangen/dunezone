import { expect, test } from 'vite-plus/test';

import { createTurnOrder } from './turnOrder';

const order = createTurnOrder({
  sectors: () => [0, 3, 5, 1],
  initial: (seat) => seat + 5,
});

test('a crest under the storm goes last, including a saved crest in sector zero', () => {
  expect(order.distance(1, 0, 6, [0])).toBe(18);
  expect(order.seats({ count: 4, storm: 0 })).toEqual([3, 2, 4, 1]);
});

test('swapped crests reorder roster indices using the saved ring, including sector zero', () => {
  const roster = [{ seat: 3 }, { seat: 1 }, { seat: 4 }, { seat: 2 }];
  const sequence = [4, 1, 2];
  const play = { order: roster, count: 4, storm: 1, ring: [5, 0, 1, 3] };
  order.reorder(play, sequence);
  expect(sequence).toEqual([4, 2, 1]);
  order.reorder({ order: roster, count: 4 }, sequence);
  expect(sequence).toEqual([2, 4, 1]);
});

test('the previous seat still anchors bidding after it drops out', () => {
  const play = { count: 4, storm: 4 };
  const eligible = { '1': {}, '2': { down: true }, '3': {}, '4': { full: true } };
  expect(order.nextSeat(play, eligible, 2)).toBe(1);
  expect(order.nextSeat(play, eligible, 2, true)).toBe(3);
  expect(order.nextSeat(play, {}, 2)).toBeNull();
});

test('custom phases stay with their own step when the storm changes', () => {
  const early = { seat: 2, before: 'battle', priority: 1, order: 1 };
  const late = { ...early, seat: 3 };
  const battle = {};
  const next = { ...early, before: 'spice-collection', priority: 0 };
  const phases = [late, early, battle, next, {}];
  order.phases(phases, 4, 4);
  expect(phases[0]).toBe(early);
  expect(phases[1]).toBe(late);
  expect(phases[2]).toBe(battle);
  expect(phases[3]).toBe(next);
});
