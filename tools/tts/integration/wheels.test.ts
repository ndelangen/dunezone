/* Ported from test-wheel.py: typed strengths on the private battle wheels. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createWheelTable, shows } from './wheels';
import type { WheelTable } from './wheels';

let t: WheelTable;

beforeEach(() => {
  t = createWheelTable();
});

afterEach(() => {
  t.s.uninstall();
});

const wheels = () => t.play().wheels;

test('an adjustment outside the troop cap', () => {
  const { w, r, troops, guards, number } = t;
  number(r, 'Red', 22);
  expect(wheels().Red.value).toBe(20);
  number(guards, 'Red', 20);
  number(r, 'Red', 22);
  number(guards, 'Red', 19);
  expect(wheels().Red.value).toBe(21);
  expect(shows(r, '>+2<')).toBe(true);
  expect(shows(r, 'visibility="Red"') && shows(r, ' 69 -17')).toBe(true);
  number(troops, 'White', 2);
  number(w, 'White', 0);
  number(troops, 'White', 1);
  expect(wheels().White.value).toBe(-0.5);
  expect(shows(w, '>-1<')).toBe(true);
});
