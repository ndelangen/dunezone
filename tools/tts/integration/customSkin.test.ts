import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { reachPlacement } from './battle';
import { clickControl } from './controls';
import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';
import { chooseSetupOption, openSetupOptions, setupPanel } from './setupOptions';

const skinFingerprint = 'a'.repeat(64);
const digest = 'b'.repeat(64);
const skin = { id: 'm'.repeat(32), name: 'Midnight & gold', front: `/published/custom-board-skins/${digest}/skin.jpg` };
const texture = '/published/files/' + 'c'.repeat(64) + '.png';
const files = { [`/api/tts/v1/images/custom-board-skins/${digest}/skin.png`]: texture };
const link = 'https://dune.zone/assets/skin/midnight';
const lookup = 'custom-skins/plain/midnight';

let table: TestSession;
let requests: string[];
let hint: string;

beforeEach(() => {
  const fixtures = responses();
  fixtures['rulesets/r'].board.skinFingerprint = skinFingerprint;
  fixtures['boards/plain'].skinFingerprint = skinFingerprint;
  fixtures[lookup] = { skinFingerprint, skin, files };
  requests = [];
  table = createTestSession(fixtures, {
    fetch(key) {
      if (key.startsWith('custom-skins/')) {
        requests.push(key);
      }
      return fixtures[key];
    },
  });
  table.load(JSON.stringify({ stage: 'draft', count: 2, rule: 'kiss' }));
  table.game.Player.Red.seated = true;
  hint = '';
  table.game.UI.setValue = (id: string, value: string) => {
    if (id === 'setupHint') {
      hint = value;
    }
  };
  openSetupOptions(table, 'draft');
  selectCustom();
});

afterEach(() => {
  table.uninstall();
});

function selectCustom() {
  const panel = setupPanel(table);
  expect(panel.querySelector('Button[id^="setupOption_custom_"]')).toBeNull();
  expect(panel.querySelector('InputField[id^="setupOption_link_"]')).toBeNull();
  chooseSetupOption(table, 'skinPrev', 'Red');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe('Custom');
}

function linkField() {
  const field = setupPanel(table).querySelector('InputField[id^="setupOption_link_"]');
  expect(field?.getAttribute('onValueChanged')).toBe('setupSkinInput');
  expect(field?.getAttribute('onSubmit')).toBe('submitSkinLink');
  return field!.getAttribute('id')!;
}

function paste(value: string, color = 'Red') {
  table.game.setupSkinInput(table.game.Player[color], value, linkField());
}

function preview() {
  return (table.ui.assets as CustomAsset[]).find((asset) => asset.name === 'setupMapFinish')?.url;
}

function startPlay() {
  chooseSetupOption(table, 'cancel');
  table.flip(table.find('dz:draft:crest:1'));
  table.flip(table.find('dz:draft:crest:2'));
  clickControl(table, 'dz:draft:start');
  table.flip(table.find('dz:swap:crest:1'));
  reachPlacement(table);
}

test('Load shares the guest’s preview and Confirm saves the same texture for the deal', () => {
  const before = table.state();
  paste(link + '?from=draft');
  paste('https://dune.zone/assets/skin/other', 'White');
  expect(requests).toEqual([]);
  chooseSetupOption(table, 'load', 'Red');
  table.game.onUpdate();
  expect(requests).toEqual([lookup]);
  expect(preview()).toBe('https://dune.zone' + texture);
  expect(setupPanel(table).textContent).toContain(skin.name);
  expect(table.state()).toEqual(before);
  chooseSetupOption(table, 'confirm', 'White');
  expect(table.state()).toMatchObject({ skin: skin.id, files });
  expect(table.ui.xml).toBe('');

  table.game.Player.Red.seated = false;
  table.load(table.save());
  openSetupOptions(table, 'draft');
  expect(preview()).toBe('https://dune.zone' + texture);
  startPlay();
  expect(table.find('dz:terrain:1').data.CustomMesh.DiffuseURL).toBe('https://dune.zone' + texture);
  expect(requests).toEqual([lookup]);
});

