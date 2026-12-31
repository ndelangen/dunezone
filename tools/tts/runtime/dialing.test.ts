import { expect, test } from 'vite-plus/test';

import { calculate, choices } from './dialing';

const face = (strength: number, supportedStrength: number, supportCost = 1) => ({
  strength,
  supportedStrength,
  supportCost,
});
const ordinary = face(0.5, 1);
const free = face(1, 1, 0);

test('a sparse wheel keeps printed face numbers and defaults a missing cost to one spice', () => {
  const faces = [face(0, 3, 9), { strength: 0.25, supportedStrength: 0.5 }, free];
  const counts = { 2: 5, 3: 1 };
  expect(calculate('basic', faces, counts, { spice: 5 })).toEqual({ strength: 3.5, spice: 0, bonus: 0 });
  expect(calculate('kiss', faces, counts)).toEqual({ strength: 3.5, spice: 3, bonus: 0 });
  expect(choices('gf92', faces, counts)).toEqual([0, 2]);
  expect(calculate('gf92', faces, counts, { spice: 4 })).toBe('Choose a spice bonus this dial can reach.');
  expect(calculate('gf92', faces, counts, { spice: 4, lower: true })).toEqual({ strength: 4.5, spice: 2, bonus: 1 });
});

test('KISS waives the two most expensive troops across different faces', () => {
  const faces = [free, ordinary, face(0, 1, 3), face(1, 2, 4)];
  expect(calculate('kiss', faces, { 1: 3, 2: 3, 3: 2, 4: 1 })).toEqual({ strength: 10, spice: 6, bonus: 0 });
  expect(calculate('kiss', faces, { 4: 11 })).toBe('The dial stops at 20.');
});

test('the GF9 2.0 wheel offers each paid tier and shows the free bonus without a spend', () => {
  const faces = [ordinary, free];
  const mixed = { 1: 4, 2: 4 };
  const tiers = [0, 2, 4, 8];
  expect(choices('gf92', faces, mixed)).toEqual(tiers);
  for (const [bonus, spice] of tiers.entries()) {
    expect(calculate('gf92', faces, mixed, { spice })).toEqual({ strength: 8 + bonus, spice, bonus });
  }
  expect(choices('gf92', faces, { 2: 8 })).toEqual([0]);
  expect(calculate('gf92', faces, { 2: 8 })).toEqual({ strength: 11, spice: 0, bonus: 3 });
  expect(calculate('gf92', faces, { 2: 8 }, { spice: 2 })).toBe('Choose a spice bonus this dial can reach.');
});

test('manual support sets the cost even when supporting a troop makes it weaker', () => {
  const faces = [face(-1, 0.25, 3), face(2, -1, 0)];
  expect(calculate('advanced', faces, { 1: 3, 2: 2 }, { support: { 1: 2, 2: 1 } })).toEqual({
    strength: 0.5,
    spice: 6,
    bonus: 0,
    supported: [2, 1],
  });
  expect(calculate('advanced', faces, { 1: 1 }, { support: { 2: 1 } })).toBe('Only dialed troops can receive support.');
  expect(calculate('advanced', faces, { 1: 1 }, { support: { 1: 0.5 } })).toBe(
    'Choose whole numbers of troops to support.'
  );
});

test('invalid troop counts leave the wheel without spice choices', () => {
  for (const counts of [{ 0: 1 }, { 2: 1 }, { 1: -1 }, { 1: 0.5 }, { 1: Number.MAX_SAFE_INTEGER + 1 }]) {
    expect(choices('advanced', [ordinary], counts)).toEqual([]);
    expect(calculate('advanced', [ordinary], counts)).toBe('Check the troop and spice counts.');
  }
  expect(calculate('advanced', [ordinary], { 1: 1 }, { spice: -1 })).toBe('Check the troop and spice counts.');
});

test('an older wheel defaults to Advanced and lowers an unreachable spend only on request', () => {
  const faces = [face(1, 0.5, 3), face(0, 1, 2)];
  const counts = { 1: 2, 2: 1 };
  expect(calculate(undefined, faces, counts, { spice: 4 })).toBe(
    'That exact amount of spice cannot support these troops.'
  );
  expect(calculate(undefined, faces, counts, { spice: 4, lower: true })).toEqual({
    spice: 3,
    strength: 1.5,
    bonus: 0,
    supported: [1, 0],
  });
});

test('the Advanced menu stops at 500 spice but a typed spend can exceed it', () => {
  expect(choices('advanced', [ordinary], { 1: 2 ** 32 })).toEqual(Array.from({ length: 501 }, (_, i) => i));
  const spice = 2 ** 40;
  const faces = [ordinary, face(0, 1, spice), ordinary];
  const counts = { 2: 1 };
  expect(choices('advanced', faces, counts)).toEqual([0]);
  expect(calculate('advanced', faces, counts, { spice })).toEqual({
    strength: 1,
    spice,
    bonus: 0,
    supported: [0, 1, 0],
  });
});

test('the Advanced wheel offers every reachable spend at its strongest allocation', () => {
  const faces = [face(-1, 0.5, 0), face(1, -2, 0), face(0, 1, 2), face(-1, 1, 3), face(3, -1, 5)];
  const totals = [2, 2, 5, 3, 2];
  const counts = Object.fromEntries(totals.map((total, index) => [index + 1, total]));
  const best = new Map<number, number>();
  function visit(index: number, spice: number, strength: number) {
    if (index === faces.length) {
      best.set(spice, Math.max(best.get(spice) ?? -Infinity, strength));
      return;
    }
    const troop = faces[index];
    const total = totals[index];
    for (let n = 0; n <= total; n++) {
      const gain = (total - n) * troop.strength + n * troop.supportedStrength;
      visit(index + 1, spice + n * troop.supportCost, strength + gain);
    }
  }
  visit(0, 0, 0);
  expect(choices('advanced', faces, counts)).toEqual([...best.keys()].sort((a, b) => a - b));
  for (const [spice, strength] of best) {
    expect(calculate('advanced', faces, counts, { spice })).toMatchObject({ spice, strength });
  }
});

test('fractional faces preserve an exact half point on the wheel', () => {
  const result = calculate('advanced', [face(0.1, 1, 1), face(0.1, 1.3, 1)], { 1: 1, 2: 2 }, { support: { 2: 1 } });
  expect(result).toMatchObject({ strength: 1.5 });
});
