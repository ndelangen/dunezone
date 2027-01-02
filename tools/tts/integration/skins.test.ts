/* Ported from test-skins.py: independently cached ruleset and board revisions. */
import { afterEach, expect, test } from 'vite-plus/test';

import { reachPlacement } from './battle';
import { clickControl } from './controls';
import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';
import { chooseSetupOption, openSetupOptions, setupOptionId, setupPanel } from './setupOptions';

const OLD = 'a'.repeat(64);
const NEW = 'b'.repeat(64);
const PLAIN = '/published/boards/b/board.jpg?v=one';
const RIDGE = '/published/boards/c/board.jpg?v=two';
const CUSTOM_PATH = '/api/tts/v1/images/custom-board-skins/x/skin.png?v=one';
const CUSTOM = 'https://dune.zone' + CUSTOM_PATH;

let s: TestSession | undefined;
let reads: string[];
let heads: string[];
let board: Data;

afterEach(() => {
  s?.uninstall();
  s = undefined;
});

function startTable(fixtures: Data) {
  s?.uninstall();
  reads = [];
  heads = [];
  const table = createTestSession(fixtures, {
    fetch: (key) => {
      reads.push(key);
      return structuredClone(fixtures[key]);
    },
  });
  const { head } = table.game.WebRequest;
  table.game.WebRequest.head = (url: string, done: unknown) => {
    if (url.includes('/skin.png') || url.includes('/skins/')) {
      heads.push(url);
    }
    return head(url, done);
  };
  s = table;
  return table;
}

/* Holds the board and ruleset downloads until the test releases them. */
function holdRequests(table: TestSession, pending: Record<string, () => void>) {
  const { get } = table.game.WebRequest;
  table.game.WebRequest.get = (url: string, done: unknown) => {
    const name = url
      .split('/')
      .at(-1)!
      .replace(/\?files=1(?:&paths=csv)?$/, '');
    if (name === 'plain.json' || name === 't.json') {
      pending[name] = () => get(url, done);
    } else {
      get(url, done);
    }
  };
}

function savedBoard(fixtures: Data, [rules, boardPrint]: (string | undefined)[], stage: string, supplement: boolean) {
  const source = fixtures['rulesets/r'].board;
  board = fixtures['boards/plain'];
  board.front = PLAIN;
  if (rules) {
    source.skinFingerprint = rules;
  }
  if (boardPrint) {
    board.skinFingerprint = boardPrint;
  }
  const saved: Data = { stage, count: 2, rule: 'kiss', skin: 'custom' };
  if (supplement) {
    const rule = { id: 's', slug: 'more', name: 'More', ready: false };
    fixtures.catalogue.rulesets.push(rule);
    fixtures['rulesets/r'].board = null;
    fixtures['rulesets/s'] = { ruleset: rule, slots: [], board: source };
    saved.extra = 'more';
  }
  if (stage === 'swap') {
    saved.picks = ['a', 'b'].map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: true }));
  }
  return saved;
}

function restore(fixtures: Data, saved: Data, pending?: Record<string, () => void>) {
  const table = startTable(fixtures);
  table.start();
  if (pending) {
    holdRequests(table, pending);
  }
  table.game.onLoad(JSON.stringify(saved));
  table.flush();
  return table;
}

function load(revisions: (string | undefined)[], stage = 'draft', supplement = false) {
  const fixtures = responses();
  return restore(fixtures, savedBoard(fixtures, revisions, stage, supplement));
}

function expectClassicNotice(table: TestSession) {
  expect(table.messages.public.filter((message) => message.includes('Classic'))).toHaveLength(1);
}

function expectClassic(table: TestSession, mesh: Data) {
  expect((mesh.MeshURL as string).endsWith('boards/b/0.obj')).toBe(true);
  expect(mesh.DiffuseURL).toBeUndefined();
  expectClassicNotice(table);
}

const count = (values: string[], value: string) => values.filter((entry) => entry === value).length;

