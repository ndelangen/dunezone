/* Two factions with matching leaders and traitors for the opening setup, from setup_fixtures.py. */
import type { Data, FakeObject } from './fakeTable';
import { responses } from './session';

export const SETUP_COIN = 'dz:setup:coin';
export const SEATS = ['White', 'Red'] as const;
export const LEADERS = ['One', 'Two', 'Three'] as const;
export const PLANNERS = new Set(
  SEATS.flatMap((color) =>
    (
      [
        ['wheel', 'advanced'],
        ['mount', 1],
        ['dial', 0],
        ['dial', 1],
      ] as const
    ).map(([role, key]) => `${role}:${color}:${key}`)
  )
);

export const positionXyz = (piece: FakeObject) => {
  const pos = piece.getPosition();
  return [pos.x, pos.y, pos.z] as number[];
};

export const positionXz = (piece: FakeObject) => {
  const pos = piece.getPosition();
  return [pos.x, pos.z] as number[];
};

export function setupData(): Data {
  const fixtures = responses();
  const first = fixtures['factions/' + 'a'.repeat(32)].data;
  first.extras = [fixtures['rulesets/r'].slots[0].asset];
  first.rules.treacheryCount = 1;
  for (const prefix of ['a', 'b']) {
    const faction = fixtures['factions/' + prefix.repeat(32)];
    faction.data.leaders = LEADERS.map((name) => ({ memberId: name, name }));
    faction.cardbacks = { traitor: '/published/cards/test/back.jpg' };
    for (const kind of ['leaders', 'traitors']) {
      faction[kind] = LEADERS.map((name) => ({ memberId: name, front: `/published/${kind}/${prefix}/${name}.jpg` }));
    }
  }
  return fixtures;
}

export function inventory() {
  const pieces = new Set(['map', 'bank', 'traitors', 'setup:coin']);
  SEATS.forEach((color, i) => {
    const seat = i + 1;
    for (const name of [`private:${color}`, `shield:${seat}`, `purse:${seat}`, `items:${seat}`, `faction:${seat}`]) {
      pieces.add(name);
    }
    for (const name of LEADERS) {
      pieces.add(`leader:${seat}:${name}`);
    }
  });
  return pieces;
}
