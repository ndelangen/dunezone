import { expect, test } from 'vite-plus/test';

import { headings, inRoom, manualStrength, onFan } from './wheelGeometry';
import { instructions } from './wheelModel';
import { description } from './wheelPaint';
import { committed, frozen, pending } from './wheelState';
import type { Dial, WheelPlay } from './wheelState';

test('a bare KISS dial stops at 20 while counted plans keep manual adjustments', () => {
  expect(manualStrength('kiss', 21, false)).toBe(20);
  expect(manualStrength('advanced', 20.5, false)).toBe(20.5);
  expect(manualStrength('basic', -1, false)).toBe(0);
  expect(manualStrength('kiss', 21, true)).toBe(21);
  expect(manualStrength('advanced', -0.5, true)).toBe(-0.5);
});

test('both rows face the centre at the rim while a private launch keeps the two wheels upright', () => {
  const a = { x: -2.6, z: 20 };
  const b = { x: 2.6, z: 20 };
  for (const [first, second] of [
    [a, b],
    [b, a],
  ]) {
    expect(headings(first, 270, 25, second)).toMatchObject({ yaw: 180, cardYaw: 180 });
    expect(headings(first, 270, 25, second, true)).toMatchObject({ yaw: 0, cardYaw: 180 });
  }
  expect(headings(a, 0, 25)).toMatchObject({ yaw: 0, cardYaw: 180 });
  expect(headings({ x: 0, z: 18 }, 0, 25).cardYaw).toBe(0);
});

test('compact opposing wheels shift the card rows apart and agree on a heading', () => {
  const a = { x: 0, z: -1.8 };
  const b = { x: 0, z: 1.8 };
  const first = headings(a, 0, 25, b);
  const second = headings(b, 300, 25, a);
  expect(first.cardYaw).toBe(-90);
  expect(second.cardYaw).toBe(-90);
  expect(first.shiftZ).toBeCloseTo(-0.32);
  expect(second.shiftZ).toBeCloseTo(0.32);
  expect(first.shiftX).toBeCloseTo(0);
  expect(second.shiftX).toBeCloseTo(0);
});

test('a card can land at the front edge of a rotated fan within the scaled width', () => {
  expect(onFan(2.25, 3.62, 1, 0)).toBe(true);
  expect(onFan(2.26, 3.62, 1, 0)).toBe(false);
  expect(onFan(3.6, 0, 1, 90)).toBe(true);
  expect(onFan(-3.6, 0, 1, 90)).toBe(false);
  expect(onFan(3.6, 0, 0.79, 90)).toBe(false);
  expect(inRoom({ x: 0, z: 17.75 }, 20, 1)).toBe(true);
  expect(inRoom({ x: 0, z: 17.76 }, 20, 1)).toBe(false);
});

test('a public seal freezes edits and binds only its two wheels, even with no physical pieces', () => {
  const seal = { wheel: 'a', other: 'b', inventory: '', opponent: 'Red' };
  const dial: Dial = { value: 3, seal };
  const play: WheelPlay = { count: 3, order: [], wheels: { White: dial } };
  expect(pending(play, 'White')?.first).toBe('White');
  expect(pending(play, 'Red')?.seal).toBe(seal);
  expect(pending(play, 'Blue')).toBeUndefined();
  expect(frozen(dial)).toBe(true);
  expect(committed(dial, play)).toBe(false);
  expect(frozen({ opening: false })).toBe(false);
  play.battle = { id: 2 };
  expect(committed({ value: 3, battle: 2 }, play)).toBe(true);
  expect(committed({ value: 3, battle: 1 }, play)).toBe(false);
});

test('the description keeps payment private until reveal and reports interrupted transfers on reload', () => {
  const dial: Dial = {
    value: 6,
    strength: 5,
    spice: 2,
    counts: [5],
    bonus: 0,
    manual: false,
    payment: { wheel: 'w', status: 'check' },
  };
  expect(description('White', dial)).toBe(instructions);
  dial.revealed = true;
  expect(description('White', dial)).toBe(
    "Check White's spice case and the bank before settling by hand.\nRemove the pieces and flip to reset."
  );
  dial.station = 'a';
  dial.payment = { wheel: 'w', status: 'paid' };
  expect(description('White', dial)).toBe(
    'Paid 2 spice to the bank.\nResolve the battle to reset both private wheels.'
  );
});
