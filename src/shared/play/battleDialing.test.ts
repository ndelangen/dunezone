import { expect, test } from 'vite-plus/test';

import { supportAllocations, supportedTroops } from './battleDialing';

const troop = { count: 3, supportCost: 2, strength: 1, supportedStrength: 2 };

test('free troops fight alongside the strongest paid combination at each reachable spend', () => {
  const groups = [troop, { ...troop, count: 1, supportedStrength: 4 }, { ...troop, supportCost: 0 }];
  const states = supportAllocations(groups, 5)!;
  expect(states.highest).toBe(4);
  expect(states.bySpice[5]).toBeUndefined();
  expect(states.bySpice[4]?.gain).toBe(7);
  expect(supportedTroops(states.bySpice[4]!, groups.length)).toEqual([1, 1, 3]);
  expect(supportedTroops(states.bySpice[0]!, groups.length)).toEqual([0, 0, 3]);
});

test('equal gains keep the earlier face and a batch can only be used once', () => {
  const groups = [troop, troop];
  const states = supportAllocations(groups, 20)!;
  expect(states.highest).toBe(12);
  expect(supportedTroops(states.bySpice[8]!, groups.length)).toEqual([3, 1]);
  expect(supportedTroops(states.bySpice[12]!, groups.length)).toEqual([3, 3]);
});

test('the allocation limit counts reachable spends, even when a single troop costs more than the limit', () => {
  const costly = { ...troop, supportCost: 100_001 };
  expect(supportAllocations([costly], 300_003)?.highest).toBe(300_003);
  expect(supportAllocations([{ ...troop, count: 100_000 }], 200_000)).toBeUndefined();
});
