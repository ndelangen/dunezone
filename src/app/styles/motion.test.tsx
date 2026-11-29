/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { setMotionOverride, useMotionAllowed, useMotionPreference } from './motion';

/* A reduced-motion query whose answer the test flips, as the OS setting would. */
function stubReducedMotion(reduced: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return reduced;
    },
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  };
  const matchMedia = vi.fn(() => query as unknown as MediaQueryList);
  vi.stubGlobal('matchMedia', matchMedia);
  return {
    matchMedia,
    listeners,
    flip(next: boolean) {
      reduced = next;
      listeners.forEach((listener) => listener());
    },
    /* The setting changes, but its change event has not been dispatched yet. */
    quietly(next: boolean) {
      reduced = next;
    },
  };
}

afterEach(() => {
  setMotionOverride(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test('the verdict follows the OS hint and the override, and is read once while it cannot have changed', () => {
  const os = stubReducedMotion(true);
  const cookie = vi.spyOn(document, 'cookie', 'get');
  const { result, rerender, unmount } = renderHook(() => [useMotionAllowed(), useMotionPreference()] as const);
  expect(result.current).toEqual([false, 'system']);
  const reads = cookie.mock.calls.length;
  const queries = os.matchMedia.mock.calls.length;
  for (let i = 0; i < 20; i++) {
    rerender();
  }
  expect(cookie.mock.calls.length).toBe(reads);
  expect(os.matchMedia.mock.calls.length).toBe(queries);

  act(() => setMotionOverride('on'));
  expect(result.current).toEqual([true, 'on']);
  act(() => setMotionOverride(null));
  expect(result.current).toEqual([false, 'system']);
  act(() => os.flip(false));
  expect(result.current).toEqual([true, 'system']);
  os.quietly(true);
  rerender();
  expect(result.current).toEqual([false, 'system']);
  unmount();
});

test('a cookie written elsewhere counts once the page is seen or focused again, and nothing is kept once nobody listens', () => {
  const os = stubReducedMotion(false);
  const { result, unmount } = renderHook(() => useMotionAllowed());
  expect(result.current).toBe(true);
  document.cookie = 'motion=off; path=/';
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
  expect(result.current).toBe(false);
  document.cookie = 'motion=on; path=/';
  act(() => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(result.current).toBe(true);
  document.cookie = 'motion=off; path=/';
  unmount();
  expect(os.listeners.size).toBe(0);
  document.cookie = 'motion=on; path=/';
  const again = renderHook(() => useMotionAllowed());
  expect(again.result.current).toBe(true);
  again.unmount();
});
