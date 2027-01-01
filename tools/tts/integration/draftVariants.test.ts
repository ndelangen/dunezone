/* Ported from draft_variants.py: searching the catalogue and switching between variants of a family. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { DraftTable } from './draft';
import {
  DRAFT_PREFIX,
  HOUSE_04_DAWN,
  HOUSE_60_DAWN,
  HOUSE_71_DAWN,
  HOUSE_71_DRIFT_MOON,
  NEXT_ARROW,
  SEARCH_FIELD,
  catalogue,
  createDraftTable,
  key32,
} from './draft';
import type { Data, FakeObject } from './fakeTable';

const ACCENTED_NAME = 'Élysée ';
const DRIFT_MOON = 'Drift Moon';
const GESTURE_HINT = 'dz:draft:gesture';
const HOUSE_71 = 'House 71';
const HOUSE_PREFIX = 'House 7';

let t: DraftTable;

beforeEach(() => {
  t = createDraftTable();
});

afterEach(() => {
  t.s.uninstall();
});

const hint = () => t.find(GESTURE_HINT).data.Text.Text as string;
const text = (o: FakeObject) => o.data.Text.Text as string;
const sorted = (values: string[]) => [...values].sort((a, b) => a.localeCompare(b));
const guids = (pieces: FakeObject[]) => pieces.map((o) => o.getGUID());

test('search includes unselected variants without choosing them', () => {
  t.loadDraft(2, { draft: t.linkedPicks() });
  const start = t.state();
  t.search('silver_thread');
  expect(t.nicknames()).toEqual([HOUSE_71_DAWN]);
  expect(hint()).toContain('Turn for Drift Moon');
  t.expectPool(11);
  expect(t.draftRows()).toEqual(start.draft);
  t.search('absent');
  expect(t.pieces()).toHaveLength(0);
  expect(t.captions().some((c) => c.getPosition().y > 0 && text(c))).toBe(false);
  expect(text(t.find('dz:draft:page'))).toContain('No matches');
  t.expectPool(12);
  expect(t.chat('!find   House 04  ')).toBe(false);
  t.s.flush();
  expect(t.nicknames()).toEqual([HOUSE_04_DAWN]);
  expect(t.find(SEARCH_FIELD).input!.value).toBe('House 04');
  expect(t.chat('!find')).toBe(false);
  t.s.flush();
  expect(t.state()).toEqual(start);
});

test('an accented search and the multibyte title boundary', () => {
  Object.assign(t.rows[0], { name: ACCENTED_NAME + '界'.repeat(16), slug: 'elysee' });
  Object.assign(t.rows[1], { name: ACCENTED_NAME + '界'.repeat(17), slug: 'elysee-long' });
  t.loadDraft();
  for (const query of ['élysée', 'ELYSEE']) {
    t.search(query);
    expect(t.pieces(), query).toHaveLength(2);
  }
  t.search(`${t.rows[0].name} Dawn`);
  expect(text(t.find('dz:draft:title'))).toBe(t.rows[0].name);
  t.search('elysee-long');
  expect(text(t.find('dz:draft:title'))).toBe(ACCENTED_NAME + '界'.repeat(15) + '…');
  t.search('界'.repeat(65));
  expect(t.state().search).toBe('界'.repeat(64));
});

test('a search matching every family toggles captions and hides the heading', () => {
  t.rows = t.rows.slice(0, 3);
  t.loadAll();
  const tiles = t.expectTokenGuids();
  const heading = t.find('dz:draft:ruleHeading');
  for (const [query, count] of [
    ['House', 3],
    ['House 00', 0],
    ['House', 3],
    ['', 0],
  ] as const) {
    t.search(query, 'White', true);
    expect(t.captions(), query).toHaveLength(count);
    expect(t.expectTokenGuids()).toEqual(tiles);
    if (query === 'House 00') {
      expect(heading.getPosition().y).toBeLessThan(-4);
      expect(Object.keys(heading.hidden ?? {}).length).toBeGreaterThan(0);
    } else {
      expect(heading.getPosition().y).toBeCloseTo(-0.59, 7);
    }
  }
});

test('an exact edition hint and the first turn leave later turns free', () => {
  const { s } = t;
  t.rows[71].variantName = 'Dawn 2.0';
  t.rows.push({ ...t.rows[71], id: 'b'.repeat(32), slug: 'sunrise', variantName: 'Dawn', linked: false });
  t.loadDraft();
  s.flip(t.find('House 71 / Dawn 2.0'));
  const start = t.draftRows();
  const requests = [...t.requests];
  for (const query of ['House 71 Dawn', 'sunrise', 'House 71 Dawn']) {
    t.search(query, 'White', true);
    expect(hint()).toContain('Turn for Dawn');
    expect(hint()).toContain('State 3');
    expect(t.draftRows()).toEqual(start);
  }
  expect(t.requests).toEqual(requests);
  s.turn(t.pieces()[0], 15);
  expect(t.pieces()[0].getStateId()).toBe(3);
  expect(t.draftRows()).toContainEqual({ id: 'b'.repeat(32), enabled: true });
  expect(hint()).not.toContain('Turn for Dawn');
  s.turn(t.pieces()[0], -15);
  expect(t.pieces()[0].getStateId()).toBe(2);
  s.turn(t.pieces()[0], -15);
  expect(t.pieces()[0].getStateId()).toBe(1);
  t.search(DRIFT_MOON);
  t.pieces()[0].setState(3);
  s.flush();
  expect(t.pieces()[0].getStateId()).toBe(3);
  t.search('Drift');
  s.turn(t.find(NEXT_ARROW), 15);
  expect(t.pieces()[0].getStateId()).toBe(2);
});

test('an exact slug beats a matching label in the same family', () => {
  Object.assign(t.rows[71], { slug: 'old-print', variantName: 'Gold' });
  Object.assign(t.rows.at(-1)!, { slug: 'house-71-gold', variantName: 'Gold' });
  t.rows.push({ ...t.rows.at(-1)!, id: 'b'.repeat(32), slug: 'copper', variantName: 'Copper' });
  t.loadDraft();
  const before = t.draftRows();
  t.search('house-71-gold');
  expect(t.draftRows()).toEqual(before);
  expect(hint()).toContain('State 3');
  t.s.turn(t.pieces()[0], 15);
  expect(t.pieces()[0].data.Description).toContain('factions/house-71-gold');
});

test('the filter changes the hint even when the same tokens stay on the table', () => {
  t.rows.push({ ...t.rows[70], id: 'c'.repeat(32), slug: 'silver-second', linked: false, variantName: 'Drift Fog' });
  t.loadDraft();
  t.search(HOUSE_PREFIX);
  expect(t.pieces()).toHaveLength(2);
  const initial = guids(t.pieces());
  t.search('Drift', 'White', true);
  expect(guids(t.pieces())).toEqual(initial);
  expect(sorted(t.captions().map(text))).toEqual(['House 70\nTurn for Drift Fog', 'House 71\nTurn for Drift Moon']);
  t.search(HOUSE_PREFIX, 'White', true);
  for (const caption of t.captions()) {
    expect(text(caption).endsWith('Dawn')).toBe(true);
  }
});

test('only seated players or the host can turn a page', () => {
  t.loadAll();
  t.s.turn(t.find(NEXT_ARROW), 15, 'Red');
  expect(t.state().page).toBe(1);
  t.g.Player.Red.seated = true;
  t.s.turn(t.find(NEXT_ARROW), 15, 'Red');
  expect(t.state().page).toBe(2);
});

test('turns follow the key and flips follow the arrow for pages and variants', () => {
  /* Two choices would hide a reversed direction because either turn wraps to the other. */
  t.rows = catalogue(125);
  t.rows.push({ ...t.rows[71], id: 'b'.repeat(32), slug: 'sunrise', variantName: 'Sunrise', linked: false });
  t.loadAll();
  for (const search of ['', HOUSE_71]) {
    t.search(search);
    for (const [key, spin, expected] of [
      ['prev', -15, 3],
      ['prev', 15, 1],
      ['next', -15, 3],
      ['next', 15, 1],
      ['prev', 0, 3],
      ['next', 0, 1],
    ] as const) {
      t.s.rotate(t.find(DRAFT_PREFIX + key), spin, spin === 0, 'White');
      const actual = search ? t.pieces()[0].getStateId() : t.state().page;
      expect(actual, `${search} ${key} ${spin}`).toBe(expected);
    }
  }
  t.search(DRIFT_MOON);
  t.s.flip(t.find('dz:draft:prev'));
  expect(t.pieces()[0].getStateId()).toBe(3);
});

