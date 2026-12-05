import { expect } from 'vite-plus/test';

/*
 * convex-test runs each transaction at the test clock or just after the last commit, whichever is later, as Convex does.
 * Under a frozen fake clock a commit moves the next transaction's `Date.now()` one millisecond past the test's, and no further: later commits in that millisecond add only nanoseconds.
 * This matches a time a function took as "now", plus `offset`.
 */
export function transactionNow(offset = 0, clock = Date.now()) {
  const from = clock + offset;
  return expect.toSatisfy(
    (value: unknown) => typeof value === 'number' && value >= from && value <= from + 1,
    `a transaction time from ${from}`
  );
}

/** The latest time a function that just ran could have taken as "now": the test clock plus the drift above. */
export function transactionClockBound(clock = Date.now()) {
  return clock + 1;
}
