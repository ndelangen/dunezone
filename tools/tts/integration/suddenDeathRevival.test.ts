/* Ported from test-sudden-death-revival.py: the Revival tile and Tanks in Fremen-only Sudden Death rounds. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data } from './fakeTable';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable;

beforeEach(() => {
  t = createRevivalTable().start();
  const kits = ['Fremen Hunters', 'Sietch Tabr'].map((name, i) => {
    const seat = i + 1;
    const row = t.play.order[i];
    return {
      seat,
      variant: {
        name,
        slug: `house${seat}`,
        variantName: 'Fremen',
        id: `id${seat}`,
        token: row.token,
        color: row.color,
      },
      definition: { data: { rules: {} } },
    };
  });
  const lookup = {
    house1: { family: { rows: [kits[0]!.variant] } },
    house2: { family: { rows: [kits[1]!.variant, { name: 'Fremen' }] } },
  };
  t.play.order = t.modules().Order.prepare(kits, lookup);
});

afterEach(() => {
  t.s.uninstall();
});

function sudden() {
  const icon = '/vector/icon/revival_standalone.svg';
  t.play.suddenDeath = true;
  t.play.phases = [
    { id: 'revival', label: 'Fremen revival', symbol: icon },
    { id: 'shipment-and-movement', label: 'Shipment and Movement', symbol: icon },
    { id: 'battle', label: 'Battle', symbol: icon },
  ];
  t.step(30);
}

test('only the Fremen family can take or mark a revival', () => {
  const { s, g } = t;
  const oldPass = s.find('dz:order:1').menu.Pass;
  sudden();
  t.reload();
  expect(t.pendingSeats()).toBe('2');
  t.expectProgress('0 of 1 done');
  t.expectStatus('Clear', 1);
  oldPass('White');
  const tile = s.find('dz:revival:coin');
  tile.click('White');
  tile.menu['Revive one troop']('White');
  const pile = s.objects().find((o) => o.getGMNotes() === 'dz:troop:1:1' && o.getQuantity() === 6);
  g.onObjectNumberTyped(pile!, 'White', 2);
  const leader = t.casualty(1, 'leader');
  g.onObjectPickUp('White', leader);
  leader.setPosition([5, 1, -7]);
  g.onObjectDrop('White', leader);
  s.flush();
  expect(t.quantity(1)).toBe(2);
  t.expectStatus('Clear', 1);
  const messages: [string, string][] = [];
  g.printToColor = (text: string, color: string) => messages.push([color, text]);
  s.find('dz:phase:1').menu['Next phase']('White');
  s.flush(30);
  expect(messages.filter(([, text]) => text.includes('Your revival')).map(([color]) => color)).toEqual(['Red']);
  t.take('Red');
  t.expectStatus('Taken', 2);
  t.expectProgress('1 of 1 done');
  t.step(33);
  t.expectStatus('Pending', 2);
  t.step(30);
  t.take('Red');
  expect(t.quantity(2)).toBe(4);
});

test('a legacy faction name and a game without Fremen', () => {
  delete (t.play.order[1] as Data).fremen;
  sudden();
  expect(t.pendingSeats()).toBe('');
  expect(t.play.turns).toBeUndefined();
  const tile = t.s.find('dz:revival:coin');
  expect(tile.getLock()).toBe(true);
  expect(tile.interactable).toBe(false);
  t.play.order[0].name = 'The Fremen';
  t.reload();
  expect(t.pendingSeats()).toBe('1');
  t.s.find('dz:order:1').menu.Pass('White');
  t.expectStatus('Passed', 1);
  t.expectProgress('1 of 1 done');
});
