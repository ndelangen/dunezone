// @vitest-environment jsdom

import { STORM_SPIN_MS } from '@shared/play/stormSpin';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { useStormSpinCooldown } from './stormSpinCooldown';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function cooldownOver(first: string | null) {
  return renderHook(({ id }: { id: string | null }) => useStormSpinCooldown(id), { initialProps: { id: first } });
}

test('a placement that landed before the control appeared starts no wait', () => {
  const { result } = cooldownOver('evt-009');
  expect(result.current[0]).toBe(false);
});

test('a press waits for the length of the spin', () => {
  const { result } = cooldownOver(null);
  act(() => result.current[1]());
  expect(result.current[0]).toBe(true);
  act(() => void vi.advanceTimersByTime(STORM_SPIN_MS - 1));
  expect(result.current[0]).toBe(true);
  act(() => void vi.advanceTimersByTime(1));
  expect(result.current[0]).toBe(false);
});

test("another viewer's placement landing starts the wait, and the log moving on does not end it", () => {
  const { result, rerender } = cooldownOver(null);
  rerender({ id: 'evt-009' });
  expect(result.current[0]).toBe(true);
  rerender({ id: null });
  act(() => void vi.advanceTimersByTime(STORM_SPIN_MS - 1));
  expect(result.current[0]).toBe(true);
  act(() => void vi.advanceTimersByTime(1));
  expect(result.current[0]).toBe(false);
});

test('the placement landing after the press runs the full wait again, in step with the spin', () => {
  const { result, rerender } = cooldownOver(null);
  act(() => result.current[1]());
  act(() => void vi.advanceTimersByTime(300));
  rerender({ id: 'evt-009' });
  act(() => void vi.advanceTimersByTime(STORM_SPIN_MS - 1));
  expect(result.current[0]).toBe(true);
  act(() => void vi.advanceTimersByTime(1));
  expect(result.current[0]).toBe(false);
});
