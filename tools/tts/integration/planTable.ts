/* The preview fixture from test-plan.py, shared with the plan-pieces suite. */
import { expect } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleTable } from './battle';
import type { BattleMode, BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { responses } from './session';

/** The catalogue with three named leaders and four more treachery faces. */
export function fixtures() {
  const data = responses();
  const faction = data['factions/' + 'a'.repeat(32)];
  const names = ['First', 'Second', 'Reserve'];
  faction.data.leaders = names.map((name) => ({ memberId: name, name }));
  faction.leaders = names.map((name) => ({ memberId: name, front: `/published/leaders/${name}/leader.jpg?v=one` }));
  const cards = data['assets/deck/treachery'].members as Data[];
  for (const name of ['Other', 'Third', 'Fourth', 'Spare']) {
    cards.push({ ...cards[0], front: `/published/cards/test/${name}.jpg` });
  }
  return data;
}

export type PlanTable = BattleTable & {
  red: FakeObject;
  assets: Record<string, string>;
  loads: number;
  images(): Element[];
};

/** A battle table whose White wheel checks every paint: images only for White, from its own assets. */
export function createPlanTable(mode: BattleMode = 'advanced'): PlanTable {
  const table = createBattleTable(mode, false, fixtures());
  table.atStations();
  const { wheel } = table;
  const painted: PlanTable = Object.assign(table, {
    red: table.s.find('dz:wheel:Red:' + mode),
    assets: {} as Record<string, string>,
    loads: 0,
    images: () => [...parseXml(wheel.xml).querySelectorAll('Image')],
  });
  wheel.UI.setXml = (xml: string, assets?: { name: string; url: string }[]) => {
    wheel.xml = xml;
    if (assets !== undefined) {
      painted.loads += 1;
      painted.assets = Object.fromEntries(Object.values(assets).map((entry) => [entry.name, entry.url]));
      for (const [name, url] of Object.entries(painted.assets)) {
        expect(name).toMatch(/^planWhite/);
        expect(url).toContain('/faction-troops/');
      }
    }
    for (const node of painted.images()) {
      expect(node.getAttribute('visibility')).toBe('White');
      expect(painted.assets).toHaveProperty([node.getAttribute('image')!]);
      expect(node.getAttribute('raycastTarget')).toBe('false');
      expect(node.getAttribute('onClick')).toBeNull();
    }
  };
  return painted;
}
