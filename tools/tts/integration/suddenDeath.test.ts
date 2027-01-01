/* Ported from test-sudden-death.py: play past turn ten and return to it with the phase coin's E and Q. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data } from './fakeTable';
import { playState } from './fixtures';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

/* Ten turns of nine standard phases and two faction phases. */
const FINAL_STEP = 109;
const SUDDEN_PHASES = ['revival', 'shipment-and-movement', 'battle'];

let t: RevivalTable;
let original: unknown[];

const phases = () => (t.play.phases as Data[]).map((p) => [p.id, p.label, p.before, p.order]);

beforeEach(() => {
  t = createRevivalTable().start();
  const { play } = t;
  play.phases = [];
  const phase = (id: string, label: string, before?: string, order?: number) =>
    play.phases.push({
      id,
      label,
      symbol: '/vector/icon/balance.svg',
      before,
      order,
      seat: before && 1,
      priority: before && 1,
    });
  phase('storm', 'Storm');
  phase('spice-blow', 'Spice blow');
  phase('choam-charity', 'CHOAM charity');
  phase('bidding', 'Bidding');
  phase('revival', 'Homeworld revival', 'revival', 1);
  phase('revival', 'Revival');
  phase('shipment-and-movement', 'Shipment and movement');
  phase('battle', 'Battle');
  phase('harvest', 'Harvest', 'spice-collection', 2);
  phase('spice-collection', 'Spice collection');
  phase('mentat-pause', 'Mentat pause');
  (play.order as Data[]).forEach((_, i) => t.tile(`dz:faction:${i + 1}`, 1, 0, 0));
  t.modules().Ring.start(playState(play));
  t.step(10 * play.phases.length - 1);
  original = phases();
});

afterEach(() => {
  t.s.uninstall();
});

function turn(degrees: number) {
  const coin = 1 + (t.play.phaseStep % t.play.phases.length);
  t.s.rotate(t.s.find(`dz:phase:${coin}`), degrees, false, 'White', 30);
}

function ready() {
  const turns = t.play.turns;
  const crest = turns.movement ? 'faction' : 'order';
  const done = new Set(Object.values(turns.done as Data));
  for (const index of Object.values(turns.sequence as Data) as number[]) {
    if (!done.has(index)) {
      const row = t.play.order[index - 1];
      t.s.rotate(t.s.find(`dz:${crest}:${row.seat}`), 0, true, row.name, 30);
    }
  }
}

function expectSudden(step: number) {
  expect(t.play.suddenDeath).toBe(true);
  expect(t.play.phaseStep).toBe(step);
  const current = phases();
  expect(current.map((p) => p[0])).toEqual(SUDDEN_PHASES);
  expect((current[0]![1] as string).toLowerCase()).toBe('fremen revival');
  expect(t.s.find('dz:phase:1').getAttachments()[0].gm_notes).toBe('/obj/troop/fremen.obj');
  expect(current.every((p) => p[2] === undefined)).toBe(true);
  const coins = t.s
    .objects()
    .map((o) => o.getGMNotes() as string)
    .filter((tag) => tag.startsWith('dz:phase:') && /^\d+$/.test(tag.split(':').at(-1)!));
  expect(coins.sort()).toEqual(['dz:phase:1', 'dz:phase:2', 'dz:phase:3']);
  const active = t.s.find(`dz:phase:${1 + (step % 3)}`);
  expect(active.getLock()).toBe(false);
  for (const label of [active.data.Nickname, t.s.find('dz:phase:title').data.Text.Text] as string[]) {
    expect(label.toLowerCase()).not.toMatch(/\bturn\s+\d+/);
    expect(label.toLowerCase()).toContain((current[step % 3]![1] as string).toLowerCase());
  }
}

function enter() {
  expect(t.play.phaseStep).toBe(FINAL_STEP);
  ready();
  turn(30);
  expectSudden(30);
}

function passRevival() {
  for (const seat of t.pendingSeats().split(',')) {
    if (seat) {
      const color = t.play.order[Number(seat) - 1].name;
      t.s.find('dz:order:' + seat).menu.Pass(color);
    }
  }
}

test('a vote, then a cycle, and a resume after saving', () => {
  turn(30);
  expect(t.play.phaseStep).toBe(FINAL_STEP);
  expect(t.play.suddenDeath).toBeFalsy();
  enter();
  passRevival();
  turn(30);
  expectSudden(31);
  ready();
  turn(30);
  expectSudden(32);
  t.reload();
  expectSudden(32);
  turn(30);
  expectSudden(33);
  passRevival();
  turn(30);
  expectSudden(34);
  ready();
  turn(-30);
  expectSudden(33);
});

test('variant troop art survives a reload', () => {
  const path = '/obj/troop/blade-dancer.obj';
  t.play.order[1].fremen = true;
  t.play.order[1].fremenTroop = path;
  ready();
  turn(30);
  expect(t.s.find('dz:phase:1').getAttachments()[0].gm_notes).toBe(path);
  t.reload();
  expect(t.s.find('dz:phase:1').getAttachments()[0].gm_notes).toBe(path);
});

test('Q restores the original turn-ten track after a reload', () => {
  enter();
  t.reload();
  expectSudden(30);
  passRevival();
  turn(-30);
  expect(t.play.suddenDeath).toBeFalsy();
  expect(t.play.phaseStep).toBe(FINAL_STEP);
  expect(phases()).toEqual(original);
  expect((t.s.find('dz:phase:title').data.Text.Text as string).toLowerCase()).toContain('turn 10');
  expect(t.s.find('dz:phase:11').getLock()).toBe(false);
  enter();
});
