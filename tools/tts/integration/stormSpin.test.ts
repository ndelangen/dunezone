/* Ported from test-storm-spin.py: the opening storm turns its wedge and the physical marker. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createCrestRing, dist, spot } from './crestRing';
import type { CrestRingTable } from './crestRing';
import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';

let t: CrestRingTable;
let marker: FakeObject;
let wedge: FakeObject;
let calls: number;
let landing: Data | undefined;

const done = () => {
  const piece = t.g.getObjectFromGUID(t.play().stormGuid) as FakeObject;
  calls += 1;
  landing = {
    angle: (t.g.getObjectFromGUID(t.play().wedgeGuid) as FakeObject).getRotation().y,
    marker: { ...piece.getPosition() },
    description: piece.data.Description,
  };
};

beforeEach(() => {
  t = createCrestRing(6, false);
  calls = 0;
  landing = undefined;
});

afterEach(() => {
  t.s.uninstall();
});

const storm = () => t.modules().Storm;
const sectorAt = (p: Data) => t.modules().Ring.sectorAt({ x: p.x, z: p.z });
const mod = (n: number, m: number) => ((n % m) + m) % m;

function start() {
  t.begin();
  marker = t.s.find('Storm');
  wedge = t.s.find('dz:storm');
}

test('every total commits at once and finishes after the landing', () => {
  start();
  const play = playState(t.play());
  storm().hold(play, true);
  for (let distance = 0; distance <= 40; distance += 1) {
    play.storm = (5 * distance + 1) % 18;
    storm().start(tableObject(t.map()), play);
    const expected = structuredClone(play);
    expected.storm = mod(play.storm - distance, 18);
    expect(storm().spin(play, distance, done), String(distance)).toBe(true);
    expect(structuredClone(play)).toEqual(expected);
    t.s.flush(300);
    expect(calls).toBe(distance);
    t.s.flush();
    expect(calls).toBe(distance + 1);
    expect(landing!.angle).toBe(expected.storm * 20);
    expect(sectorAt(landing!.marker)).toBe(expected.storm);
    expect(landing!.description).toContain(`Sector ${expected.storm + 1}\n`);
    expect(marker.getLock()).toBe(true);
    expect(marker.interactable).toBeFalsy();
  }
});

test('the marker tracks the wedge across two extra laps and slows to rest', () => {
  start();
  for (const [fps, distance] of [
    [30, 0],
    [60, 19],
    [144, 40],
  ] as const) {
    t.g.Time = { delta_time: 1 / fps };
    landing = undefined;
    const begin = wedge.getRotation().y;
    let previous = begin;
    const origin = { ...marker.getPosition() };
    expect(storm().spin(playState(t.play()), distance, done)).toBe(true);
    expect(marker.getLock()).toBe(true);
    expect(marker.interactable).toBeFalsy();
    const travel = [0];
    while (!landing && travel.length <= 6 * fps) {
      t.s.flush(1);
      const angle = wedge.getRotation().y;
      const advance = mod(previous - angle + 180, 360) - 180;
      expect(advance).toBeGreaterThanOrEqual(-1e-8);
      travel.push(travel.at(-1)! + advance);
      previous = angle;
      const a = ((angle - begin) * Math.PI) / 180;
      const p = marker.getPosition();
      expect(p.x).toBeCloseTo(origin.x * Math.cos(a) + origin.z * Math.sin(a), 7);
      expect(p.z).toBeCloseTo(origin.z * Math.cos(a) - origin.x * Math.sin(a), 7);
      expect(mod(marker.getRotation().y - angle, 360)).toBeCloseTo(100, 7);
      if (dist([p.x, p.z], spot(sectorAt(p))) < 1.3 + 0.35) {
        expect(p.y - 0.09).toBeGreaterThan(0.67 + 0.012 + 0.22);
      }
    }
    expect(landing).toBeTruthy();
    expect(Math.abs((travel.length - 1) / fps - 5.6)).toBeLessThanOrEqual(1.1 / fps);
    expect(travel.at(-1)).toBeCloseTo(720 + 20 * distance, 7);
    expect(travel[2 * fps]! - travel[fps]!).toBeGreaterThan(travel[fps]!);
    expect(travel.at(-1)! - travel.at(-fps)!).toBeLessThan(32);
    expect(travel.at(-1)! - travel.at(-Math.floor(fps / 2))!).toBeLessThan(5);
    expect(marker.getLock()).toBeFalsy();
    expect(marker.interactable).toBe(true);
  }
});

test('manual actions cannot interrupt the choices or the spin', () => {
  start();
  const play = playState(t.play());
  storm().hold(play, true);
  for (const choosing of [true, false]) {
    if (!choosing) {
      expect(storm().spin(play, 8, done)).toBe(true);
      t.s.flush(40);
      expect(storm().spin(play, 2, done)).toBeFalsy();
    }
    const target = play.storm;
    expect(marker.getLock()).toBe(true);
    expect(marker.interactable).toBeFalsy();
    expect(storm().advance(play, 1)).toBeFalsy();
    expect(storm().place(play, 9)).toBeFalsy();
    expect(storm().number(tableObject(marker), 'White', 3, play)).toBe(true);
    storm().rotate(tableObject(marker), 180, 0, play);
    if (choosing) {
      marker.setPosition({ x: 2, y: 1, z: 0 });
    }
    storm().drop(tableObject(marker), play);
    t.s.flush();
    expect(play.storm).toBe(target);
    expect(sectorAt(marker.getPosition())).toBe(target);
  }
  expect(calls).toBe(1);
  storm().hold(play, false);
  expect(marker.interactable).toBe(true);
  expect(marker.getLock()).toBeFalsy();
  expect(storm().advance(play, 2)).toBe(true);
  expect(storm().spin(play, 7, done)).toBeFalsy();
  t.s.flush();
  expect(play.storm).toBe(13);
});

test('a spin waits for the pieces and rejects bad totals', () => {
  const play = playState(t.play());
  expect(storm().spin(play, 2, done)).toBeFalsy();
  start();
  for (const distance of [-1, 41, 1.5, '20', undefined]) {
    expect(storm().spin(play, distance as number, done), String(distance)).toBeFalsy();
  }
  marker.held_by_color = 'White';
  expect(storm().spin(play, 2, done)).toBeFalsy();
  marker.held_by_color = undefined;
  wedge.loading_custom = true;
  expect(storm().spin(play, 2, done)).toBeFalsy();
  t.s.flush();
  expect(play.storm).toBe(5);
  expect(calls).toBe(0);
  wedge.loading_custom = false;
  expect(storm().spin(play, 2, done)).toBe(true);
  t.s.flush();
  expect(calls).toBe(1);
});

test('a late spawn and a mid-spin reload restore the lock and the target', () => {
  storm().start(tableObject(t.map()), playState(t.play()));
  t.play().opening = { steps: [{ kind: 'storm' }], index: 1 };
  t.s.flush();
  const piece = t.s.find('Storm');
  expect(piece.getLock()).toBe(true);
  expect(piece.interactable).toBeFalsy();
  expect(storm().spin(playState(t.play()), 12, done)).toBe(true);
  t.play().opening.spinning = true;
  t.s.flush(90);
  const saved = JSON.stringify(t.play());
  t.s.discardCallbacks();
  t.s.start();
  t.begin(saved);
  const play = playState(t.play());
  expect(play.storm).toBe(11);
  expect(t.s.find('dz:storm').getRotation().y).toBe(220);
  expect(storm().spin(play, 12, done)).toBeFalsy();
  expect(piece.getLock()).toBe(true);
  expect(piece.interactable).toBeFalsy();
  expect(calls).toBe(0);
  play.opening.index = 2;
  storm().start(tableObject(t.map()), play);
  storm().hold(play, false);
  expect(piece.getLock()).toBe(true);
  play.opening.spinning = undefined;
  storm().hold(play, false);
  expect(piece.interactable).toBe(true);
  expect(piece.getLock()).toBeFalsy();
});