function expectPreview(table: TestSession, front: string, skin?: string) {
  const panel = setupPanel(table);
  const base = panel.querySelectorAll('Image[id="setupMap"]');
  const finish = panel.querySelectorAll('Image[id="setupMapTexture"]');
  expect(base).toHaveLength(1);
  expect(base[0].getAttribute('image')).toBe('setupMapBase');
  const assets = table.ui.assets as CustomAsset[];
  for (const layer of panel.querySelectorAll('Image[image^="setupMap"]')) {
    expect(assets.filter((asset) => asset.name === layer.getAttribute('image'))).toHaveLength(1);
  }
  expect(assets.filter((a) => a.name === 'setupMapBase').map((a) => a.url)).toEqual(['https://dune.zone' + front]);
  expect(assets.filter((a) => a.name === 'setupMapFinish').map((a) => a.url)).toEqual(skin ? [skin] : []);
  expect(finish).toHaveLength(skin ? 1 : 0);
  if (skin) {
    expect(finish[0].getAttribute('image')).toBe('setupMapFinish');
    for (const attr of ['width', 'height']) {
      expect(Number(finish[0].getAttribute(attr))).toBeGreaterThan(0);
    }
  }
  return Number(base[0].getAttribute('width'));
}

test('either player can enlarge the map in Options without changing the saved draft', () => {
  const table = load([OLD, OLD]);
  table.game.Player.Red.seated = true;
  table.flip(table.find('dz:draft:crest:1'));
  const before = table.state();
  openSetupOptions(table, 'draft');
  const width = expectPreview(table, PLAIN, CUSTOM);
  expect(width).toBeGreaterThan(0);
  chooseSetupOption(table, 'zoom', 'Red');
  expect(expectPreview(table, PLAIN, CUSTOM)).toBeGreaterThan(width);
  chooseSetupOption(table, 'zoom');
  expect(expectPreview(table, PLAIN, CUSTOM)).toBe(width);
  chooseSetupOption(table, 'cancel', 'Red');
  expect(table.state()).toEqual(before);
  expect(table.ui.xml).toBe('');
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(heads).toEqual([CUSTOM]);
});

test('a missing skin shows the base map until a successful retry', () => {
  const table = load([OLD, OLD]);
  const other = 'https://dune.zone/api/tts/v1/images/custom-board-skins/y/skin.png';
  openSetupOptions(table, 'draft');
  expectPreview(table, PLAIN, CUSTOM);
  chooseSetupOption(table, 'skinNext');
  table.game.onUpdate();
  expectPreview(table, PLAIN);
  chooseSetupOption(table, 'skinPrev');
  table.game.onUpdate();
  expectPreview(table, PLAIN, CUSTOM);
  chooseSetupOption(table, 'skinNext');
  table.game.onUpdate();
  expectPreview(table, PLAIN, other);
  expect(heads).toEqual([CUSTOM, other, other]);
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(table.state().skin).toBe('custom');
  chooseSetupOption(table, 'confirm');
  expect(table.state().skin).toBe('other');
});

test('the preview uses the board and skin files pinned by their publications', () => {
  const fixtures = responses();
  const saved = savedBoard(fixtures, [OLD, OLD], 'draft', false);
  const base = `/published/files/${OLD}.jpg`;
  const finish = `/published/files/${NEW}.png`;
  board.files = { [PLAIN]: base };
  fixtures['rulesets/r'].files = { [CUSTOM_PATH]: finish };
  const table = restore(fixtures, saved);
  openSetupOptions(table, 'draft');
  expectPreview(table, base, 'https://dune.zone' + finish);
  chooseSetupOption(table, 'cancel');
  expect(table.ui.assets).toEqual([]);
});

