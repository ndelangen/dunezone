/* Ported from test-sheets.py: native faction sheets without a server. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl } from './controls';
import type { Data } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

const REVISION = 'a1'.repeat(16);
const RESOLVE = 'https://dune.zone/published/files/resolve?path=';
const SITE = 'https://dune.zone';

const sheet = (prefix: string) => `${SITE}/published/factions/${prefix.repeat(32)}/sheet.pdf`;
const current = (prefix: string) => `${sheet(prefix)}?v=${REVISION}`;
type Reply = (response: Data) => void;

let s: TestSession | undefined;
let fixtures: Data;
let variants: Data[];
let heads: string[];
let lookups: string[];

beforeEach(() => {
  fixtures = responses();
  variants = fixtures['rulesets/r'].factions;
  for (const row of variants) {
    row.sheet = `/published/factions/${row.id}/sheet.pdf?v=${REVISION}`;
  }
  variants.push({ ...variants.at(-1), id: '../bad', slug: 'zinc', familyId: 'Zinc', name: 'Zinc' });
  load();
});

afterEach(() => {
  s?.uninstall();
  s = undefined;
});

function table() {
  return s!;
}

/* A fresh table on the draft, with edition checks recorded and lookups that find nothing. */
function load() {
  s?.uninstall();
  s = createTestSession(fixtures, {
    fetch: (key) => structuredClone(fixtures[key]),
  });
  s.load(JSON.stringify({ stage: 'draft', count: 2, rule: 'kiss' }));
  heads = [];
  lookups = [];
  s.game.WebRequest.head = (url: string) => {
    heads.push(url);
  };
  s.game.WebRequest.get = (url: string, callback: Reply) => {
    expect(url.startsWith(RESOLVE)).toBe(true);
    lookups.push(url.slice(RESOLVE.length));
    callback({ response_code: 404 });
  };
}

function drop(crest: number, target = 'dz:draft:eye') {
  table().dropOn(table().find(`dz:draft:crest:${crest}`), table().find(target));
}

function expectSheet(url?: string) {
  const actual = table()
    .objects()
    .filter((obj) => obj.data.Name === 'Custom_PDF')
    .map((obj) => [obj.getGMNotes(), obj.data.CustomPDF.PDFUrl]);
  expect(heads).toEqual([]);
  expect(actual).toEqual(url ? [['dz:sheet:draft', url]] : []);
}

const state = () => table().state();
const chat = (text: string) => table().game.onChat(text, table().game.Player.White);

test('one large page keeps its place across filters', () => {
  drop(1);
  const eye = table().find('dz:draft:eye').getPosition();
  clickControl(table(), 'dz:draft:scope');
  chat('!find Jade');
  expectSheet(current('a'));
  const page = table().find('dz:sheet:draft');
  expect(page.getScale().x).toBe(3);
  expect(page.getPosition().x).toBeCloseTo(eye.x, 7);
  expect(page.getPosition().z).toBeCloseTo(eye.z, 7);
});

test('a preview of the selected variant can be replaced and closed on the page', () => {
  table().turn(table().find('dz:draft:crest:1'), 15);
  const before = state();
  drop(1);
  expectSheet(current('c'));
  drop(2, 'dz:sheet:draft');
  expectSheet(current('b'));
  drop(2, 'dz:sheet:draft');
  expectSheet();
  expect(state()).toEqual(before);
});

test('the caption identifies the open variant after turning its crest', () => {
  const caption = table().find('dz:draft:sheet').data.Text;
  drop(1);
  table().turn(table().find('dz:draft:crest:1'), 15);
  expect(caption.Text).toContain('Gold');
  drop(1);
  expect(caption.Text).toContain('Silver');
  drop(1);
  expect(caption.Text).toBe('');
});

test('a pool crest previews its current variant without switching pages', () => {
  const t = table();
  t.flip(t.find('Amber / Gold'));
  clickControl(t, 'dz:draft:scope');
  t.turn(t.find('dz:draft:crest:1'), 15);
  chat('!find Jade');
  const before = state();
  t.dropOn(t.find('dz:draft:pool:' + 'a'.repeat(32)), t.find('dz:draft:eye'));
  expectSheet(current('c'));
  expect(state()).toEqual(before);
});

test('an invalid faction id never opens a sheet', () => {
  clickControl(table(), 'dz:draft:scope');
  const before = state();
  drop(4);
  expectSheet();
  expect(lookups).toEqual([]);
  expect(state()).toEqual(before);
});

test('a mismatched sheet leaves the draft unchanged without a request', () => {
  variants[0].sheet = variants[1].sheet;
  load();
  const before = state();
  drop(1);
  expectSheet();
  expect(lookups).toEqual([]);
  expect(state()).toEqual(before);
});

test('an old catalogue falls back to the canonical address without a head request', () => {
  delete variants[0].sheet;
  load();
  drop(1);
  expectSheet(sheet('a'));
});