function loadGuestSkin() {
  paste(link);
  chooseSetupOption(table, 'load', 'Red');
  table.game.onUpdate();
  expect(preview()).toBe('https://dune.zone' + texture);
}

test('Cancel discards the preview for everyone', () => {
  const before = table.state();
  loadGuestSkin();
  chooseSetupOption(table, 'cancel');
  expect(table.state()).toEqual(before);
  const reopened = openSetupOptions(table, 'draft', 'Red');
  expect(preview()).toBeUndefined();
  expect(reopened.querySelector('InputField')).toBeNull();
  expect(reopened.textContent).not.toContain(skin.name);
});

test('Confirm cannot apply the previous preview while another link is being edited', () => {
  const before = table.state();
  loadGuestSkin();
  selectCustom();
  paste('https://example.invalid/assets/skin/dawn', 'White');
  chooseSetupOption(table, 'confirm');
  expect(table.state()).toEqual(before);
  expect(setupPanel(table).querySelector('InputField')).not.toBeNull();
  expect(requests).toEqual([lookup]);
});

test('the arrows cycle through Classic, the linked skins and Custom', () => {
  const arrow = 'Button[id^="setupOption_skinNext_"]';
  const position = setupPanel(table).querySelector(arrow)!.getAttribute('position');
  for (const name of ['Classic', 'Test', 'Other', 'Custom']) {
    chooseSetupOption(table, 'skinNext');
    const panel = setupPanel(table);
    expect(panel.querySelector('#setupSkin')?.textContent).toBe(name);
    expect(panel.querySelector(arrow)!.getAttribute('position')).toBe(position);
    expect(panel.querySelector('InputField') !== null).toBe(name === 'Custom');
    expect(panel.querySelector('Button[id^="setupOption_load_"]') !== null).toBe(name === 'Custom');
  }
  expect(requests).toEqual([]);
});

test('the guest’s preview sits between Custom and Classic until confirmed', () => {
  loadGuestSkin();
  selectCustom();
  chooseSetupOption(table, 'skinNext');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe(skin.name);
  chooseSetupOption(table, 'skinNext');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe('Classic');
  expect(preview()).toBeUndefined();
  chooseSetupOption(table, 'skinPrev', 'Red');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe(skin.name);
  expect(preview()).toBe('https://dune.zone' + texture);
  chooseSetupOption(table, 'confirm');
  expect(table.state()).toMatchObject({ skin: skin.id, files });
  expect(requests).toEqual([lookup]);
});

test('a board with no linked skins still accepts a custom link', () => {
  table.fixtures['rulesets/r'].board.skins = [];
  table.load(table.save());
  openSetupOptions(table, 'draft');
  selectCustom();
  loadGuestSkin();
  chooseSetupOption(table, 'skinNext');
  expect(preview()).toBeUndefined();
  chooseSetupOption(table, 'confirm');
  expect(table.state().skin).toBeUndefined();
  expect(table.state().customSkin).toBeUndefined();
});

function delayPreview() {
  const pending: ((response: Data) => void)[] = [];
  const { get } = table.game.WebRequest;
  table.game.WebRequest.get = (_url: string, reply: (response: Data) => void) => pending.push(reply);
  paste(link);
  chooseSetupOption(table, 'load', 'Red');
  table.game.WebRequest.get = get;
  expect(pending).toHaveLength(1);
  return (status = 200) => {
    pending[0]({ response_code: status, text: status === 200 ? JSON.stringify(table.fixtures[lookup]) : '' });
    table.flush();
    table.game.onUpdate();
  };
}

test('a late skin response cannot replace a reopened preview', () => {
  const finish = delayPreview();
  chooseSetupOption(table, 'cancel');
  openSetupOptions(table, 'draft');
  const reopened = table.ui.xml;
  finish();
  expect(table.ui.xml).toBe(reopened);
  expect(preview()).toBeUndefined();
  chooseSetupOption(table, 'confirm');
  expect(table.state().skin).toBeUndefined();
});

test('leaving Custom clears the old link and ignores the pending response', () => {
  const finish = delayPreview();
  chooseSetupOption(table, 'skinNext');
  selectCustom();
  finish();
  expect(preview()).toBeUndefined();
  chooseSetupOption(table, 'load', 'Red');
  expect(requests).toEqual([]);
  expect(hint).toContain('dune.zone/assets/skin');
});

