/*
 * A clock that stands still while the page is hidden.
 * A hidden tab runs no animation frames, so the board's preparation waits and its own stall timers pause;
 * the safety nets that wait on the board count on this clock too, so they never give up on it first.
 */
let hiddenTotal = 0;
let hiddenSince: number | null = null;

if (typeof document !== 'undefined') {
  hiddenSince = document.visibilityState === 'hidden' ? performance.now() : null;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      hiddenSince ??= performance.now();
    } else if (hiddenSince !== null) {
      hiddenTotal += performance.now() - hiddenSince;
      hiddenSince = null;
    }
  });
}

/** Milliseconds the page has been shown, on the same origin as performance.now(). */
export function shownNow(): number {
  const now = performance.now();
  return now - hiddenTotal - (hiddenSince === null ? 0 : now - hiddenSince);
}

/** Runs `then` once the page has been shown for `ms` from now; returns a function that cancels it. */
export function afterShownTime(ms: number, then: () => void): () => void {
  const end = shownNow() + ms;
  let timer: ReturnType<typeof setTimeout>;
  const check = () => {
    const left = end - shownNow();
    if (left <= 0) {
      then();
    } else {
      timer = setTimeout(check, left);
    }
  };
  timer = setTimeout(check, ms);
  return () => clearTimeout(timer);
}
