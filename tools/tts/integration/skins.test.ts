/* Ported from test-skins.py: independently cached ruleset and board revisions. */
import { afterEach, expect, test } from 'vite-plus/test';

import { reachPlacement } from './battle';
import { clickControl } from './controls';
import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

const OLD = 'a'.repeat(64);
const NEW = 'b'.repeat(64);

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
      .replace(/\?files=1$/, '');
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

function expectClassic(table: TestSession, mesh: Data) {
  expect((mesh.MeshURL as string).endsWith('boards/b/0.obj')).toBe(true);
  expect(mesh.DiffuseURL).toBeUndefined();
  expect(table.messages.public.filter((message) => message.includes('Classic'))).toHaveLength(1);
}

const count = (values: string[], value: string) => values.filter((entry) => entry === value).length;
const previewMesh = (table: TestSession) => table.find('dz:draft:skin').data.ChildObjects[0].CustomMesh as Data;

test('the preview discards an incompatible skin even if its head succeeds late', () => {
  const table = load([OLD, NEW]);
  expectClassic(table, previewMesh(table));
  table.flip(table.find('dz:draft:skin'));
  expect(table.state()).not.toHaveProperty('skin');
  expect(count(reads, 'boards/plain')).toBe(1);
  expect(heads.length).toBeLessThanOrEqual(1);
});

test('the board can change after a successful preview', () => {
  const table = load([OLD, OLD]);
  expect((previewMesh(table).MeshURL as string).endsWith('boards/b/0-skin.obj')).toBe(true);
  for (let i = 1; i <= 2; i += 1) {
    table.flip(table.find(`dz:draft:crest:${i}`));
  }
  clickControl(table, 'dz:draft:start');
  board.skinFingerprint = NEW;
  for (const seat of [1, 2]) {
    table.flip(table.find(`dz:swap:crest:${seat}`));
  }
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

test('a switch keeps the skin when the previous board preview arrives first', () => {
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
  fixtures['boards/ridge'] = { ...fixtures['boards/plain'], ...nextBoard, skinFingerprint: NEW };
  const pending: Record<string, () => void> = {};
  const table = restore(fixtures, savedBoard(fixtures, [OLD, NEW], 'draft', true), pending);
  const supply = table.find('dz:draft:supply');
  expect(supply.getLock()).toBeFalsy();
  expect(supply.getPosition().y).toBeGreaterThan(0);
  table.turn(supply, -15);
  pending['plain.json']();
  table.flush();
  pending['t.json']();
  table.flush();
  const saved = table.state();
  expect(saved.extra).toBe('third');
  expect(saved.skin).toBe('custom');
  expect((previewMesh(table).DiffuseURL as string).endsWith('images/custom-board-skins/x/skin.png?v=one')).toBe(true);
});
