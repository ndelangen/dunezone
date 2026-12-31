import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { edit, faceName, strength, summary } from './forceDial';
import type { Binding } from './forceDial';

beforeEach(() => {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function accepted([dial, error]: ReturnType<typeof edit>) {
  if (!dial) {
    throw new Error(error);
  }
  return dial;
}

const front = { name: 'Guard', side: 'front', troop: 1, limit: 6, strength: 0.5, supportedStrength: 1 } as const;
const binding: Binding = {
  mode: 'advanced',
  faces: [front, { ...front, name: 'Élite\n[Guard]\t<>\x7f', side: 'back' }, { ...front, troop: 2 }],
  spots: {},
};

test('a bare dial starts unadjusted and later edits keep the adjustment in every mode', () => {
  for (const [mode, count, spend, expected] of [
    ['basic', 7, undefined, 7],
    ['advanced', 6, 1, 3.5],
    ['gf92', 6, 4, 8],
    ['kiss', 20, undefined, 20],
  ] as const) {
    const wheel = { ...binding, mode, faces: [{ ...front, limit: undefined }] };
    for (const modifier of [-0.5, 2]) {
      const first = accepted(edit(wheel, { value: 12 }, 1, 3));
      expect(first.value).toBe(first.strength);
      const changed = accepted(edit(wheel, { ...first, value: first.value + modifier }, 1, count));
      const result = spend === undefined ? changed : edit(wheel, changed, 0, spend)[0];
      expect(result).toMatchObject({ strength: expected, value: expected + modifier });
    }
  }
});

test('both sides share the supply while another troop with the same name stays independent', () => {
  const dial = { value: 3, counts: [3, 0, 3] };
  expect(edit(binding, dial, 2, 4)).toEqual([
    undefined,
    'You can dial up to 3 on this face. Both faces share the same troops. For exceptions, turn the wheel or type a strength on it.',
  ]);
  expect(edit(binding, dial, 2, 3)[0]?.counts).toEqual([3, 3, 3]);
  expect(edit(binding, dial, 3, 6)[0]?.counts).toEqual([3, 0, 6]);
  expect(edit(binding, dial, 4, 1)).toEqual([undefined, 'That face cannot fight.']);
  expect(dial.counts).toEqual([3, 0, 3]);
});

test('a saved face missing its supported strength rejects the troop edit', () => {
  const face = { ...front, strength: 1 };
  Reflect.deleteProperty(face, 'supportedStrength');
  expect(edit({ ...binding, faces: [face] }, { value: 0 }, 1, 1)).toEqual([
    undefined,
    'Check the troop and spice counts.',
  ]);
});

test('a flip advances manual support, wraps to zero and preserves a strength adjustment', () => {
  const dial = { value: 0, strength: 0.5, counts: [0, 1, 0], supported: [0, 0, 0] };
  const paid = accepted(edit(binding, dial, 2, undefined, 0, true));
  expect(paid).toMatchObject({ manual: true, spice: 1, strength: 1, value: 0.5, supported: [0, 1, 0] });
  expect(summary(binding, paid)).toBe(
    'Advanced   /   Strength ½   /   1 Élite Guard (back) (1 supported)   /   1 spice   /   Manual support   /   Adjusted from 1'
  );
  expect(edit(binding, paid, 2, undefined, 0, true)[0]).toMatchObject({ manual: true, spice: 0, supported: [0, 0, 0] });
  expect(edit(binding, paid, 0, undefined, 0, true)[0]).toMatchObject({ manual: false, spice: 1 });
  expect(edit({ ...binding, spiceDisc: false }, paid, 2, 0)[0]).toMatchObject({ manual: false, spice: 0 });
});

test('a saved dial without a supply limit accepts a typed count and steps between reachable spice costs', () => {
  const old = { ...binding, faces: [{ ...front, limit: undefined, supportCost: 3 }] };
  const dial = { value: 12, counts: [8], spice: 3 };
  expect(edit(old, dial, 1, 12)[0]).toMatchObject({ counts: [12], value: 6.5 });
  expect(edit(old, dial, 0, undefined, 1)[0]?.spice).toBe(6);
  expect(edit(old, dial, 0, 0)[0]?.spice).toBe(0);
  expect(edit(old, dial, 0, 2)).toEqual([undefined, 'That exact amount of spice cannot support these troops.']);
});

test('the wheel formats half points and falls back to Troops after stripping empty markup', () => {
  expect([-1.5, -0.5, 0, 0.25, 0.5, 2.5].map(strength)).toEqual(['-1½', '-½', '0', '0.25', '½', '2½']);
  expect(faceName({ ...front, name: '[]<> \n\t' })).toBe('Troops');
});
