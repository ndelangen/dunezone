/* Ported from test-battle-payment.py: battle payments from a revealed planner to the bank. */
import { afterEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleTable } from './battle';
import type { BattleMode, BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';

let b: BattleTable | undefined;

afterEach(() => {
  b?.s.uninstall();
  b = undefined;
});

function battle(mode: BattleMode = 'advanced', free = false) {
  b?.s.uninstall();
  b = createBattleTable(mode, free);
  return b;
}

test('the adjusted strength discloses the cost, but only the crest pays, once', () => {
  const { s, wheel, crest, plan, expectBalances, expectReveal, load, state } = battle();
  plan();
  s.game.onObjectNumberTyped(wheel, 'White', 6);
  expect(wheel.xml).toContain('>2<');
  expect(wheel.xml).toContain('>6<');
  for (const label of parseXml(wheel.xml).documentElement.children) {
    expect(label.getAttribute('visibility')).toBe('White');
  }
  expect(wheel.data.Nickname).not.toContain('2 spice');
  expect(wheel.data.Description).not.toContain('2 spice');
  s.dropOn(crest, wheel);
  s.flip(wheel, 5);
  s.dropOn(crest, wheel);
  expectBalances();
  expectReveal();
  wheel.UI.setXml('');
  load(state());
  expectReveal();
  expectBalances();
  s.dropOn(crest, wheel, 'White', 0);
  s.dropOn(crest, wheel);
  expectBalances(2);
  wheel.UI.setXml('');
  load(state());
  expectReveal(true);
  s.dropOn(crest, wheel);
  expectBalances(2);
  s.flip(wheel);
  plan(1);
  s.flip(wheel);
  s.dropOn(crest, wheel);
  expectBalances(3);
});

test('a helper pays the revealed wheel with its own crest and purse', () => {
  const { s, wheel, crest, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  expect(wheel.data.Description).toContain("drop White's crest here to pay 2 spice");
  /* A crest from the wrong faction cannot pay this wheel. */
  s.dropOn(s.find('dz:faction:2'), wheel, 'White');
  s.dropOn(s.find('dz:faction:2'), wheel, 'Red');
  expectBalances();
  s.dropOn(crest, wheel, 'Red');
  expectBalances(2);
  expect(wheel.xml).toContain('>Paid 2<');
  expect(s.messages.public).toContain('White paid 2 spice to the bank for battle.');
  s.dropOn(crest, wheel, 'White');
  expectBalances(2);
});

test('a drop from an empty seat does not trigger a payment', () => {
  const { s, g, wheel, crest, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  g.Player.Red.seated = false;
  s.dropOn(crest, wheel, 'Red');
  expectBalances();
});

test('a typed order takes precedence', () => {
  const { s, g, wheel, crest, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  expect(g.onObjectNumberTyped(crest, 'White', 1)).toBe(true);
  s.dropOn(crest, wheel);
  expectBalances();
  s.dropOn(crest, wheel);
  expectBalances(2);
});

test("another player's typed amount leaves the wheel available", () => {
  const { s, g, wheel, crest, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  expect(g.onObjectNumberTyped(crest, 'Red', 1)).toBe(true);
  s.dropOn(crest, wheel, 'White');
  expectBalances(2);
  expect(crest.xml).toContain('Pay 1');
  expect(crest.xml).toContain('visibility="Red"');
});

test('a split payment retires the offer immediately', () => {
  for (const target of ['dz:bank', 'dz:faction:2']) {
    const { s, g, wheel, crest, purse, bank, plan, load, state } = battle();
    plan();
    s.flip(wheel);
    expect(g.onObjectNumberTyped(crest, 'White', 1)).toBe(true);
    s.dropOn(crest, s.find(target), 'White', 0);
    s.dropOn(crest, wheel);
    load(state());
    s.dropOn(crest, wheel);
    expect(purse.getQuantity(), target).toBe(9);
    expect(bank.deposits).toBe(Number(target === 'dz:bank'));
    expect(s.find('dz:purse:2').getQuantity()).toBe(3);
    const stacks = s.objects().filter((o) => ((o.memo as string | undefined) ?? '').startsWith('dz:payment:'));
    expect(stacks).toHaveLength(Number(target === 'dz:faction:2'));
    expect(wheel.data.Description).not.toContain("drop White's crest");
    expect(wheel.data.Description).toContain('by hand');
    expect(crest.getPosition().z).not.toBe(wheel.getPosition().z);
  }
});

test('a lost delivery callback allows a reset but no retry', () => {
  const { s, wheel, crest, purse, plan, expectBalances, expectManualSettlement } = battle();
  plan();
  s.flip(wheel);
  const take = purse.takeObject;
  const delayed: (() => void)[] = [];
  purse.takeObject = (params: Data) => {
    const callback = params.callback_function;
    params.callback_function = undefined;
    const coin = take(params);
    delayed.push(() => callback(coin));
    return coin;
  };
  s.dropOn(crest, wheel, 'White', 5);
  s.rotate(wheel, 0, true, 'Red', 1);
  expect(wheel.data.Description).toContain('Moving spice');
  s.flush();
  expectManualSettlement();
  s.dropOn(crest, wheel);
  expectBalances(0, 2);
  s.flip(wheel);
  expect(wheel.xml).toBe('');
  for (const callback of delayed) {
    callback();
  }
  expectBalances(0, 2);
});

test('a delayed reveal cannot arm a later battle', () => {
  for (const leaveFirst of [true, false]) {
    const { s, wheel, crest, plan, expectBalances, load, state } = battle();
    plan();
    const step = state().phaseStep as number;
    const phase = s.find(`dz:phase:${step + 1}`);
    if (leaveFirst) {
      phase.menu['Next phase']('White');
      s.flush();
    }
    s.flip(wheel, 1);
    if (!leaveFirst) {
      phase.menu['Next phase']('White');
      s.flush(22);
    }
    expect(state().phaseStep).toBe(step + 1);
    s.find(`dz:phase:${step + 2}`).menu['Previous phase']('White');
    s.flush(1);
    expect(state().phaseStep).toBe(step);
    expect(state().wheels.White.opening).toBeTruthy();
    s.discardCallbacks();
    load(state());
    expect(state().wheels.White.revealed).toBeTruthy();
    s.dropOn(crest, wheel);
    expectBalances();
  }
});

test('the seal hides the price until both wheels open', () => {
  const { s, wheel, crest, plan, expectBalances } = battle();
  plan();
  const other = s.find('dz:wheel:Red:advanced');
  other.setPosition([5, 0.9, 0]);
  s.flip(wheel);
  expect(wheel.xml).toContain('>SEALED<');
  expect(wheel.xml).not.toContain('>2<');
  expect(wheel.data.Description).not.toContain('2 spice');
  s.dropOn(crest, wheel);
  expectBalances();
  s.rotate(other, 0, true, 'Red');
  expect(wheel.xml).toContain('>2<');
  s.dropOn(crest, wheel);
  expectBalances(2);
});

test('a reload during the transfer never retries', () => {
  const { s, wheel, crest, plan, expectBalances, expectManualSettlement, load, state } = battle();
  plan();
  s.flip(wheel);
  s.dropOn(crest, wheel, 'White', 0);
  expectBalances(0, 2);
  s.discardCallbacks();
  load(state());
  s.dropOn(crest, wheel);
  expectBalances(0, 2);
  expectManualSettlement();
});

test('a partial delivery to a legacy finite bank leaves the balance to the players', () => {
  const b = battle();
  const { s, wheel, crest, purse, plan, expectManualSettlement, load, state } = b;
  const data = JSON.parse(JSON.stringify(b.bank.data)) as Data;
  data.Name = 'Custom_Model_Bag';
  data.CustomMesh.TypeIndex = 6;
  data.Bag = { Order: 1 };
  data.ContainedObjects = Array.from({ length: 100 }, () =>
    JSON.parse(JSON.stringify(b.bank.data.ContainedObjects[0]))
  );
  b.bank.destruct();
  const bank: FakeObject = s.spawnObjectData({ data });
  b.bank = bank;
  load(state());
  plan();
  s.flip(wheel);
  const deposit = bank.putObject;
  bank.putObject = (coin: FakeObject) => (bank.getQuantity() === 100 ? deposit(coin) : undefined);
  s.dropOn(crest, wheel);
  bank.putObject = deposit;
  expect([purse.getQuantity(), bank.getQuantity()]).toEqual([9, 101]);
  s.dropOn(crest, wheel);
  expect([purse.getQuantity(), bank.getQuantity()]).toEqual([9, 101]);
  expect(s.find('dz:purse:2').getQuantity()).toBe(3);
  expectManualSettlement();
});

test('returning to battle cannot reopen an old payment', () => {
  const { s, wheel, crest, plan, expectBalances, state } = battle();
  plan();
  s.flip(wheel);
  const step = state().phaseStep as number;
  s.find(`dz:phase:${step + 1}`).menu['Next phase']('White');
  s.flush();
  expect(state().phaseStep).toBe(step + 1);
  s.find(`dz:phase:${step + 2}`).menu['Previous phase']('White');
  s.flush();
  expect(state().phaseStep).toBe(step);
  s.dropOn(crest, wheel);
  expectBalances();
});

test('only a public wheel and a funded purse can pay', () => {
  const b = battle();
  const { s, wheel, crest, purse, plan, expectBalances } = b;
  plan();
  s.flip(wheel);
  wheel.held_by_color = 'White';
  s.dropOn(crest, wheel);
  wheel.held_by_color = '';
  wheel.zones = [b.private];
  s.dropOn(crest, wheel);
  expectBalances();
  wheel.zones = [];
  const loose = Array.from({ length: 9 }, () => purse.takeObject());
  s.dropOn(crest, wheel);
  expectBalances(0, 9);
  purse.putObject(loose.pop());
  s.dropOn(crest, wheel);
  expectBalances(2, 8);
});

test('physical spice already committed counts as paid', () => {
  const { s, g, wheel, crest, purse, plan, expectBalances, atStations, load, state } = battle();
  atStations();
  const beacon = s.find('dz:beacon');
  g.onObjectPickUp('White', beacon);
  beacon.setPosition([0, 1, 0]);
  g.onObjectDrop('White', beacon);
  s.flush();
  s.flip(s.find('dz:battle:left'));
  s.dropOn(s.find('dz:faction:2'), s.find('dz:battle:right'), 'Red');
  plan();
  const spice = purse.takeObject();
  spice.zones = wheel.zones;
  const guid = spice.getGUID();
  s.dropOn(spice, wheel, 'White');
  expect((state().plans.White as Data[]).map((entry) => [entry.guid, entry.kind])).toEqual([[guid, 'spice']]);
  s.flip(s.find('dz:battle:left'));
  s.rotate(s.find('dz:battle:right'), 0, true, 'Red');
  expect(state().wheels.White.revealed).toBeTruthy();
  expect(spice.getGUID()).toBe(guid);
  expect(spice.isDestroyed()).toBe(false);
  const display = s.find('dz:reveal:White:advanced');
  expect(Math.abs(spice.getPosition().z - display.getPosition().z)).toBeLessThan(4);
  load(state());
  s.dropOn(crest, display);
  expectBalances(0, 1);
});

test('a helper can set aside spice after the reveal for a manual payment', () => {
  const { s, wheel, crest, purse, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  /* A flip at yaw zero reverses the local X and Y axes. */
  wheel.positionToWorld = (point: Data) => {
    const [x, y, z] = Array.isArray(point) ? point : [point.x, point.y, point.z];
    return Object.assign([-x, 0.9 - y, z], { x: -x, y: 0.9 - y, z });
  };
  const coin = purse.takeObject();
  s.dropOn(coin, wheel, 'Red');
  expect(coin.getPosition().x).not.toBe(0);
  s.dropOn(crest, wheel);
  expectBalances(0, 1);
});

test('spice dropped during the flip disables the payment', () => {
  const { s, wheel, crest, purse, plan, expectBalances } = battle();
  plan();
  s.flip(wheel, 1);
  s.dropOn(purse.takeObject(), wheel, 'Red');
  s.dropOn(crest, wheel);
  expectBalances(0, 1);
});

test('a loose spice stack on a revealed wheel disables the payment', () => {
  const { s, wheel, crest, purse, plan, expectBalances } = battle();
  plan();
  s.flip(wheel);
  const stack = s.spawnObjectData({ data: { Name: 'Stack', Transform: {}, ContainedObjects: [] } });
  stack.putObject(purse.takeObject());
  stack.putObject(purse.takeObject());
  s.dropOn(stack, wheel);
  s.dropOn(crest, wheel);
  expectBalances(0, 2);
  expect(wheel.data.Description).toContain('by hand');
});

test('basic, zero and free plans cost nothing', () => {
  for (const [mode, free] of [
    ['basic', false],
    ['advanced', false],
    ['advanced', true],
    ['gf92', true],
  ] as const) {
    const { s, wheel, crest, plan, expectBalances, state } = battle(mode, free);
    plan(0);
    s.flip(wheel);
    const planned = state().wheels.White;
    expect(planned.revealed, `${mode} ${free}`).toBeTruthy();
    expect(planned.spice).toBe(0);
    s.dropOn(crest, wheel);
    expectBalances();
  }
});

test('the ruleset decides the price', () => {
  for (const [mode, spend, price] of [
    ['gf92', 2, 2],
    ['kiss', 0, 1],
  ] as const) {
    const { s, wheel, crest, plan, expectBalances } = battle(mode);
    plan(spend);
    s.flip(wheel);
    expectBalances();
    s.dropOn(crest, wheel);
    expectBalances(price);
    if (mode === 'gf92') {
      expect(wheel.xml).toContain('+1');
    }
  }
});
