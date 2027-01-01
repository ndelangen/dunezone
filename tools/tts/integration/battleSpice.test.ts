/* Ported from test-battle-spice.py: private battle plans draw their support from the real spice case. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createBattleTable } from './battle';
import type { BattleMode, BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { responses } from './session';

let t: BattleTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function station(mode: BattleMode = 'advanced', cost = 1) {
  t?.s.uninstall();
  const fixtures = responses();
  const troops = fixtures['factions/' + 'a'.repeat(32)].data.troops[0];
  troops.count = 20;
  troops.faces[0].supportCost = cost;
  t = createBattleTable(mode, false, fixtures);
  t.atStations();
  t.purse.zones = t.wheel.zones;
  return t;
}

function typeAmount(index: number, amount: number, color: PlayerColor = 'White') {
  expect(t!.g.onObjectNumberTyped(t!.s.find(`dz:dial:White:${index}`), color, amount)).toBe(true);
}

function expectPlan(troops: number, spice: number) {
  t!.s.flush();
  const dial = t!.state().wheels.White as Data;
  expect(dial.counts).toEqual([troops]);
  expect(dial.spice).toBe(spice);
  t!.expectBalances(0, spice);
  return dial;
}

test('thirteen troops can only use the ten spice in the case', () => {
  const table = station();
  typeAmount(1, 13);
  typeAmount(0, 13);
  const dial = expectPlan(13, 10);
  expect(dial.supported).toEqual([10]);
  expect(dial.strength).toBe(11.5);
  expect(table.wheel.data.Description).not.toContain('10 spice');
  typeAmount(0, 1, 'Red');
  expectPlan(13, 10);
  typeAmount(0, 7);
  expectPlan(13, 7);
  typeAmount(1, 3);
  expectPlan(3, 3);
  typeAmount(0, 0);
  expectPlan(3, 0);
});

test('rapid edits and a reload return the original coins', () => {
  const table = station();
  (table.purse.data.ContainedObjects as Data[]).forEach((coin, i) => {
    coin.Memo = String(i);
  });
  const drawn: FakeObject[] = [];
  const take = table.purse.takeObject;
  table.purse.takeObject = (params: Data) => {
    const coin = take(params);
    coin.spawning = true;
    drawn.push(coin);
    return coin;
  };
  typeAmount(1, 12);
  for (const spend of [5, 1, 7, 2, 8]) {
    typeAmount(0, spend);
  }
  table.s.flush(1);
  expect(drawn).toHaveLength(8);
  for (const coin of drawn) {
    expect(coin.getLock()).toBe(true);
    expect(coin.interactable).toBe(false);
    expect(Object.values(coin.hidden as Data)).toContain('Red');
    coin.spawning = false;
  }
  table.purse.takeObject = take;
  expectPlan(12, 8);
  table.load(table.state());
  expectPlan(12, 8);
  typeAmount(0, 10);
  expectPlan(12, 10);
  typeAmount(0, 0);
  expectPlan(12, 0);
  const memos = (table.purse.data.ContainedObjects as Data[]).map((coin) => coin.Memo as string);
  expect(memos.sort()).toEqual(Array.from({ length: 10 }, (_, i) => String(i)).sort());
});

test('a reload before the draw callbacks does not take the spice twice', () => {
  const table = station();
  table.plan(2);
  const saved = table.state();
  table.s.discardCallbacks();
  table.load(saved);
  expectPlan(3, 2);
  typeAmount(0, 0);
  expectPlan(3, 0);
});

test('loading an unfunded legacy plan cannot grant free support', () => {
  const table = station();
  const saved = table.state();
  saved.wheels = { White: { counts: [13], supported: [13], strength: 13, value: 13, bonus: 0, spice: 13 } };
  table.load(saved);
  const draft = (table.state().wheels?.White ?? {}) as Data;
  const reserved = (draft.spice ?? 0) as number;
  expect(reserved).toBeLessThanOrEqual(10);
  expect(draft.supported ?? [0]).toEqual([reserved]);
  table.expectBalances(0, reserved);
  typeAmount(1, 13);
  typeAmount(0, 13);
  expectPlan(13, 10);
});

test('the private wheel also reserves spice outside the battle phase', () => {
  const table = station();
  const saved = table.state();
  saved.phaseStep = (saved.phases as { id: string }[]).findIndex((phase) => phase.id === 'storm');
  table.load(saved);
  table.plan(2);
  expectPlan(3, 2);
});

test('leaving the battle returns the coins and a reload keeps them in the case', () => {
  const table = station();
  table.plan(2);
  expectPlan(3, 2);
  const step = table.state().phaseStep as number;
  table.s.find(`dz:phase:${step + 1}`).menu['Next phase']('White');
  table.s.flush();
  expect(table.state().phaseStep).toBe(step + 1);
  table.expectBalances();
  table.load(table.state());
  table.expectBalances();
});

test('an interrupted draw returns only the new coins', () => {
  const table = station();
  typeAmount(1, 8);
  typeAmount(0, 3);
  expectPlan(8, 3);
  const take = table.purse.takeObject;
  table.purse.takeObject = (params: Data) => (table.purse.getQuantity() > 5 ? take(params) : undefined);
  typeAmount(0, 7);
  expectPlan(8, 3);
  table.purse.takeObject = take;
  typeAmount(0, 7);
  expectPlan(8, 7);
});

test('the cap uses the most expensive reachable amount', () => {
  for (const [mode, cost, removed, request, spend] of [
    ['advanced', 2, 1, 12, 8],
    ['gf92', 1, 3, 8, 4],
  ] as const) {
    const table = station(mode, cost);
    for (let i = 0; i < removed; i += 1) {
      table.purse.takeObject();
    }
    typeAmount(1, 10);
    typeAmount(0, request);
    table.s.flush();
    const dial = table.state().wheels.White;
    expect(dial.counts, mode).toEqual([10]);
    expect(dial.spice).toBe(spend);
    table.expectBalances(0, spend + removed);
    if (mode === 'advanced') {
      expect(dial.supported).toEqual([4]);
    } else {
      expect(dial.bonus).toBe(2);
    }
  }
});

test('an unaffordable KISS edit keeps the previous troops and cost', () => {
  station('kiss');
  typeAmount(1, 8);
  expectPlan(8, 6);
  typeAmount(1, 13);
  expectPlan(8, 6);
  typeAmount(1, 2);
  expectPlan(2, 0);
});

test('support flips and spice turns use the same reserve', () => {
  const table = station();
  const troop = table.s.find('dz:dial:White:1');
  const spice = table.s.find('dz:dial:White:0');
  typeAmount(1, 13);
  typeAmount(0, 9);
  table.s.flip(troop);
  expect(expectPlan(13, 10).manual).toBeTruthy();
  table.s.flip(troop);
  expectPlan(13, 10);
  table.s.turn(spice, -15);
  expectPlan(13, 9);
  table.s.turn(spice, 15);
  expectPlan(13, 10);
});

test('manual spice releases the reservation and keeps the payment manual', () => {
  const table = station();
  table.plan(2);
  expectPlan(3, 2);
  const coin = table.purse.takeObject();
  coin.zones = table.wheel.zones;
  table.s.dropOn(coin, table.wheel);
  table.expectBalances(0, 1);
  expect(table.state().wheels.White.spice).toBe(1);
  typeAmount(0, 3);
  table.s.flush();
  table.expectBalances(0, 1);
  expect(table.state().wheels.White.spice).toBe(1);
  expect(table.state().plans.White[0].guid).toBe(coin.getGUID());
});
