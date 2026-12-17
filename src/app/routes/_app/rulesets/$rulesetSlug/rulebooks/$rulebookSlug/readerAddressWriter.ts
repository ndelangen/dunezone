/**
 * Shortest gap between two address writes made by scroll tracking.
 * Safari throws a SecurityError once a page calls history.replaceState() more than 100 times in 10 seconds, and dragging the scrollbar through a long Rulebook crosses a Page boundary far more often than that.
 * At this pace tracking writes at most 25 times in 10 seconds, and 75 in the 30 seconds older WebKit counts over, still quick enough to follow the reader.
 */
export const READER_ADDRESS_WRITE_INTERVAL_MS = 400;

type Clock = Readonly<{
  now: () => number;
  setTimeout: (callback: () => void, delay: number) => number;
  clearTimeout: (handle: number) => void;
}>;

const browserClock: Clock = {
  now: () => performance.now(),
  setTimeout: (callback, delay) => window.setTimeout(callback, delay),
  clearTimeout: (handle) => window.clearTimeout(handle),
};

export type ReaderAddressWriter<Value> = Readonly<{
  /** Asks for the address to show this value; the latest request within one interval wins. */
  request: (value: Value) => void;
  /** Drops a waiting write without forgetting when the last write happened. */
  cancel: () => void;
}>;

/**
 * Writes the first request at once and holds later ones until the interval since the last write has passed, then writes only the newest, so the address ends on the Page the reader stopped at.
 */
export function createReaderAddressWriter<Value>(
  write: (value: Value) => void,
  intervalMs = READER_ADDRESS_WRITE_INTERVAL_MS,
  clock: Clock = browserClock
): ReaderAddressWriter<Value> {
  let lastWriteAt = Number.NEGATIVE_INFINITY;
  let timer: number | undefined;
  let pending: { value: Value } | undefined;

  const writeNow = (value: Value) => {
    lastWriteAt = clock.now();
    write(value);
  };
  const writePending = () => {
    timer = undefined;
    const next = pending;
    pending = undefined;
    if (next) {
      writeNow(next.value);
    }
  };

  return {
    request: (value) => {
      if (timer !== undefined) {
        pending = { value };
        return;
      }
      const wait = lastWriteAt + intervalMs - clock.now();
      if (wait > 0) {
        pending = { value };
        timer = clock.setTimeout(writePending, wait);
        return;
      }
      writeNow(value);
    },
    cancel: () => {
      if (timer !== undefined) {
        clock.clearTimeout(timer);
        timer = undefined;
      }
      pending = undefined;
    },
  };
}
