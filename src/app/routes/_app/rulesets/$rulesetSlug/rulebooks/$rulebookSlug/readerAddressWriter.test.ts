import { describe, expect, test, vi } from 'vite-plus/test';

import { createReaderAddressWriter, READER_ADDRESS_WRITE_INTERVAL_MS } from './readerAddressWriter';

function fakeClock() {
  let now = 0;
  let nextHandle = 1;
  const timers = new Map<number, { at: number; callback: () => void }>();
  return {
    clock: {
      now: () => now,
      setTimeout: (callback: () => void, delay: number) => {
        const handle = nextHandle++;
        timers.set(handle, { at: now + delay, callback });
        return handle;
      },
      clearTimeout: (handle: number) => {
        timers.delete(handle);
      },
    },
    advance(ms: number) {
      const end = now + ms;
      for (;;) {
        const due = [...timers.entries()].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) {
          break;
        }
        timers.delete(due[0]);
        now = due[1].at;
        due[1].callback();
      }
      now = end;
    },
  };
}

describe('createReaderAddressWriter', () => {
  test('writes the first request at once', () => {
    const { clock } = fakeClock();
    const write = vi.fn();
    createReaderAddressWriter(write, 250, clock).request('movement');
    expect(write).toHaveBeenCalledExactlyOnceWith('movement');
  });

  test('holds requests inside the interval and writes only the newest', () => {
    const { clock, advance } = fakeClock();
    const write = vi.fn();
    const writer = createReaderAddressWriter(write, 250, clock);
    writer.request('setup');
    advance(16);
    writer.request('storm');
    advance(16);
    writer.request('spice-blow');
    expect(write.mock.calls).toEqual([['setup']]);
    advance(250);
    expect(write.mock.calls).toEqual([['setup'], ['spice-blow']]);
  });

  test('cancel drops a waiting write but keeps the pace', () => {
    const { clock, advance } = fakeClock();
    const write = vi.fn();
    const writer = createReaderAddressWriter(write, 250, clock);
    writer.request('setup');
    writer.request('storm');
    writer.cancel();
    advance(10);
    writer.request('movement');
    expect(write.mock.calls).toEqual([['setup']]);
    advance(239);
    expect(write.mock.calls).toEqual([['setup']]);
    advance(1);
    expect(write.mock.calls).toEqual([['setup'], ['movement']]);
    advance(1000);
    expect(write.mock.calls).toEqual([['setup'], ['movement']]);
  });

  test('a scroll that changes Page every frame stays far below the browser limit', () => {
    const { clock, advance } = fakeClock();
    const write = vi.fn();
    const writer = createReaderAddressWriter(write, READER_ADDRESS_WRITE_INTERVAL_MS, clock);
    /* Ten seconds at 60 frames a second, each frame landing on a different Page. */
    for (let frame = 0; frame < 600; frame++) {
      writer.request(`page-${frame}`);
      advance(1000 / 60);
    }
    advance(READER_ADDRESS_WRITE_INTERVAL_MS);
    expect(write.mock.calls.length).toBeLessThanOrEqual(10_000 / READER_ADDRESS_WRITE_INTERVAL_MS + 1);
    expect(write).toHaveBeenLastCalledWith('page-599');
  });
});
