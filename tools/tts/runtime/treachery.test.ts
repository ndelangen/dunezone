import { afterEach, expect, test, vi } from 'vite-plus/test';

import { bonusCopies, held, role } from './treachery';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('overlapping zones count a card once, even while a deck also lists it', () => {
  const loose = { type: 'Card', getGUID: () => 'lot', getGMNotes: () => role };
  const stack = {
    type: 'Deck',
    getObjects: () => [
      { guid: 'lot', gm_notes: role },
      { guid: 'old', gm_notes: 'dz:treachery' },
      { guid: 'extra', gm_notes: 'dz:traitors' },
    ],
  };
  vi.stubGlobal('Player', {
    Plum: { getHandCount: () => 2, getHandObjects: (index: number) => (index === 1 ? [loose] : [loose, stack]) },
  });
  expect(held('Plum', 'lot')).toEqual({ total: 2, found: true, seen: { lot: true, old: true } });
  expect(held('Plum', 'extra').found).toBe(false);
});

test('two zones sharing a deck count both unnamed members once each', () => {
  const stack = {
    type: 'Deck',
    getObjects: () => [{ guid: '', gm_notes: role }, { gm_notes: role }],
  };
  vi.stubGlobal('Player', { Red: { getHandCount: () => 2, getHandObjects: () => [stack] } });
  expect(held('Red')).toEqual({ total: 2, found: false, seen: {} });
});

test('an unassigned bonus card uses the deck index to find prior copies of the same face', () => {
  const stack = {
    type: 'Deck',
    getObjects: () => [
      { guid: 'other', index: 1, gm_notes: role },
      { guid: 'same', index: 0, gm_notes: role },
    ],
    getData: vi.fn(() => ({ DeckIDs: [901, 902] })),
  };
  vi.stubGlobal('Player', { Navy: { getHandCount: () => 1, getHandObjects: () => [stack] } });
  expect(bonusCopies('Navy', { guid: 'new', id: 901 })).toEqual({});
  expect(stack.getData).not.toHaveBeenCalled();
  expect(bonusCopies('Navy', { guid: '', id: 901 })).toEqual({ same: true });
});