test('a live search only spawns new matches, then reuses them before the next frame', () => {
  t.loadAll();
  const { g } = t;
  const loaded = t.expectTokenGuids();
  expect(loaded.size).toBe(52);
  const counts = { models: 0, requests: 0, edits: 0 };
  const spawn = g.spawnObjectData;
  g.spawnObjectData = (params: Data) => {
    if (params.data.Name !== '3DText') {
      counts.models += 1;
    }
    return spawn(params);
  };
  const { get, head } = g.WebRequest;
  g.WebRequest.get = (...args: unknown[]) => {
    counts.requests += 1;
    return get(...args);
  };
  g.WebRequest.head = (...args: unknown[]) => {
    counts.requests += 1;
    return head(...args);
  };
  const field = t.find(SEARCH_FIELD);
  const edit = field.editInput;
  field.editInput = (params: Data) => {
    counts.edits += 1;
    edit(params);
  };
  /* Type, backspace and clear without advancing the simulated clock. */
  for (const [query, count] of [
    ['fleet-', 52],
    ['fleet-5', 10],
    ['fleet-51', 1],
    ['fleet-5', 10],
    [HOUSE_PREFIX, 2],
    [HOUSE_71, 1],
    ['absent', 0],
    ['', 52],
  ] as const) {
    t.search(query, 'White', true);
    expect(t.state().search).toBe(query);
    expect(t.pieces(), query).toHaveLength(count);
    for (const tile of t.pieces()) {
      if (!loaded.has(tile.data.CustomImage.ImageURL)) {
        loaded.set(tile.data.CustomImage.ImageURL, tile.getGUID() as string);
      }
    }
    expect(t.expectTokenGuids()).toEqual(loaded);
    for (const tile of t.pieces()) {
      expect(tile.getPosition().y).toBeGreaterThan(0);
      expect(tile.interactable).toBeTruthy();
      expect(tile.getLock()).toBeFalsy();
    }
    if (count === 1) {
      expect(t.pieces()[0].data.Nickname).toBe(`House ${query.slice(-2)} / Dawn`);
    }
    if (count === 2) {
      const captions = t.captions().filter((c) => c.getPosition().y > 0);
      expect(sorted(captions.map(text))).toEqual(['House 70\nDawn', 'House 71\nDawn']);
    }
  }
  expect(counts.edits, 'Typing must not move the cursor by rewriting the field').toBe(0);
  t.s.flush();
  expect([counts.models, counts.requests]).toEqual([loaded.size - 52, 0]);
  expect(t.expectTokenGuids()).toEqual(loaded);
});

