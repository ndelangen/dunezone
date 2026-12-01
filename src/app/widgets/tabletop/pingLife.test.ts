import { expect, test } from 'vite-plus/test';

import { PING_FADE_MS, PING_MS, pingAt, pingRadius, RIPPLE_COUNT } from './pingLife';

const drawn = (ms: number, motion = true) => pingAt(ms, motion).ripples.filter((ripple) => ripple.opacity > 0);

test('the marker stands at full strength until the last second, then fades to nothing', () => {
  expect(pingAt(500, true).life).toBe(1);
  expect(pingAt(PING_MS - PING_FADE_MS, true).life).toBe(1);
  expect(pingAt(PING_MS - PING_FADE_MS / 2, true).life).toBeCloseTo(0.5);
  expect(pingAt(PING_MS, true).life).toBe(0);
  expect(pingAt(PING_MS + 100, true).life).toBe(0);
});

test('the marker comes in rather than snapping into place', () => {
  expect(pingAt(0, true).life).toBe(0);
  expect(pingAt(75, true).life).toBeCloseTo(0.5);
});

test('ripples leave one after another, each spreading outwards as it goes', () => {
  for (let index = 0; index < RIPPLE_COUNT; index++) {
    const early = pingAt(index * 1000 + 200, true).ripples[index]!;
    const late = pingAt(index * 1000 + 700, true).ripples[index]!;
    expect(early.opacity).toBeGreaterThan(0);
    expect(late.scale).toBeGreaterThan(early.scale);
    expect(late.opacity).toBeLessThan(early.opacity);
    expect(drawn(index * 1000 + 200)).toHaveLength(1);
  }
});

test('the ripples are over before the fade, which leaves the marker holding alone', () => {
  expect(drawn(PING_MS - PING_FADE_MS)).toEqual([]);
  expect(drawn(PING_MS - PING_FADE_MS / 2)).toEqual([]);
});

test('with Reduce motion the marker stands as long, without a ripple at any moment', () => {
  for (let ms = 0; ms <= PING_MS; ms += 50) {
    expect(drawn(ms, false)).toEqual([]);
    expect(pingAt(ms, false).life).toBe(pingAt(ms, true).life);
  }
});

test('the ping keeps its size on screen as the camera backs away, and never shrinks below a ring round the spot', () => {
  expect(pingRadius(20, 40)).toBeCloseTo(2 * pingRadius(10, 40));
  expect(pingRadius(0.5, 40)).toBe(0.3);
});
