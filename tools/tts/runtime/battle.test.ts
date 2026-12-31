import { expect, test } from 'vite-plus/test';

import { resolveCalls } from '../../../src/shared/play/battleCalls';
import { announcement, hit, recordResult } from './battleState';
import type { Battle, Play } from './battleState';
import { pointerPose } from './strike';

function battle(): Battle {
  return {
    id: 1,
    name: 'Sietch [b]Tabr',
    stage: 'preparing',
    center: { x: 2, y: 0.93, z: 6 },
    point: { x: -1, y: 0.71, z: -3 },
    sides: { left: { seat: 3, ready: false }, right: { seat: 1, ready: true } },
  };
}

test('Play and the table accept a lone call and give no winner for conflicting calls', () => {
  for (const choice of ['left', 'right', 'none'] as const) {
    expect(resolveCalls(undefined, choice)).toBe(choice);
    expect(resolveCalls(choice, null)).toBe(choice);
    expect(resolveCalls(choice, choice)).toBe(choice);
    for (const other of ['left', 'right', 'none'] as const) {
      if (choice !== other) {
        expect(resolveCalls(choice, other)).toBe('none');
      }
    }
  }
  expect(resolveCalls(null, null)).toBe('none');
  expect(resolveCalls()).toBe('none');
});

test('a token must land inside a crest on the current rail during preparation', () => {
  const b = battle();
  const x = b.center.x + 3.312;
  const z = b.center.z;
  expect(hit(b, { x: b.center.x - 3.312, z })).toBe('left');
  expect(hit(b, { x, z: z - 2.159 })).toBe('right');
  expect(hit(b, { x, z: z + 2.161 })).toBeUndefined();
  b.center.z = -4;
  expect(hit(b, { x, z })).toBeUndefined();
  expect(hit(b, { x, z: -4 })).toBe('right');
  b.stage = 'countdown';
  expect(hit(b, { x, z: -4 })).toBeUndefined();
});

test('the last twenty results keep their original names and one-based seat numbers', () => {
  const play: Play = { count: 3, wheels: {} };
  const b = battle();
  for (let i = 1; i <= 21; i++) {
    b.name = 'Hill ' + i;
    recordResult(play, b, i === 21 ? 'none' : 'right');
  }
  expect(play.battleResults).toHaveLength(20);
  expect(play.battleResults?.[0]).toEqual({ name: 'Hill 21', left: 3, right: 1, outcome: 'none' });
  expect(play.battleResults?.[19]).toEqual({ name: 'Hill 2', left: 3, right: 1, outcome: 'right' });
});

test('announcements strip chat markup and control characters without losing accented names', () => {
  const play: Play = { count: 3, wheels: {}, order: [{ name: '<Écaz>\n', seat: 3 }] };
  expect(announcement(play, battle(), 'left')).toBe('Sietch bTabr   ·   Écaz wins');
  expect(announcement(play, battle(), 'right')).toBe('Sietch bTabr   ·   No winner');
  expect(announcement(play, battle(), 'none')).toBe('Sietch bTabr   ·   No winner');
});

test('the two pointer faces cover the triangular area as the tip extends off axis', () => {
  for (const x of [-10, 0, 10]) {
    const tip = { x, z: -4 };
    expect(pointerPose(0, 0, tip, 0)).toBeUndefined();
    for (const reach of [0.01, 0.5, 1]) {
      const pose = pointerPose(0, 0, tip, reach)!;
      const [left, right] = pose.widths;
      expect(Math.min(left, right)).toBeGreaterThan(0);
      expect(((left + right) * pose.height) / 2).toBeCloseTo(0.96 * Math.hypot(4, 0.84) * reach, 8);
    }
  }
});
