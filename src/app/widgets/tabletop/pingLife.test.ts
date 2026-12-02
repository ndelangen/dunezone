import { expect, test } from 'vite-plus/test';

import {
  PING_DESCEND_MS,
  PING_DISSIPATE_MS,
  PING_HOLD_MS,
  PING_MS,
  pingAt,
  pingRadius,
  RIPPLE_COUNT,
} from './pingLife';

const STRIKE = PING_DESCEND_MS;
const LEAVES = STRIKE + PING_HOLD_MS;
const drawn = (ms: number, motion = true) => pingAt(ms, motion).ripples.filter((ripple) => ripple.opacity > 0);

test('the light front comes down from the top of the beam onto the spot, its tip lit all the way', () => {
  expect(pingAt(0, true).front).toBe(1);
  expect(pingAt(STRIKE / 2, true).front).toBeCloseTo(0.5);
  expect(pingAt(STRIKE / 2, true).tip).toBe(1);
  expect(pingAt(STRIKE, true).front).toBe(0);
  expect(pingAt(STRIKE + 500, true).front).toBe(0);
});

test('the descent is fast', () => {
  expect(PING_DESCEND_MS).toBeGreaterThanOrEqual(150);
  expect(PING_DESCEND_MS).toBeLessThanOrEqual(200);
});

test('the strike flashes on the spot and the flash is soon over', () => {
  expect(pingAt(STRIKE - 1, true).flash).toBe(0);
  expect(pingAt(STRIKE, true).flash).toBe(1);
  expect(pingAt(STRIKE + 100, true).flash).toBeLessThan(0.5);
  expect(pingAt(STRIKE + 300, true).flash).toBe(0);
  expect(pingAt(STRIKE + 300, true).tip).toBe(0);
});

test('the spot is not lit before the beam reaches it', () => {
  expect(pingAt(STRIKE / 2, true).ground).toBe(0);
  expect(pingAt(STRIKE, true).ground).toBe(1);
});

test('the beam stands whole for about 400 ms after it strikes', () => {
  expect(PING_HOLD_MS).toBe(400);
  for (const ms of [STRIKE, STRIKE + 200, LEAVES]) {
    expect(pingAt(ms, true)).toMatchObject({ light: 1, width: 1, lift: 0 });
  }
});

test('then it dissipates: thinner, fainter and off the ground, until nothing is left', () => {
  const early = pingAt(LEAVES + PING_DISSIPATE_MS / 4, true);
  const late = pingAt(LEAVES + (PING_DISSIPATE_MS * 3) / 4, true);
  expect(early.light).toBeLessThan(1);
  expect(late.light).toBeLessThan(early.light);
  expect(late.width).toBeLessThan(early.width);
  expect(late.lift).toBeGreaterThan(early.lift);
  expect(late.ground).toBeLessThan(early.ground);
  expect(pingAt(LEAVES + PING_DISSIPATE_MS, true).light).toBe(0);
  expect(pingAt(PING_MS, true).light).toBe(0);
});

test('no ripple leaves before the strike; from it they leave one after another, each spreading and fading', () => {
  expect(drawn(STRIKE - 1)).toEqual([]);
  expect(drawn(STRIKE + 50)).toHaveLength(1);
  expect(drawn(STRIKE + 500)).toHaveLength(RIPPLE_COUNT);
  for (let index = 0; index < RIPPLE_COUNT; index++) {
    const left = STRIKE + index * 250;
    const early = pingAt(left + 550, true).ripples[index]!;
    const late = pingAt(left + 900, true).ripples[index]!;
    expect(late.scale).toBeGreaterThan(early.scale);
    expect(late.opacity).toBeLessThan(early.opacity);
  }
});

test('a ripple holds its colour for the first half of its second, as the original ping did', () => {
  expect(pingAt(STRIKE + 100, true).ripples[0]!.opacity).toBe(0.85);
  expect(pingAt(STRIKE + 499, true).ripples[0]!.opacity).toBe(0.85);
  expect(pingAt(STRIKE + 750, true).ripples[0]!.opacity).toBeCloseTo(0.425);
  expect(pingAt(STRIKE + 1000, true).ripples[0]!.opacity).toBe(0);
});

test('the ripples outlive the beam, and everything is gone when the ping ends', () => {
  expect(drawn(LEAVES + PING_DISSIPATE_MS).length).toBeGreaterThan(0);
  expect(drawn(PING_MS)).toEqual([]);
  expect(PING_MS).toBeGreaterThanOrEqual(1500);
  expect(PING_MS).toBeLessThanOrEqual(2000);
});

test('with Reduce motion nothing descends, flashes, leaves the ground or ripples at any moment', () => {
  for (let ms = 0; ms <= PING_MS; ms += 50) {
    expect(pingAt(ms, false)).toMatchObject({ front: 0, tip: 0, width: 1, lift: 0, flash: 0 });
    expect(drawn(ms, false)).toEqual([]);
  }
});

test('with Reduce motion the whole beam comes in, stands for the same life, and fades over its last part', () => {
  expect(pingAt(0, false).light).toBe(0);
  expect(pingAt(75, false).light).toBeCloseTo(0.5);
  expect(pingAt(150, false).light).toBe(1);
  expect(pingAt(PING_MS - PING_DISSIPATE_MS, false).light).toBe(1);
  expect(pingAt(PING_MS - PING_DISSIPATE_MS / 2, false).light).toBeCloseTo(0.5);
  expect(pingAt(PING_MS, false).light).toBe(0);
  expect(pingAt(700, false).ground).toBe(1);
});

test('the ping keeps its size on screen as the camera backs away, and never shrinks below a ring round the spot', () => {
  expect(pingRadius(20, 40)).toBeCloseTo(2 * pingRadius(10, 40));
  expect(pingRadius(0.5, 40)).toBe(0.3);
});

test('a longer hold keeps the ping standing that much longer, and the ripples keep their own time', () => {
  const longer = PING_HOLD_MS + 200;
  expect(pingAt(LEAVES + 100, true, longer).light).toBe(1);
  expect(pingAt(LEAVES + 100, true).light).toBeLessThan(1);
  expect(pingAt(STRIKE + 300, true, longer).ripples).toEqual(pingAt(STRIKE + 300, true).ripples);
});
