/* @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let visibility: DocumentVisibilityState = 'visible';

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function hide(hidden: boolean) {
  visibility = hidden ? 'hidden' : 'visible';
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('afterShownTime', () => {
  it('runs once the page has been shown for the whole wait', async () => {
    const { afterShownTime } = await import('./shownTime');
    const then = vi.fn();
    afterShownTime(1000, then);
    vi.advanceTimersByTime(999);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(then).toHaveBeenCalledOnce();
  });

  it('does not count the time the page was hidden', async () => {
    const { afterShownTime, shownNow } = await import('./shownTime');
    const then = vi.fn();
    const start = shownNow();
    afterShownTime(1000, then);
    vi.advanceTimersByTime(400);
    hide(true);
    vi.advanceTimersByTime(5000);
    expect(then).not.toHaveBeenCalled();
    hide(false);
    vi.advanceTimersByTime(599);
    expect(then).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(then).toHaveBeenCalledOnce();
    expect(Math.round(shownNow() - start)).toBe(1000);
  });

  it('can be cancelled', async () => {
    const { afterShownTime } = await import('./shownTime');
    const then = vi.fn();
    afterShownTime(1000, then)();
    vi.advanceTimersByTime(2000);
    expect(then).not.toHaveBeenCalled();
  });
});
