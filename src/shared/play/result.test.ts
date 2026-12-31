import { expect, test } from 'vite-plus/test';

import { describeResult, gameResultKindSchema, resultFactionCountFits } from './result';
import { resultKindForCount } from './resultRules';

test.each([
  { names: [], kind: 'none', sentence: 'No winner' },
  { names: ['Red'], kind: 'faction', sentence: 'Red won' },
  { names: ['Red', 'White'], kind: 'alliance', sentence: 'Red and White won as an alliance' },
  { names: ['Red', 'White', 'Orange'], kind: 'alliance', sentence: 'Red, White and Orange won as an alliance' },
] as const)('both tables announce "$sentence" in nomination order', ({ names, kind, sentence }) => {
  expect(resultKindForCount(names.length)).toBe(kind);
  expect(describeResult(kind, names)).toBe(sentence);
  for (const choice of gameResultKindSchema.options) {
    expect(resultFactionCountFits(choice, names.length)).toBe(choice === kind);
  }
});

test('a negative count or a count between one and two matches no result', () => {
  for (const kind of gameResultKindSchema.options) {
    expect(resultFactionCountFits(kind, -1)).toBe(false);
    expect(resultFactionCountFits(kind, 1.5)).toBe(false);
  }
});