test('only the player who started a lookup can invalidate it by typing a different link', () => {
  const first = delayPreview();
  paste(link + '-edited');
  first();
  expect(preview()).toBeUndefined();
  const second = delayPreview();
  paste(link + '-alternate', 'White');
  second();
  expect(preview()).toBe('https://dune.zone' + texture);
});

test('Change ruleset can be confirmed while a guest’s skin is still loading', () => {
  const finish = delayPreview();
  chooseSetupOption(table, 'rulesets');
  chooseSetupOption(table, 'confirm');
  expect(table.state().stage).toBe('welcome');
  finish();
  expect(table.state().skin).toBeUndefined();
  expect(preview()).toBeUndefined();
});

test('Enter previews a link only from the current input field', () => {
  const previous = linkField();
  chooseSetupOption(table, 'cancel');
  openSetupOptions(table, 'draft');
  selectCustom();
  const guest = table.game.Player.Red;
  table.game.submitSkinLink(guest, link, previous);
  expect(requests).toEqual([]);
  table.game.submitSkinLink(guest, link, linkField());
  table.flush();
  table.game.onUpdate();
  expect(requests).toEqual([lookup]);
  expect(preview()).toBe('https://dune.zone' + texture);
  expect(table.state().skin).toBeUndefined();
});

test('a link to another site shows where to find a skin and makes no lookup', () => {
  paste('https://example.invalid/assets/skin/midnight');
  chooseSetupOption(table, 'load', 'Red');
  expect(hint).toContain('dune.zone/assets/skin');
  expect(requests).toEqual([]);
  expect(preview()).toBeUndefined();
});

test('a missing skin leaves the field open for another attempt', () => {
  const finish = delayPreview();
  finish(404);
  expect(hint).toMatch(/not found/i);
  paste(link);
  chooseSetupOption(table, 'load', 'Red');
  table.game.onUpdate();
  expect(preview()).toBe('https://dune.zone' + texture);
});

test('players see why the skin cannot be applied to this board', () => {
  table.fixtures[lookup].skinFingerprint = 'e'.repeat(64);
  paste(link);
  chooseSetupOption(table, 'load', 'Red');
  expect(hint).toMatch(/does not match.*board/i);
  expect(preview()).toBeUndefined();
  expect(table.state()).not.toHaveProperty('skin');
});

function openCustomInPlay() {
  table.game.Time = { delta_time: 1 / 60 };
  table.game.Player.Red.seated = false;
  startPlay();
  table.game.Player.Red.seated = true;
  clickControl(table, 'dz:phase:info');
  selectCustom();
}

test.each(['before', 'after'])('cancelling %s a skin response leaves the play save unchanged', (when) => {
  openCustomInPlay();
  const before = table.state().files;
  const finish = delayPreview();
  if (when === 'after') {
    finish();
    expect(preview()).toBe('https://dune.zone' + texture);
    expect(table.state().files).toEqual(before);
  }
  chooseSetupOption(table, 'cancel');
  if (when === 'before') {
    finish();
  }
  expect(table.state().files).toEqual(before);
  table.load(table.save());
  expect(table.state().files).toEqual(before);
  expect(table.state().skin).toBeUndefined();
});

test('play saves the pinned image only after the new terrain is in place', () => {
  openCustomInPlay();
  const before = table.state().files;
  loadGuestSkin();
  const tile = table.find('dz:terrain:1');
  tile.loading_custom = true;
  chooseSetupOption(table, 'confirm');
  expect(table.state().files).toEqual(before);
  expect(table.state().skin).toBeUndefined();
  tile.loading_custom = false;
  chooseSetupOption(table, 'confirm');
  expect(table.find('dz:terrain:1').data.CustomMesh.DiffuseURL).toBe('https://dune.zone' + texture);
  expect(table.state()).toMatchObject({ skin, files });
  table.load(table.save());
  clickControl(table, 'dz:phase:info');
  expect(preview()).toBe('https://dune.zone' + texture);
  expect(requests).toEqual([lookup]);
});
