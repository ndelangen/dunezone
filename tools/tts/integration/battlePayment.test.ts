/* Ported from test-battle-payment.py: spice committed to a battle plan and the bank. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createBattleTable } from './battle';
import type { BattleMode, BattleTable } from './battle';
import { createBattleStage } from './battleStage';
import type { Data } from './fakeTable';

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

/* White takes the left side and Red the right on the battle panel. */
function claimed(table: BattleTable) {
  const stage = createBattleStage(table);
  stage.claim();
  return stage;
}

test('basic, zero and free plans cost nothing', () => {
  for (const [mode, free] of [
    ['basic', false],
    ['advanced', false],
    ['advanced', true],
    ['gf92', true],
  ] as const) {
    const table = battle(mode, free);
    const stage = claimed(table);
    table.plan(0);
    /* Marking both sides ready starts the countdown that reveals both plans. */
    stage.flip('left');
    stage.flip('right', 'Red');
    const planned = table.state().wheels.White;
    expect(planned.revealed, `${mode} ${free}`).toBeTruthy();
    expect(planned.spice).toBe(0);
    table.expectBalances();
  }
});

test('the ruleset decides the price', () => {
  for (const [mode, spend, price] of [
    ['gf92', 2, 2],
    ['kiss', 0, 1],
  ] as const) {
    const table = battle(mode);
    const stage = claimed(table);
    table.plan(spend);
    table.expectBalances(0, price);
    stage.flip('left');
    stage.flip('right', 'Red');
    expect(table.state().wheels.White.revealed, mode).toBeTruthy();
    table.expectBalances(price);
    if (mode === 'gf92') {
      expect(table.s.find('dz:reveal:White:gf92').xml).toContain('+1');
    }
  }
});

test('a bank that takes only part of the reserved spice asks the players to settle by hand', () => {
  const table = battle();
  const stage = claimed(table);
  const { s, bank, purse } = table;
  table.plan(2);
  const publicLines: string[] = [];
  s.game.printToAll = (text: string) => publicLines.push(text);
  const deposit = bank.putObject;
  let taken = 0;
  bank.putObject = (coin: unknown) => (taken++ === 0 ? deposit(coin) : undefined);
  stage.flip('left');
  stage.flip('right', 'Red');
  const dial = table.state().wheels.White;
  expect(dial.revealed).toBeTruthy();
  expect(dial.payment.status).toBe('check');
  expect(bank.deposits).toBe(1);
  /* The coin the bank refused goes back to the case. */
  expect(purse.getQuantity()).toBe(9);
  expect(publicLines).toContain('White paid 1 of 2 spice. Check the balance by hand.');
  expect(s.find('dz:reveal:White:advanced').data.Description).toContain(
    "Check White's spice case and the bank before settling by hand."
  );
});