test.each([undefined, 'https://example.invalid/board.jpg'])(
  'Options still works without a published map (%s)',
  (front) => {
    const fixtures = responses();
    const saved = savedBoard(fixtures, [OLD, OLD], 'draft', false);
    board.front = front;
    const table = restore(fixtures, saved);
    const panel = openSetupOptions(table, 'draft');
    expect(panel.querySelectorAll('Image[id^="setupMap"]')).toHaveLength(0);
    expect(panel.querySelector('[id^="setupOption_zoom_"]')).toBeNull();
    expect(panel.querySelector('[id="setupMapStatus"]')?.textContent).toBe('Preview unavailable');
    chooseSetupOption(table, 'more');
    expect(table.state().count).toBe(2);
    chooseSetupOption(table, 'confirm');
    expect(table.state().count).toBe(3);
    expect(table.ui.xml).toBe('');
  }
);

test('a compatible board without listed skins still accepts a custom link', () => {
  const fixtures = responses();
  const saved = savedBoard(fixtures, [OLD, OLD], 'draft', false);
  fixtures['rulesets/r'].board.skins = [];
  const table = restore(fixtures, saved);
  const panel = openSetupOptions(table, 'draft');
  expect(panel.querySelectorAll('Button[id^="setupOption_skin"]')).toHaveLength(2);
  expect(panel.querySelector('[id^="setupOption_custom_"]')).toBeNull();
  expectPreview(table, PLAIN);
  chooseSetupOption(table, 'skinNext');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe('Custom');
  expect(setupPanel(table).querySelector('InputField[id^="setupOption_link_"]')).not.toBeNull();
  chooseSetupOption(table, 'skinNext');
  expect(setupPanel(table).querySelector('#setupSkin')?.textContent).toBe('Classic');
  expect(setupPanel(table).querySelector('InputField')).toBeNull();
  expect(table.state()).not.toHaveProperty('skin');
});

test('the preview discards an incompatible skin even if its head succeeds late', () => {
  const table = load([OLD, NEW]);
  const panel = openSetupOptions(table, 'draft');
  expectPreview(table, PLAIN);
  expectClassicNotice(table);
  expect(panel.querySelector('[id^="setupOption_skinNext_"]')).toBeNull();
  expect(panel.querySelector('[id^="setupOption_custom_"]')).toBeNull();
  expect(table.state()).not.toHaveProperty('skin');
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(heads.length).toBeLessThanOrEqual(1);
});

test('Options shows Classic once a late board check rejects the saved skin', () => {
  const fixtures = responses();
  const pending: Record<string, () => void> = {};
  const table = restore(fixtures, savedBoard(fixtures, [OLD, NEW], 'draft', false), pending);
  table.game.Player.Red.seated = true;
  const panel = openSetupOptions(table, 'draft');
  expect(panel.querySelector('[id="setupSkin"]')?.textContent).toBe('Test');
  expect(panel.querySelector('[id="setupMap"]')).toBeNull();
  expect(panel.querySelector('[id="setupMapStatus"]')?.textContent).toContain('Loading map');
  const initial = table.ui.xml;
  const oldButton = setupOptionId(table, 'more');
  table.game.UI.loading = true;
  pending['plain.json']();
  table.flush();
  table.game.onUpdate();
  expectClassicNotice(table);
  expect(table.ui.xml).toBe(initial);
  table.game.UI.loading = false;
  table.game.onUpdate();
  const updated = setupPanel(table);
  expect(updated.querySelector('[id="setupMapStatus"]')).toBeNull();
  expect(updated.querySelector('[id="setupSkin"]')?.textContent).toBe('Classic');
  expect(updated.querySelectorAll('Button[id^="setupOption_skin"]')).toHaveLength(0);
  expect(updated.querySelector('[id^="setupOption_custom_"]')).toBeNull();
  expectPreview(table, PLAIN);
  table.game.setupOption(table.game.Player.Red, '-1', oldButton);
  table.flush();
  expect(table.state().count).toBe(2);
  chooseSetupOption(table, 'more', 'Red');
  chooseSetupOption(table, 'confirm');
  expect(table.state().count).toBe(3);
});