test('a hidden pool variant returns to the selected row', () => {
  const { s, g } = t;
  t.loadDraft(2, { draft: t.linkedPicks() });
  const initial = t.positions();
  const old = t.find(HOUSE_60_DAWN);
  let choices = t.draftRows();
  const pool = 'dz:draft:pool:' + key32(71);
  t.search('House 04');
  t.search('House 6');
  t.expectPool(2);
  expect(old.getGUID()).toBe(t.find(HOUSE_60_DAWN).getGUID());
  expect(t.draftRows()).toEqual(choices);
  g.onObjectRotate(t.parked()[0], 0, 180, 'White', 0, 0);
  expect(t.draftRows()).toEqual(choices);
  s.turn(t.find(pool), 15);
  expect((t.find(pool).data.Nickname as string).endsWith(DRIFT_MOON)).toBe(true);
  expect(t.pieces()).toHaveLength(10);
  choices = t.draftRows();
  s.dropOn(t.find(pool), t.find('dz:draft:start'));
  t.expectPool(0);
  expect(t.state().search).toBe('');
  expect(t.draftRows()).toEqual(choices);
  expect(t.find(HOUSE_71_DRIFT_MOON).highlighted).toBe(true);
  initial.set(HOUSE_71_DRIFT_MOON, initial.get(HOUSE_71_DAWN)!);
  initial.delete(HOUSE_71_DAWN);
  expect(t.positions()).toEqual(initial);
});

test('a reload restores the filtered page and all choices', () => {
  const { s } = t;
  t.loadAll(2, { draft: t.linkedPicks() });
  s.turn(t.find(HOUSE_71_DAWN), 15);
  t.search('fleet');
  s.flip(t.find(NEXT_ARROW));
  s.flip(t.find('House 42 / Dawn'));
  const before = t.state();
  const positions = t.positions();
  expect(before.page).toBe(2);
  t.load(before);
  t.expectPool(12);
  expect(t.pieces()).toHaveLength(20);
  expect(t.expectTokenGuids().size).toBe(32);
  expect(t.parked()).toHaveLength(0);
  expect(t.state()).toEqual(before);
  expect(t.positions()).toEqual(positions);
  expect(t.find(SEARCH_FIELD).input!.value).toBe('fleet');
  t.search('');
  expect(t.draftRows()).toEqual(before.draft);
  expect(t.find(HOUSE_71_DRIFT_MOON)).toBeTruthy();
  t.expectPool(1);
  expect(t.find('dz:draft:pool:' + key32(42))).toBeTruthy();
});

