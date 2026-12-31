import { expect, test } from 'vite-plus/test';

import { hoverPosition } from './allianceMotion';
import { cardOwner } from './allianceStands';
import type { Alliances, Rows } from './allianceState';
import { destinations, restoreOffers, unite, withdraw } from './allianceState';

test('a loose alliance card needs exactly one matching faction crest', () => {
  const token = '/published/faction-tokens/ix_1-X/token.jpg';
  const face = '/published/alliance-cards/ix_1-X/card.jpg';
  const rows: Rows = {
    2: { seat: 2, name: 'Ix', token },
    6: { seat: 6, name: 'Ix', token: '/published/faction-tokens/ix_1/token.jpg' },
  };
  expect(cardOwner(face, rows)).toBe(2);
  expect(cardOwner('/published/cards/ix_1-X/card.jpg', rows)).toBeUndefined();
  expect(cardOwner('/alliance-cards/ix_1-X/other.jpg', rows)).toBeUndefined();
  rows[6].token += '?fallback=' + token;
  expect(cardOwner(face, rows)).toBe(2);
  rows[6].token = token;
  expect(cardOwner(face, rows)).toBeUndefined();
});

test('the last hovering offer in a legacy save breaks the old alliance and keeps its time', () => {
  const state: Alliances = {
    serial: 5,
    pairs: [{ from: 6, to: 2, id: 1 }],
    offers: [
      { from: 2, to: 3, id: 2, hover: true },
      { from: 2, to: 4, id: 3, hover: true, remaining: 12 },
      { from: 2, to: 5, id: 4 },
      { from: 6, to: 5, id: 5 },
    ],
  };
  expect(restoreOffers(state)).toEqual({ 6: { partner: 2 } });
  expect(state).toEqual({ serial: 5, pairs: [], offers: [{ from: 2, to: 4, id: 3, remaining: 12 }] });
});

test('a swap moves both stands and keeps offers from third parties', () => {
  const accepted = { from: 1, to: 2, id: 2, remaining: 3 };
  const incoming = { from: 4, to: 2, id: 4, remaining: 17 };
  const state: Alliances = {
    serial: 4,
    pairs: [{ from: 2, to: 3, id: 1 }],
    offers: [accepted, { from: 2, to: 4, id: 3 }, incoming],
  };
  unite(state, accepted);
  expect(state).toEqual({ serial: 4, pairs: [{ from: 1, to: 2, id: 2 }], offers: [incoming] });
});

test('withdrawing an offer closes the gap without moving another group', () => {
  const rows: Rows = {};
  for (const seat of [1, 2, 4, 6, 8]) {
    rows[seat] = { seat, name: 'Faction ' + seat };
  }
  const first = { from: 8, to: 1, id: 1 };
  const other = { from: 4, to: 2, id: 2 };
  const last = { from: 6, to: 1, id: 3 };
  const state = { serial: 3, pairs: [], offers: [first, other, last] };
  const before = destinations(state, rows);
  expect(before[8].hover).toEqual({ offer: first, index: 1, count: 2 });
  expect(before[6].hover).toEqual({ offer: last, index: 2, count: 2 });
  withdraw(state, 8);
  const after = destinations(state, rows);
  expect(after[6].hover).toEqual({ offer: last, index: 1, count: 1 });
  expect(after[8]).toEqual({});
  expect(after[4]).toEqual(before[4]);
});

test('two stands fit the first row and three fit the next after the crest turns', () => {
  const layout = { center: { x: 10, z: 3 }, angle: 90, scale: 1, top: 0.5 };
  const offer = { from: 2, to: 1, id: 1 };
  const position = (index: number) => hoverPosition({ index, count: 5, offer }, layout);
  expect(position(1)[2]).toBeCloseTo(4.08);
  expect(position(2)[2]).toBeCloseTo(1.92);
  expect(position(3)[2]).toBeCloseTo(5.16);
  expect(position(4)[0]).toBeCloseTo(12.16);
  expect(position(4)[1]).toBeCloseTo(1.9);
  expect(position(4)[2]).toBeCloseTo(3);
  expect(position(5)[2]).toBeCloseTo(0.84);
});
