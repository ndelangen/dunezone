/* Ported from test-first-storm.py: the opening storm's private number stepper. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createStormTable } from './stormPrompt';
import type { StormTable } from './stormPrompt';

let t: StormTable;

beforeEach(() => {
  t = createStormTable();
});

afterEach(() => {
  t.s.uninstall();
});

const copy = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;

test('a sector-zero tie prefers the next crest counterclockwise', () => {
  t.start();
  t.expectVisibleTo('White', 'Red');
  t.g.Player.White.seated = false;
  t.changed();
  t.s.flush();
  t.expectVisibleTo('Red', 'Orange');
});

test('a late vacancy moves the dials to the nearest occupied crests', () => {
  t.start();
  t.choose('White', 17);
  t.adjust('Red', 6);
  const previous = t.buttons('Red').confirm!;
  t.g.onPlayerChangeColor('Grey');
  t.click('Red', previous);
  expect(t.distances).toHaveLength(0);
  t.s.runTable();
  t.expectVisibleTo('Red');
  expect(t.draft('Red')).toBe(6);
  t.g.Player.White.seated = false;
  t.s.runTable();
  t.expectVisibleTo('Red', 'Orange');
  expect([t.draft('Red'), t.draft('Orange')]).toEqual([10, 10]);
});

test('a late replacement resets both choices and retires the old confirm button', () => {
  t.start();
  t.g.onPlayerChangeColor('Red');
  t.s.runTable();
  t.adjust('Red', 17);
  const confirm = t.buttons('Red').confirm!;
  t.choose('White', 3);
  t.g.Player.Red.steam_id = 'new-red';
  t.s.runTable();
  t.expectVisibleTo('Red', 'White');
  expect([t.draft('Red'), t.draft('White')]).toEqual([10, 10]);
  t.click('Red', confirm);
  t.choose('White', 4);
  expect(t.distances).toHaveLength(0);
  t.choose('Red', 5);
  expect(t.distances).toEqual([9]);
});

test('a hotseat redraws only the outstanding prompt', () => {
  t.start();
  t.choose('White', 9);
  t.adjust('Red', 15);
  t.panelXml = '';
  t.g.onPlayerTurn(t.g.Player.Red, t.g.Player.White);
  t.s.flush(2);
  t.expectVisibleTo('Red');
  expect(t.draft('Red')).toBe(15);
  t.s.runTable();
  t.click('Red', t.buttons('Red').confirm!);
  expect(t.distances).toEqual([24]);
});

test('deleting the medallion does not strand a spin', () => {
  t.start();
  t.choose('White', 8);
  t.choose('Red', 13);
  t.medal.isDestroyed = () => true;
  t.landed!();
  expect(t.finished).toBe(1);
  expect(t.play.opening.spinning).toBeUndefined();
  expect(t.holds).toEqual([true, false]);
});

test('the prompts outlive a deleted medallion while waiting for the marker', () => {
  t.start();
  t.choose('White', 11);
  t.markerReady = false;
  t.medal.isDestroyed = () => true;
  t.medal.setDescription = () => {
    throw new Error('Deleted medallion');
  };
  t.choose('Red', 8);
  expect(t.panelXml).toBe('');
  t.markerReady = true;
  t.s.flush(15);
  expect(t.distances).toEqual([19]);
  t.landed!();
  expect(t.finished).toBe(1);
  expect(t.holds).toEqual([true, false]);
});

test('random submits at once and leaves the other draft alone', () => {
  t.start();
  const rolls = [0, 20];
  t.s.useRandom((low, high) => {
    expect([low, high]).toEqual([0, 20]);
    const roll = rolls.shift();
    if (roll === undefined) {
      throw new Error('No roll left');
    }
    return roll;
  });
  const [white, red] = [t.buttons('White'), t.buttons('Red')];
  t.adjust('White', 19);
  t.adjust('Red', 14);
  t.click('White', white.random!);
  t.expectVisibleTo('Red');
  expect(t.draft('Red')).toBe(14);
  expect(t.distances).toHaveLength(0);
  t.click('White', white.random!);
  t.click('White', white.confirm!);
  t.click('Red', red.random!);
  expect(t.panelXml).toBe('');
  expect(t.distances).toEqual([20]);
});

function expectButtonsIgnored(actor: string, owner: string, drafts: [number, number]) {
  for (const button of Object.values(t.buttons(owner))) {
    t.click(actor, button);
    t.expectVisibleTo('White', 'Red');
    expect([t.draft('White'), t.draft('Red')]).toEqual(drafts);
  }
}

function expectPrivateDraft(owner: string, value: number) {
  for (const pad of t.panels()) {
    if ([...pad.querySelectorAll('Text')].some((text) => (text.textContent ?? '').includes(String(value)))) {
      expect(pad.getAttribute('visibility')).toBe(owner);
    }
  }
}

test('only the selected players can choose and the answers stay private', () => {
  t.start();
  const save = copy(t.play);
  t.reopen('Grey');
  t.reopen('Orange');
  for (const color of ['Grey', 'Orange', 'Blue']) {
    expectButtonsIgnored(color, 'White', [10, 10]);
  }
  t.adjust('White', 13);
  expect(copy(t.play)).toEqual(save);
  t.expectVisibleTo('White', 'Red');
  expectPrivateDraft('White', 13);
  t.click('White', t.buttons('White').confirm!);
  expect(copy(t.play)).toEqual(save);
  t.expectVisibleTo('Red');
  expect(t.draft('Red')).toBe(10);
  t.choose('Red', 16);
  expect(t.distances).toEqual([29]);
  for (const text of [...t.descriptions, ...t.messages.map((m) => m.message)]) {
    expect(text).not.toMatch(/\b(13|16|29)\b/);
  }
  expect(copy(t.play.opening)).toEqual({ index: 5, spinning: true });
});

function swapFirstTwoCrests() {
  const ring = t.play.ring as number[];
  [ring[0], ring[1]] = [ring[1]!, ring[0]!];
}

test('two players exchanging sectors keep their choices', () => {
  t.start();
  const buttons = t.buttons('Red');
  t.adjust('Red', 14);
  t.choose('White', 2);
  swapFirstTwoCrests();
  t.changed();
  t.s.flush(2);
  t.expectVisibleTo('Red');
  expect(t.buttons('Red')).toEqual(buttons);
  expect(t.draft('Red')).toBe(14);
  t.click('Red', buttons.confirm!);
  expect(t.distances).toEqual([16]);
});

test('both confirmations count if their crests just swapped', () => {
  t.start();
  t.adjust('Red', 14);
  t.choose('White', 2);
  swapFirstTwoCrests();
  t.changed();
  t.click('Red', t.buttons('Red').confirm!);
  t.s.flush(2);
  expect(t.distances).toEqual([16]);
  expect(t.panelXml).toBe('');
});

test('a new occupant invalidates the old buttons and answers', () => {
  t.start();
  const previous = { White: t.buttons('White'), Red: t.buttons('Red') };
  t.choose('White', 19);
  t.changed();
  t.g.Player.White.steam_id = 'replacement';
  t.s.flush(2);
  t.expectVisibleTo('White', 'Red');
  for (const [color, buttons] of Object.entries(previous)) {
    const now = new Set(Object.values(t.buttons(color)));
    for (const id of Object.values(buttons)) {
      expect(now.has(id)).toBe(false);
    }
    t.click(color, buttons.confirm!);
  }
  expect(t.distances).toHaveLength(0);
  t.choose('Red', 3);
  expect(t.distances).toHaveLength(0);
  t.choose('White', 4);
  expect(t.distances).toEqual([7]);
});

test('a disconnect before the roster refresh discards the first answer', () => {
  t.start();
  t.choose('White', 17);
  t.changed();
  t.g.Player.White.seated = false;
  t.click('Red', t.buttons('Red').confirm!);
  expect(t.distances).toHaveLength(0);
  t.s.flush(2);
  t.choose('Red', 3);
  t.choose('Orange', 6);
  expect(t.distances).toEqual([9]);
});

test('a disconnect rejects an in-flight confirmation on the old roster', () => {
  t.start();
  t.choose('White', 17);
  t.adjust('Red', 2);
  const confirm = t.buttons('Red').confirm!;
  t.g.onPlayerDisconnect(t.g.Player.White);
  t.click('Red', confirm);
  expect(t.distances).toHaveLength(0);
  expect(t.panelXml).toBeFalsy();
  t.g.Player.White.seated = false;
  t.s.flush(2);
  t.expectVisibleTo('Red', 'Orange');
  t.click('Red', confirm);
  t.choose('Red', 3);
  t.choose('Orange', 6);
  expect(t.distances).toEqual([9]);
});

test('an anonymous replacement cannot inherit a pending spin', () => {
  t.g.Player.Red.steam_id = '0';
  t.markerReady = false;
  t.start();
  t.choose('White', 11);
  t.choose('Red', 7);
  t.g.onPlayerDisconnect(t.g.Player.Red);
  t.g.onPlayerChangeColor('Red');
  t.markerReady = true;
  t.s.flush(15);
  expect(t.distances).toHaveLength(0);
  t.expectVisibleTo('White', 'Red');
  expect([t.draft('White'), t.draft('Red')]).toEqual([10, 10]);
});

test('another disconnect preserves the answers and a started spin', () => {
  t.start();
  t.choose('White', 8);
  t.g.onPlayerDisconnect(t.g.Player.Blue);
  t.s.flush(2);
  t.expectVisibleTo('Red');
  t.choose('Red', 3);
  t.g.onPlayerDisconnect(t.g.Player.White);
  t.s.flush(2);
  t.landed!();
  expect(t.distances).toEqual([11]);
  expect(t.finished).toBe(1);
});

test('a marker retry rechecks who owns the nearest crests', () => {
  t.markerReady = false;
  t.start();
  t.choose('White', 13);
  t.choose('Red', 14);
  expect(t.distances).toHaveLength(0);
  expect(t.play.opening.spinning).toBeUndefined();
  t.s.flush(14);
  t.changed();
  t.g.Player.Red.steam_id = 'new-red';
  t.markerReady = true;
  t.s.flush(1);
  expect(t.distances).toHaveLength(0);
  t.s.flush(1);
  t.choose('White', 3);
  t.choose('Red', 4);
  expect(t.distances).toEqual([7]);
});

test('the prompt waits for two factions and ignores spectators', () => {
  for (const color of ['Red', 'Orange', 'Blue']) {
    t.g.Player[color].seated = false;
  }
  t.start();
  t.reopen('Grey');
  expect(t.panelXml).toBe('');
  expect(t.distances).toHaveLength(0);
  t.g.Player.Blue.seated = true;
  t.changed();
  t.s.flush(2);
  t.expectVisibleTo('White', 'Blue');
});

test('a reload during the spin finishes once at the saved sector', () => {
  t.start();
  t.choose('White', 7);
  t.choose('Red', 2);
  const saved = copy(t.play);
  expect(saved.storm).toBe(9);
  expect(saved.opening.spinning).toBe(true);
  t.run();
  t.play = saved;
  t.start();
  expect(t.panelXml).toBe('');
  expect(t.distances).toHaveLength(0);
  expect(t.finished).toBe(1);
  expect(t.play.storm).toBe(9);
  expect(t.play.opening.spinning).toBeUndefined();
  expect(t.holds).toEqual([true, false]);
});
