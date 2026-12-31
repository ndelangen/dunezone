import { expect, test } from 'vite-plus/test';

import { missing } from './draftControls';

const rules = {
  ruleset: { name: 'Classic' },
  factions: [],
  board: {},
  slots: [{ slot: 'spice' }, { slot: 'treachery' }],
};

test.each([
  { without: ['storm'], label: undefined },
  { without: ['spice'], label: 'Borrow Spice deck' },
  { without: ['treachery'], label: 'Borrow Treachery deck' },
  { without: ['spice', 'treachery'], label: 'Borrow decks' },
  { without: ['board'], label: 'Borrow a map' },
  { without: ['board', 'spice', 'treachery'], label: 'Borrow map and decks' },
])('the draft names what to borrow when the ruleset lacks $without', ({ without, label }) => {
  const slots = [...rules.slots, { slot: 'storm' }].filter(({ slot }) => !without.includes(slot));
  const board = without.includes('board') ? undefined : rules.board;
  expect(missing({ rules: { ...rules, board, slots } })).toBe(label);
});

test('the source selector names failed decks even when the ruleset lists them', () => {
  expect(missing({ rules })).toBeUndefined();
  expect(missing({ rules, borrowDecks: true })).toBe('Borrow decks');
  expect(missing({ rules, failedDecks: { treachery: true } })).toBe('Borrow Treachery deck');
  expect(missing({ rules, failedDecks: { spice: true } })).toBe('Borrow Spice deck');
  expect(missing({ rules: { ...rules, board: undefined } })).toBe('Borrow a map');
  expect(missing({ rules: { ...rules, board: undefined }, failedDecks: { spice: true } })).toBe('Borrow map and decks');
});
