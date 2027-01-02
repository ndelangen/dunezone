/* Ported from test-prompt.py: the table's prompts through delayed UI callbacks. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { modal } from '../runtime/modal';
import * as prompt from '../runtime/prompt';
import { byText, createStormTable } from './stormPrompt';
import type { StormTable } from './stormPrompt';

let t: StormTable;

beforeEach(() => {
  t = createStormTable({ prompts: true });
});

afterEach(() => {
  t.s.uninstall();
});

const panels = () =>
  Object.fromEntries(t.panels().map((panel) => [panel.getAttribute('id')!, panel])) as Record<string, Element>;
const ui = () => t.g.UI;

function click(color: string, action: string) {
  const matching = t.panels().filter((pad) => pad.getAttribute('visibility') === color);
  expect(matching, color).toHaveLength(1);
  const buttons = [...matching[0]!.querySelectorAll('Button')].filter((item) =>
    item.getAttribute('id')!.endsWith('_' + action)
  );
  expect(buttons, action).toHaveLength(1);
  const button = buttons[0]!;
  t.g[button.getAttribute('onClick')!](t.g.Player[color], '', button.getAttribute('id'));
}

const closeButton = (panel: Element) =>
  [...panel.querySelectorAll('Button')].find((button) => button.textContent === 'Close')!;

test('the bid panels fade once and close independently', () => {
  t.bidding();
  t.history('White');
  t.s.flush(1);
  t.openOptions('Red');
  const opened = panels();
  expect(opened.bidJournal_White!.getAttribute('active')).not.toBe('false');
  expect(opened.bidOptions_Red!.getAttribute('active')).toBe('false');
  t.s.flush(1);
  t.pay(true);
  t.s.flush(1);
  expect(t.shown).toEqual(['bidJournal_White', 'bidOptions_Red', 'bidPayment']);
  expect(t.mounts).toBe(3);
  expect(t.uiAssets).toEqual([{ name: 'crest', url: 'crest.png' }]);
  t.closeOptions('Red', closeButton(opened.bidOptions_Red!).getAttribute('id')!);
  t.history('White', 'journal_White_close');
  t.pay(false);
  expect(t.hidden).toEqual(['bidOptions_Red', 'bidJournal_White', 'bidPayment']);
  expect(t.mounts).toBe(3);
  expect(t.panelXml).toBeTruthy();
  t.s.flush(12);
  expect(t.panelXml).toBe('');
  expect(Object.keys(t.uiAssets as object)).toHaveLength(0);
});

test('the bid panels wait for loading and leave the next prompt alone', () => {
  t.bidding();
  ui().loading = true;
  t.history('White');
  t.openOptions('Red');
  t.pay(true);
  t.s.flush(3);
  expect(t.shown).toHaveLength(0);
  const loaded = panels();
  for (const panel of Object.values(loaded)) {
    expect(panel.getAttribute('showAnimation')).toBe('FadeIn');
    expect(panel.getAttribute('hideAnimation')).toBe('FadeOut');
    expect(panel.getAttribute('active')).toBe('false');
  }
  ui().loading = false;
  t.s.flush(2);
  expect([...t.shown].sort(byText)).toEqual(['bidJournal_White', 'bidOptions_Red', 'bidPayment']);
  t.pay(false);
  t.closeOptions('Red', closeButton(loaded.bidOptions_Red!).getAttribute('id')!);
  t.history('White', 'journal_White_close');
  for (const [name, panel] of Object.entries(loaded)) {
    const duration = Number(t.attributes[name]!.animationDuration);
    expect(duration, name).toBeGreaterThan(0);
    expect(duration, name).toBeLessThan(Number(panel.getAttribute('animationDuration')));
  }
  t.start();
  t.s.flush(12);
  expect(Object.keys(panels()).sort(byText)).toEqual(['stormPad_Red', 'stormPad_White']);
});

test('external XML survives a pending bid entrance and exit', () => {
  t.bidding();
  t.history('White');
  const other = '<Panel id="other"/>';
  ui().setXml(other);
  t.s.flush(2);
  t.history('White', 'journal_White_close');
  expect(t.shown).toHaveLength(0);
  expect(t.hidden).toHaveLength(0);
  expect(t.panelXml).toBe(other);
  t.history('White');
  t.s.flush(2);
  t.history('White', 'journal_White_close');
  expect(t.hidden).toEqual(['bidJournal_White']);
  ui().setXml(other);
  t.s.flush(12);
  expect(t.panelXml).toBe(other);
});

test('only the intended player sees each dialog and can still use the table outside it', () => {
  function check(pad: Element, owner: string) {
    expect(pad.getAttribute('visibility')).toBe(owner);
    expect(pad.getAttribute('color')).toBe(modal.backdrop);
    expect(pad.getAttribute('raycastTarget')).toBe('false');
    const frame = pad.firstElementChild!;
    expect(frame.getAttribute('color')).toBe(modal.background);
    expect(frame.getAttribute('raycastTarget')).toBe('true');
    expect(frame.querySelector('Button[id$="_confirm"]')?.getAttribute('colors')).toBe(modal.accent.colors);
  }
  t.predict();
  check(panels().predictionPad!, 'White');
  t.start();
  for (const color of ['White', 'Red']) {
    check(t.pad(color), color);
    expect(t.pad(color).querySelector('Text[id^="stormValue_"]')?.getAttribute('visibility')).toBe(color);
  }
});

test('the prediction waits for its art and fades after the last edit', () => {
  ui().loading = true;
  t.predict();
  const pad = panels().predictionPad!;
  expect(pad.getAttribute('active')).toBe('false');
  expect(pad.getAttribute('showAnimation')).toBe('Grow');
  t.s.flush(4);
  expect(t.shown).toHaveLength(0);
  ui().loading = false;
  t.s.flush(1);
  expect(t.shown).toEqual(['predictionPad']);
  const assets = structuredClone(t.uiAssets);
  click('White', 'pick2');
  click('White', 'plus');
  const edited = panels().predictionPad!;
  expect(edited.getAttribute('active')).not.toBe('false');
  expect(edited.getAttribute('hideAnimation')).toBe('FadeOut');
  expect(t.uiAssets).toEqual(assets);
  click('White', 'confirm');
  expect(t.hidden).toEqual(['predictionPad']);
  const duration = Number(t.attributes.predictionPad!.animationDuration);
  expect(duration).toBeGreaterThan(0);
  expect(duration).toBeLessThan(Number(pad.getAttribute('animationDuration')));
  t.s.flush(duration * 60 - 1);
  expect(t.panelXml).toBeTruthy();
  t.s.flush(12);
  expect(t.panelXml).toBe('');
  expect(Object.keys(t.uiAssets as object)).toHaveLength(0);
  expect(t.shown).toEqual(['predictionPad']);
});

test('late storm dials wait for Options to close', () => {
  prompt.mount('<Panel id="setupOptions"/>');
  t.start();
  t.s.runTable();
  expect(Object.keys(panels())).toEqual(['setupOptions']);
  prompt.clear();
  t.s.runTable();
  t.expectVisibleTo('White', 'Red');
});

test('a late second seat opens both storm dials once without a show callback', () => {
  for (const color of ['Red', 'Orange', 'Blue']) {
    t.g.Player[color].seated = false;
  }
  t.start();
  t.g.onPlayerConnect(t.g.Player.Red);
  t.s.runTable();
  expect(t.panelXml).toBe('');
  expect(t.descriptions).toHaveLength(1);
  const mounts = t.mounts;
  t.g.Player.Red.seated = true;
  t.s.runTable(2);
  t.expectVisibleTo('White', 'Red');
  expect(t.mounts).toBe(mounts + 1);
  expect(t.shown).toEqual([]);
  for (const pad of t.panels()) {
    expect(pad.getAttribute('active')).not.toBe('false');
  }

  t.choose('White', 4);
  t.adjust('Red', 6);
  ui().setXml('');
  t.reopen('Red');
  t.s.flush(2);
  t.expectVisibleTo('Red');
  expect(t.pad('Red').getAttribute('active')).not.toBe('false');
  expect(t.draft('Red')).toBe(6);
  click('Red', 'confirm');
  expect(t.distances).toEqual([10]);
});

test('the first confirmation keeps the other storm panel live', () => {
  t.start();
  t.s.flush(1);
  expect([...t.shown].sort(byText)).toEqual(['stormPad_Red', 'stormPad_White']);
  click('White', 'confirm');
  expect(t.hidden).toEqual(['stormPad_White']);
  expect(t.mounts).toBe(1);
  click('Red', 'plus');
  expect(t.updatedValues.stormValue_Red).toBe('11');
  click('Red', 'confirm');
  expect(t.hidden).toEqual(['stormPad_White', 'stormPad_Red']);
  expect(t.distances).toEqual([21]);
  expect(t.mounts).toBe(1);
  t.s.flush(12);
  expect(t.panelXml).toBe('');
});

test('a late prediction load cannot show over the storm', () => {
  ui().loading = true;
  t.predict();
  t.s.flush(2);
  t.start();
  ui().loading = false;
  t.s.flush(12);
  expect([...t.shown].sort(byText)).toEqual(['stormPad_Red', 'stormPad_White']);
});

test("a previous fade cannot clear the next player's storm panel", () => {
  t.predict();
  t.s.flush(1);
  click('White', 'pick1');
  click('White', 'confirm');
  t.start();
  t.s.flush(1);
  click('White', 'confirm');
  t.g.onPlayerTurn(t.g.Player.Red, t.g.Player.White);
  t.s.flush(12);
  expect(Object.keys(panels())).toEqual(['stormPad_Red']);
  click('Red', 'confirm');
  expect(t.distances).toEqual([20]);
});

test('a hotseat redraw supersedes an unfinished mount', () => {
  t.start();
  t.s.flush(1);
  click('White', 'confirm');
  ui().loading = true;
  t.g.onPlayerTurn(t.g.Player.Red, t.g.Player.White);
  t.s.flush(3);
  t.g.onPlayerTurn(t.g.Player.White, t.g.Player.Red);
  t.s.flush(3);
  expect(t.mounts).toBe(3);
  ui().loading = false;
  t.s.flush(12);
  expect(t.shown).toEqual(['stormPad_White', 'stormPad_Red', 'stormPad_Red']);
  expect(Object.keys(panels())).toEqual(['stormPad_Red']);
});

test('a confirmation during loading cannot reopen a submitted panel', () => {
  t.start();
  ui().loading = true;
  click('White', 'confirm');
  ui().loading = false;
  t.s.flush(12);
  expect(t.shown).toEqual(['stormPad_Red']);
  expect(t.hidden).toHaveLength(0);
  click('Red', 'confirm');
  expect(t.distances).toEqual([20]);
});

test("a confirmation before the first frame cancels only that player's entrance", () => {
  t.start();
  click('Red', 'confirm');
  t.s.flush(1);
  expect(t.hidden).toEqual(['stormPad_Red']);
  expect(t.shown).toEqual(['stormPad_White']);
  expect(t.mounts).toBe(1);
  click('White', 'confirm');
  expect(t.distances).toEqual([20]);
});
