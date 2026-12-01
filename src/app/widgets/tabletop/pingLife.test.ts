import { expect, test } from 'vite-plus/test';

import {
  beaconAt,
  flareAt,
  glowAt,
  PING_FADE_MS,
  PING_MS,
  pingAt,
  pinLift,
  pingRadius,
  pingSpan,
  pulseAt,
  reticleAt,
  RIPPLE_COUNT,
  shaftRise,
  SHORT_SPAN,
  SONAR_TO,
  sonarAt,
  spotlightAt,
} from './pingLife';
import { PING_LOOKS } from './pingLook';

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

test('the beacon rises out of the spot and then stands at its full height', () => {
  expect(beaconAt(0, true).rise).toBe(0);
  expect(beaconAt(200, true).rise).toBeGreaterThan(0.5);
  expect(beaconAt(1000, true).rise).toBe(1);
});

test('the pin drops onto the spot, bounces lower each time, and then bobs just above it', () => {
  expect(pinLift(0, true)).toBe(3);
  expect(pinLift(320, true)).toBe(0);
  const firstBounce = pinLift(320 + 160, true);
  const secondBounce = pinLift(320 + 320 + 100, true);
  expect(firstBounce).toBeGreaterThan(secondBounce);
  expect(secondBounce).toBeGreaterThan(0);
  expect(pinLift(840, true)).toBeCloseTo(0);
  for (let ms = 840; ms <= PING_MS; ms += 50) {
    expect(pinLift(ms, true)).toBeLessThanOrEqual(0.12);
  }
});

test('sonar rings sweep far out, one after another, and every one that leaves finishes before the ping is gone', () => {
  expect(sonarAt(100, true).filter((ring) => ring.opacity > 0)).toHaveLength(1);
  expect(sonarAt(1500, true).filter((ring) => ring.opacity > 0)).toHaveLength(3);
  expect(sonarAt(1900, true)[0]!.scale).toBeGreaterThan(SONAR_TO * 0.95);
  /* Rings keep leaving well into the ping's life, not only at its start. */
  expect(sonarAt(2700, true).some((ring) => ring.opacity > 0 && ring.scale < SONAR_TO / 2)).toBe(true);
  expect(sonarAt(PING_MS, true).filter((ring) => ring.opacity > 0)).toEqual([]);
});

test('the reticle closes in from far out, turning, and then holds on the spot with a slow pulse', () => {
  expect(reticleAt(0, true)).toEqual({ spread: 2.8, turn: Math.PI / 2 });
  for (let ms = 480; ms <= PING_MS; ms += 50) {
    const { spread, turn } = reticleAt(ms, true);
    expect(spread).toBeGreaterThanOrEqual(1 - 1e-9);
    expect(spread).toBeLessThanOrEqual(1.1 + 1e-9);
    expect(turn).toBeCloseTo(0);
  }
});

test('the glow lights up full as the ping lands and then breathes without going out', () => {
  expect(glowAt(0, true).strength).toBe(1);
  expect(glowAt(800, true).strength).toBeCloseTo(0.45);
  expect(glowAt(1600, true).strength).toBeCloseTo(1);
});

test('with Reduce motion every look stands still in its settled shape for the whole life', () => {
  for (let ms = 0; ms <= PING_MS; ms += 250) {
    expect(beaconAt(ms, false)).toEqual({ rise: 1, light: 1 });
    expect(pinLift(ms, false)).toBe(0);
    expect(reticleAt(ms, false)).toEqual({ spread: 1, turn: 0 });
    expect(glowAt(ms, false)).toEqual({ strength: 1, scale: 1 });
    expect(sonarAt(ms, false).map((ring) => ring.scale)).toEqual(sonarAt(0, false).map((ring) => ring.scale));
  }
  /* The still rings hold and fade with the ping. */
  expect(sonarAt(2000, false).every((ring) => ring.opacity > 0)).toBe(true);
  expect(sonarAt(PING_MS, false).every((ring) => ring.opacity === 0)).toBe(true);
});

test('the beacon and the first looks keep five seconds, and the beacon variations half of that', () => {
  const short = PING_LOOKS.filter((look) => pingSpan(look).ms < PING_MS);
  expect(short).toEqual(['beam', 'flare', 'spotlight', 'pulse', 'pillar']);
  short.forEach((look) => expect(pingSpan(look)).toEqual({ ms: 2500, fadeMs: 700 }));
  expect(pingSpan('beacon')).toEqual({ ms: PING_MS, fadeMs: PING_FADE_MS });
});

test('a short ping holds until its last 700 ms and is gone at two and a half seconds', () => {
  expect(pingAt(300, true, SHORT_SPAN).life).toBe(1);
  expect(pingAt(1800, true, SHORT_SPAN).life).toBe(1);
  expect(pingAt(2150, true, SHORT_SPAN).life).toBeCloseTo(0.5);
  expect(pingAt(2500, true, SHORT_SPAN).life).toBe(0);
});

test('a column is up within a third of a second and then stands', () => {
  expect(shaftRise(0, true)).toBe(0);
  expect(shaftRise(150, true)).toBeGreaterThan(0.5);
  expect(shaftRise(300, true)).toBe(1);
  expect(shaftRise(2000, true)).toBe(1);
});

test('the flare shoots up from the spot, then leaves the ground and is out before the ring starts to fade', () => {
  expect(flareAt(0, true)).toEqual({ foot: 0, top: 0, light: 1 });
  expect(flareAt(300, true)).toEqual({ foot: 0, top: 1, light: 1 });
  const leaving = flareAt(1000, true);
  expect(leaving.foot).toBeGreaterThan(0);
  expect(leaving.top).toBeGreaterThan(1);
  expect(leaving.light).toBeLessThan(1);
  expect(flareAt(1400, true).light).toBe(0);
  expect(pingAt(1400, true, SHORT_SPAN).life).toBe(1);
});

test('the spotlight comes on wide and closes onto the spot', () => {
  expect(spotlightAt(0, true)).toEqual({ light: 0, spread: 1.8 });
  expect(spotlightAt(300, true).light).toBe(1);
  expect(spotlightAt(300, true).spread).toBeCloseTo(1);
});

test('the pulse beam flashes twice, each flash sending one ripple, and then holds steady', () => {
  expect(pulseAt(60, true).light).toBe(1);
  expect(pulseAt(500, true).light).toBeLessThan(0.5);
  expect(pulseAt(610, true).light).toBe(1);
  expect(pulseAt(1500, true).light).toBeCloseTo(0.4);
  expect(pulseAt(100, true).ripples.map((ripple) => ripple.opacity > 0)).toEqual([true, false]);
  expect(pulseAt(600, true).ripples.map((ripple) => ripple.opacity > 0)).toEqual([true, true]);
  expect(pulseAt(1300, true).ripples.every((ripple) => ripple.opacity === 0)).toBe(true);
});

test('with Reduce motion every beacon variation stands still in its settled shape for its whole life', () => {
  for (let ms = 0; ms <= SHORT_SPAN.ms; ms += 250) {
    expect(shaftRise(ms, false)).toBe(1);
    expect(flareAt(ms, false)).toEqual({ foot: 0, top: 1, light: 1 });
    expect(spotlightAt(ms, false)).toEqual({ light: 1, spread: 1 });
    expect(pulseAt(ms, false).light).toBe(1);
    expect(pulseAt(ms, false).ripples.every((ripple) => ripple.opacity === 0)).toBe(true);
  }
});