test('only the requested variant resolves and its PDF is reused', () => {
  const requests: [string, Reply][] = [];
  table().game.WebRequest.get = (url: string, callback: Reply) => requests.push([url, callback]);
  table().turn(table().find('dz:draft:crest:1'), 15);
  expect(requests).toEqual([]);
  drop(1);
  expect(requests).toHaveLength(1);
  const [[url, callback]] = requests;
  const path = sheet('c').slice(SITE.length);
  expect(url).toBe(RESOLVE + path);
  const file = '/published/files/' + 'f'.repeat(64) + '.pdf';
  callback({ response_code: 200, text: JSON.stringify({ files: { [path]: file } }) });
  expectSheet(SITE + file);
  drop(1);
  expectSheet();
  drop(1);
  expectSheet(SITE + file);
  expect(requests).toHaveLength(1);
});

test.each([
  'not json',
  '{"files":false}',
  JSON.stringify({ files: { [sheet('a').slice(SITE.length)]: '/published/files/' + 'f'.repeat(64) + '.jpg' } }),
])('a bad lookup keeps the catalogue edition (%s)', (reply) => {
  table().game.WebRequest.get = (_url: string, callback: Reply) => callback({ response_code: 200, text: reply });
  drop(1);
  expectSheet(current('a'));
  drop(1);
});

function privateReader(seat = 1) {
  const pose = { at: [0, 1, 0] as VectorTuple, scale: 1, yaw: 0 };
  table()
    .modules()
    .Sheets.show(`shield:${seat}`, { ...variants[0], name: variants[0]!.name }, 'White', pose);
}

test.each([true, false])(
  'a failed shared lookup keeps the draft edition while private readers check the ETag (draft first: %s)',
  (draftFirst) => {
    const pending: Reply[] = [];
    const checks: [string, Reply][] = [];
    table().game.WebRequest.get = (_url: string, callback: Reply) => pending.push(callback);
    table().game.WebRequest.head = (url: string, callback: Reply) => checks.push([url, callback]);
    if (draftFirst) {
      drop(1);
    }
    privateReader();
    if (!draftFirst) {
      drop(1);
    }
    expect(pending).toHaveLength(1);
    pending[0]({ response_code: 503 });
    const pages = () =>
      table()
        .objects()
        .filter((obj) => obj.data.Name === 'Custom_PDF')
        .map((obj) => [obj.getGMNotes(), obj.data.CustomPDF.PDFUrl]);
    expect(pages()).toEqual([['dz:sheet:draft', current('a')]]);
    privateReader(2);
    drop(1);
    drop(1);
    expect(pages()).toEqual([['dz:sheet:draft', current('a')]]);
    expect(checks).toHaveLength(1);
    const [[url, head]] = checks;
    expect(url).toBe(sheet('a'));
    expect(pending).toHaveLength(1);
    head({ response_code: 200, getResponseHeader: (name: string) => ({ ETag: '"abc123"' })[name] });
    for (const seat of [1, 2]) {
      expect(table().find(`dz:sheet:shield:${seat}`).data.CustomPDF.PDFUrl).toBe(sheet('a') + '?v=abc123');
    }
    expect(table().find('dz:sheet:draft').data.CustomPDF.PDFUrl).toBe(current('a'));
  }
);

test('closing the private reader skips the extra edition check', () => {
  const pending: Reply[] = [];
  table().game.WebRequest.get = (_url: string, callback: Reply) => pending.push(callback);
  privateReader();
  drop(1);
  table().modules().Sheets.close('shield:1');
  expect(pending).toHaveLength(1);
  pending[0]({ response_code: 503 });
  expectSheet(current('a'));
});

test('a successful shared lookup delivers one file to both readers without a head request', () => {
  const pending: Reply[] = [];
  table().game.WebRequest.get = (_url: string, callback: Reply) => pending.push(callback);
  drop(1);
  privateReader();
  expect(pending).toHaveLength(1);
  const path = sheet('a').slice(SITE.length);
  const file = '/published/files/' + 'f'.repeat(64) + '.pdf';
  pending[0]({ response_code: 200, text: JSON.stringify({ files: { [path]: file } }) });
  expect(heads).toEqual([]);
  for (const key of ['draft', 'shield:1']) {
    expect(table().find('dz:sheet:' + key).data.CustomPDF.PDFUrl).toBe(SITE + file);
  }
});

test('a late reply cannot reopen a closed preview', () => {
  const pending: Reply[] = [];
  table().game.WebRequest.get = (_url: string, callback: Reply) => pending.push(callback);
  drop(1);
  drop(1);
  expect(pending).toHaveLength(1);
  pending[0]({ response_code: 503 });
  expectSheet();
});

test('the deal clears the sheet', () => {
  for (let i = 1; i <= 2; i += 1) {
    table().flip(table().find(`dz:draft:crest:${i}`));
  }
  drop(1);
  expectSheet(current('a'));
  clickControl(table(), 'dz:draft:start');
  expect(state().stage).toBe('swap');
  expectSheet();
});
