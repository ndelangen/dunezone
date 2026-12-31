import { expect, test } from 'vite-plus/test';

import { composePhases } from './sessionBuild';

test('turns keep declaration identity and one-based order while setup keeps its own steps', () => {
  const declare = (id: string, before: string) => ({ id, label: id, before, priority: 1 });
  const first = declare('inspect', 'battle');
  const second = declare('predict', 'storm');
  const third = declare('duel', 'battle');
  const setup = declare('deploy', 'forces');
  const storm = { id: 'storm', label: 'Storm' };
  const battle = { id: 'battle', label: 'Battle' };
  const phases = composePhases(
    [storm, battle],
    [
      { seat: 1, definition: { data: { extraPhases: [first, setup, second] } } },
      { seat: 2, definition: { data: { extraPhases: [declare('choose', 'traitors'), third] } } },
    ]
  );
  expect(phases).toEqual([
    { ...second, seat: 1, order: 2 },
    storm,
    { ...first, seat: 1, order: 1 },
    { ...third, seat: 2, order: 3 },
    battle,
  ]);
  expect(phases[2]).toBe(first);
  expect(setup).not.toHaveProperty('seat');
});
