/* @vitest-environment jsdom */

import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { useCooldown } from './useCooldown';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
});
afterEach(() => vi.useRealTimers());

const advance = (ms: number) =>
  act(() => {
    vi.advanceTimersByTime(ms);
  });

test('nothing cools down until a press starts it', () => {
  const { result } = renderHook(() => useCooldown(3000));
  expect(result.current.cooling).toBe(false);
  expect(result.current.drain).toBeUndefined();
});

test('a press cools down for the whole length and then ends', () => {
  const { result } = renderHook(() => useCooldown(3000));
  act(() => result.current.start());
  expect(result.current.cooling).toBe(true);
  expect(result.current.drain).toEqual({ durationMs: 3000, endsAt: 13_000 });

  advance(2999);
  expect(result.current.cooling).toBe(true);
  advance(1);
  expect(result.current.cooling).toBe(false);
  expect(result.current.drain).toBeUndefined();
});

test('the length is the caller’s: two seconds ends after two', () => {
  const { result } = renderHook(() => useCooldown(2000));
  act(() => result.current.start());
  advance(2000);
  expect(result.current.cooling).toBe(false);
});

test('a start during a rest begins it again from the full length', () => {
  const { result } = renderHook(() => useCooldown(3000));
  act(() => result.current.start());
  advance(2000);
  act(() => result.current.start());
  expect(result.current.drain?.endsAt).toBe(15_000);

  /* The first timeout would have ended the rest here. */
  advance(1000);
  expect(result.current.cooling).toBe(true);
  advance(2000);
  expect(result.current.cooling).toBe(false);
});

test('a later press cools down again', () => {
  const { result } = renderHook(() => useCooldown(3000));
  act(() => result.current.start());
  advance(3000);
  act(() => result.current.start());
  expect(result.current.cooling).toBe(true);
  advance(3000);
  expect(result.current.cooling).toBe(false);
});

test('an unmounted cooldown leaves no timer behind', () => {
  const { result, unmount } = renderHook(() => useCooldown(3000));
  act(() => result.current.start());
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