test('a late board image waits for the next open if a player already closed Options', () => {
  const fixtures = responses();
  const pending: Record<string, () => void> = {};
  const table = restore(fixtures, savedBoard(fixtures, [OLD, OLD], 'draft', false), pending);
  const panel = openSetupOptions(table, 'draft');
  expect(panel.querySelector('[id="setupMap"]')).toBeNull();
  chooseSetupOption(table, 'cancel');
  pending['plain.json']();
  table.flush();
  table.game.onUpdate();
  expect(table.ui.xml).toBe('');
  openSetupOptions(table, 'draft');
  expectPreview(table, PLAIN, CUSTOM);
  expect(count(reads, 'boards/plain')).toBe(1);
});

test('the board can change after a successful preview', () => {
  const table = load([OLD, OLD]);
  openSetupOptions(table, 'draft');
  expectPreview(table, PLAIN, CUSTOM);
  chooseSetupOption(table, 'cancel');
  for (let i = 1; i <= 2; i += 1) {
    table.flip(table.find(`dz:draft:crest:${i}`));
  }
  clickControl(table, 'dz:draft:start');
  board.skinFingerprint = NEW;
  table.flip(table.find('dz:swap:crest:1'));
  reachPlacement(table);
  expectClassic(table, table.find('dz:terrain:1').data.CustomMesh);
  expect(count(reads, 'boards/plain')).toBe(2);
  expect(heads).toHaveLength(1);
});

test.each([
  [OLD, undefined],
  [undefined, NEW],
])('one missing fingerprint uses classic without a skin request (%s, %s)', (rules, boardPrint) => {
  const table = load([rules, boardPrint], 'swap');
  table.flip(table.find('dz:swap:start'));
  reachPlacement(table);
  expectClassic(table, table.find('dz:terrain:1').data.CustomMesh);
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(heads).toHaveLength(0);
});

test.each([OLD, undefined])('matching supplement and legacy pairs keep the selected skin (%s)', (fingerprint) => {
  const table = load([fingerprint, fingerprint], 'swap', true);
  table.flip(table.find('dz:swap:start'));
  reachPlacement(table);
  const mesh = table.find('dz:terrain:1').data.CustomMesh;
  expect((mesh.MeshURL as string).endsWith('boards/b/0-skin.obj')).toBe(true);
  expect((mesh.DiffuseURL as string).endsWith('images/custom-board-skins/x/skin.png?v=one')).toBe(true);
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(heads).toHaveLength(1);
});

test.each([
  ['plain.json', 't.json'],
  ['t.json', 'plain.json'],
])('the borrowed map keeps its skin when %s arrives before %s', (first, last) => {
  const fixtures = responses();
  const nextRule = { id: 't', slug: 'third', name: 'Third', ready: false };
  const nextBoard = { id: 'c', slug: 'ridge', name: 'Ridge' };
  const { skins } = fixtures['rulesets/r'].board;
  fixtures.catalogue.rulesets.push(nextRule);
  fixtures['rulesets/t'] = {
    ruleset: nextRule,
    slots: [],
    board: { asset: nextBoard, skinFingerprint: NEW, skins },
  };
  fixtures['boards/ridge'] = { ...fixtures['boards/plain'], ...nextBoard, front: RIDGE, skinFingerprint: NEW };
  const pending: Record<string, () => void> = {};
  const table = restore(fixtures, savedBoard(fixtures, [OLD, NEW], 'draft', true), pending);
  openSetupOptions(table, 'draft');
  chooseSetupOption(table, 'sourcePrev');
  expect(pending['t.json']).toBeUndefined();
  chooseSetupOption(table, 'confirm');
  expect(table.ui.xml).toBe('');
  pending[first]();
  table.flush();
  pending[last]();
  table.flush();
  const saved = table.state();
  expect(saved.extra).toBe('third');
  expect(saved.skin).toBe('custom');
  table.game.onUpdate();
  expectPreview(table, RIDGE, CUSTOM);
});
