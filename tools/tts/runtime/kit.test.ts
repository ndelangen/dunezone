import { expect, test } from 'vite-plus/test';

import { prints } from './kit';
import { strengths } from './leaders';

test('skipped troops leave room for a later group and keep its printed number', () => {
  const troops = [
    { troopId: 1, name: 'Guard', count: 499 },
    { troopId: 2, name: 'Scouts', count: 2 },
    { troopId: 3, name: 'Riders', count: 1, hasBack: true },
    { troopId: 4, name: 'Missing', count: 0 },
    { troopId: 5, name: 'Captain', count: 1 },
  ];
  const art = [5, 3, 2, 1].map((troopId) => ({ troopId, front: 'front-' + troopId }));
  const warnings: string[] = [];
  const printed = prints(
    { data: { troops, leaders: [], rules: { spiceCount: 0 } }, troops: art, cardbacks: {} },
    (message) => warnings.push(message)
  );
  expect(printed).toEqual([
    { index: 1, art: art[3] },
    { index: 5, art: art[0] },
  ]);
  expect(warnings).toEqual([
    'Skipped Scouts because this seat would exceed 500 troops.',
    'Missing troop artwork for Riders',
  ]);
});

test('only published portraits contribute strengths and a symbolic value keeps its place', () => {
  const leaders = ['5', 'X', '7', 0, '  ', '1.5'].map((strength, memberId) => ({ memberId, name: 'Leader', strength }));
  const definition = {
    data: { leaders },
    leaders: [5, 4, 3, 1, 0].map((memberId) => ({ memberId, front: 'portrait' })),
  };
  expect(strengths(definition)).toEqual([]);
  expect(strengths({ ...definition, token: 'crest' })).toEqual([5, false, 0, false, 1.5]);
});
