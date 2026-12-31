import { expect, test, vi } from 'vite-plus/test';

import { sameCards } from './deckPiles';
import { createTransfer } from './deckState';

test('a numeric GUID and an anonymous copy of that printed face are distinct', () => {
  const first = { guid: '123456', id: 987_654 };
  const saved = [first, { id: 123_456 }, { id: 123_456, guid: '' }];
  const shuffled = [{ guid: 'aabbcc', id: 123_456 }, first, { guid: 'ddeeff', id: 123_456 }];
  expect(sameCards(shuffled, saved)).toBe(true);
  expect(sameCards([first, first, shuffled[2]], saved)).toBe(false);
  expect(sameCards([first, shuffled[0]], saved)).toBe(false);
  expect(sameCards([first], [{}])).toBe(false);
});

test('a timeout from the previous table cannot release a pending award', () => {
  const callbacks: (() => void)[] = [];
  vi.stubGlobal('Wait', { frames: (fn: () => void) => callbacks.push(fn) });
  try {
    const transfer = createTransfer();
    const cut = transfer.moving(240);
    transfer.cancel();
    const award = transfer.moving();
    expect(cut).not.toBe(award);
    callbacks[0]();
    expect(transfer.busy()).toBe(true);
    transfer.finish();
    expect(transfer.busy()).toBe(false);
  } finally {
    vi.unstubAllGlobals();
  }
});