test('a large pool follows the page without dropping choices', () => {
  t.rows = catalogue(160);
  const choices = t.rows.slice(0, 160).map((row) => ({ id: row.id, enabled: true }));
  t.loadAll(2, { draft: choices });
  for (const size of [52, 52, 52, 4]) {
    expect(t.pieces()).toHaveLength(size);
    t.expectPool(64);
    t.s.flip(t.find(NEXT_ARROW));
  }
  const offPage = t.pieces('pool')[0];
  const family = /House \d+/.exec(offPage.data.Nickname)![0];
  t.s.dropOn(offPage, t.find('dz:draft:start'));
  const visible = t.find(`${family} / Dawn`);
  expect(offPage.getGUID()).toBe(visible.getGUID());
  expect(visible.highlighted).toBe(true);
  t.expectPool(64);
  expect(t.draftRows()).toHaveLength(choices.length);
  expect(t.draftRows()).toEqual(expect.arrayContaining(choices));
});

function expectFamilyVariants(query: string, rows: Data[]) {
  const expected = new Set(rows.map((row) => row.id as string));
  const reached = new Set<string>();
  t.search(query);
  for (const _ of rows) {
    expect(t.pieces()).toHaveLength(1);
    expect(t.pieces('pool')).toHaveLength(2);
    const active = [...t.selectedIds()].filter((id) => expected.has(id));
    expect(active, query).toHaveLength(1);
    reached.add(active[0]);
    t.s.turn(t.pieces()[0], 15);
  }
  expect(reached).toEqual(expected);
}

test('aliases share a crest but matching artwork keeps distinct factions', () => {
  const variants = [
    ['Atreides', 'Classic', 'atreides-classic', 'atreides'],
    ['Atreides', 'Silver', 'atreides-silver', 'atreides'],
    ['House Atreides', 'Original', 'house-atreides-original', 'atreides'],
    ['Ixians', 'Classic', 'ixians-classic', 'ixian'],
    ['Ixians (In Progress)', 'Original', 'ixians-in-progress', 'ixian'],
    ['Thaydean-Ixians', 'Original', 'thaydean-ixians', 'ixian'],
    ['Amber', 'Original', 'amber', 'ixian'],
  ];
  t.rows = variants.map(([name, variantName, slug, emblem], i) => ({
    ...t.rows[i],
    name,
    variantName,
    slug,
    linked: true,
    emblemObj: `/obj/emblem/${emblem}.obj`,
  }));
  /* Older saves can have one enabled choice for every separate ID. */
  const legacy = t.rows.map((row) => ({ id: row.id, enabled: true }));
  t.loadDraft(3, { draft: legacy });
  expect(t.pieces()).toHaveLength(3);
  expect(t.pieces('pool')).toHaveLength(0);
  for (const [query, rows] of [
    ['Atreides', t.rows.slice(0, 3)],
    ['Ixians', t.rows.slice(3, 6)],
    ['Amber', t.rows.slice(6)],
  ] as const) {
    expectFamilyVariants(query, rows);
  }
  t.search('thaydean');
  expect(t.pieces()).toHaveLength(1);
  const saved = t.state();
  t.load(saved);
  expect(t.state()).toEqual(saved);
  expect(t.pieces()).toHaveLength(1);
  expect(t.pieces('pool')).toHaveLength(2);
  t.search('');
  expect(t.pieces()).toHaveLength(3);
  expect(t.pieces('pool')).toHaveLength(0);
  t.startDraft();
  const ids = (rows: Data[]) => sorted(rows.map((row) => row.id as string));
  expect(ids(t.state().picks)).toEqual(ids(saved.draft));
});

test('an old swap with two copies returns to a single enabled pick', () => {
  const [first, second] = t.rows;
  Object.assign(first, { name: 'Atreides', variantName: 'Classic', linked: true });
  Object.assign(second, { name: 'Atreides', variantName: 'Silver' });
  t.rows = [first, second];
  const choices = [
    { id: first.id, enabled: false },
    { id: second.id, enabled: true },
  ];
  const picks = t.rows.map((row, i) => ({ id: row.id, seat: i + 1, ready: true }));
  t.load({ stage: 'swap', count: 2, rule: 'kiss', draft: choices, picks });
  expect(t.state().stage).toBe('draft');
  expect(t.draftRows()).toEqual([choices[1]]);
  expect(t.nicknames()).toEqual(['Atreides / Silver']);
  expect(t.pieces('pool')).toHaveLength(0);
});

test('a faction link can select a hidden variant', () => {
  t.search('absent');
  t.chat('https://dune.zone/factions/silver-thread');
  expect(t.find(SEARCH_FIELD).input!.value).toBe('');
  expect(t.find(HOUSE_71_DRIFT_MOON).highlighted).toBe(true);
  expect(t.draftRows()).toContainEqual({ id: 'a'.repeat(32), enabled: true });
});
