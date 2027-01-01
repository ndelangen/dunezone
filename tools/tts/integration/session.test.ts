import { expect, test, vi } from 'vite-plus/test';

import { createTestSession } from './session';

test('uninstall restores handlers replaced on the first load and on reload', () => {
  const original = vi.fn();
  vi.stubGlobal('onChat', original);
  try {
    const table = createTestSession();
    try {
      table.start();
      table.start();
      expect(table.game.onChat).not.toBe(original);
    } finally {
      table.uninstall();
    }
    expect(Reflect.get(globalThis, 'onChat')).toBe(original);
  } finally {
    vi.unstubAllGlobals();
  }
});
