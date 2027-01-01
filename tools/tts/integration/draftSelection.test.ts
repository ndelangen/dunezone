/* Ported from draft_selection.py: choosing factions and keeping the selected row while browsing. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { expectControl } from './controls';
import type { DraftTable } from './draft';
import {
  FLEET_01,
  FLEET_04,
  HOUSE_04_DAWN,
  HOUSE_60_DAWN,
  HOUSE_71_QUERY,
  NEXT_ARROW,
  SCOPE_CONTROL,
  SEARCH_FIELD,
  catalogue,
  createDraftTable,
  dawnLabel,
} from './draft';

let t: DraftTable;

beforeEach(() => {
  t = createDraftTable();
});

afterEach(() => {
  t.s.uninstall();
});

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, i) => from + i);
const linkedLabels = () => new Set(range(60, 72).map(dawnLabel));

test('a fresh draft starts empty and deals only the chosen families', () => {
  const { s } = t;
  t.load({ stage: 'welcome', count: 2 });
  s.flip(t.find('KISS'));
  expect(t.draftRows().some((row) => row.enabled)).toBe(false);
  expect(new Set(t.positions().keys())).toEqual(linkedLabels());
  expect(t.expectTokenGuids().size).toBe(12);
  expect(t.parked()).toHaveLength(0);
  t.expectPool(0);
  for (const crest of t.pieces()) {
    expect(crest.getPosition().z).toBeLessThan(2.5);
    expect(crest.getPosition().y).toBeGreaterThan(0);
    expect(crest.lines).toHaveLength(0);
  }
  const empty = t.find('dz:draft:empty');
  expect(empty.data.Text.Text).toBe('Your picks appear here');
  expect(empty.getPosition().z).toBeCloseTo(7.65, 1);
  const status = t.find('dz:draft:status');
  expect(status.data.Text.Text).toContain('0 in the draw');
  t.startDraft();
  expect(t.state().stage).toBe('draft');
  expect(status.data.Text.Text).toContain('Add random');
  s.dropOn(t.find('House 61 / Dawn'), empty);
  t.expectSelectedRow([61]);
  expect(empty.data.Text.Text).toBeFalsy();
  t.startDraft();
  expect(t.state().stage).toBe('draft');
  s.dropOn(t.find('House 70 / Dawn'), t.find('dz:draft:start'));
  t.expectSelectedRow([61, 70]);
  expect(status.data.Text.Text).toContain('2 in the draw');
  t.startDraft();
  expect(t.state().stage).toBe('swap');
  const picks = (t.state().picks as { id: string }[]).map((row) => row.id);
  expect(picks).toHaveLength(2);
  expect(picks).toEqual(expect.arrayContaining([t.rows[61].id, t.rows[70].id]));
});

test('linked families open first and toggling preserves the draw', () => {
  const { s, g } = t;
  s.flip(t.find(HOUSE_60_DAWN));
  const initial = t.state();
  expect(initial.allFactions).toBeFalsy();
  expect(new Set(t.positions().keys())).toEqual(linkedLabels());
  const field = t.find(SEARCH_FIELD);
  expect(field.interactable && field.getLock()).toBeTruthy();
  const toggle = t.find('dz:draft:toggle');
  const scope = t.find(SCOPE_CONTROL);
  expectControl(scope, toggle, 'Show all factions');
  expect(scope.getPosition().z).toBeCloseTo(field.getPosition().z, 7);
  expect(scope.getPosition().x).toBeGreaterThan(field.getPosition().x + 8);
  expect(field.lines).toHaveLength(3);
  expect(field.getButtons()).toHaveLength(0);
  expect(t.find(NEXT_ARROW).interactable).toBeFalsy();
  t.toggleScope('Red');
  expect(t.state()).toEqual(initial);
  g.Player.Red.seated = true;
  t.toggleScope('Red');
  expect(toggle.data.Text.Text).toBe('Show linked only');
  expect(t.pieces()).toHaveLength(52);
  expect(t.draftRows()).toEqual(initial.draft);
  s.flip(t.find(NEXT_ARROW));
  const before = t.state();
  expect(before.allFactions).toBe(true);
  expect(before.page).toBe(2);
  t.load(before);
  expect(t.state()).toEqual(before);
  expect(t.pieces()).toHaveLength(20);
  t.toggleScope();
  expect(t.state()).toEqual(initial);
  expect(t.pieces()).toHaveLength(12);
});

test('search reaches every family and returns to the prior scope', () => {
  for (const [allFactions, size] of [
    [false, 12],
    [true, 52],
  ] as const) {
    t.search(FLEET_04);
    expect([...t.positions().keys()]).toEqual([HOUSE_04_DAWN]);
    t.load(t.state());
    expect([...t.positions().keys()]).toEqual([HOUSE_04_DAWN]);
    t.search('');
    expect(t.pieces()).toHaveLength(size);
    expect(Boolean(t.state().allFactions)).toBe(allFactions);
    t.search(FLEET_04);
    t.toggleScope();
    expect(t.state().allFactions).toBe(true);
    expect(t.state().search).toBe('');
    expect(t.find(SEARCH_FIELD).input!.value).toBe('');
    expect(t.pieces()).toHaveLength(52);
  }
});

test('no linked factions still allows search and browsing', () => {
  t.rows = t.rows.slice(0, 3);
  t.loadDraft();
  expect(t.pieces()).toHaveLength(0);
  expect(t.find('dz:draft:page').data.Text.Text).toContain('No linked factions');
  t.search(FLEET_01);
  expect([...t.positions().keys()]).toEqual(['House 01 / Dawn']);
  t.search('');
  expect(t.pieces()).toHaveLength(0);
  t.toggleScope();
  expect(t.pieces()).toHaveLength(3);
  expect(t.draftRows().some((row) => row.enabled)).toBe(false);
});

test('clearing search returns to the catalogue page even after a reload', () => {
  t.rows = catalogue(125);
  t.loadAll(2, { page: 3 });
  const initial = t.state();
  t.search('fleet', 'White', true);
  t.s.flip(t.find(NEXT_ARROW));
  const results = t.state();
  expect(results.page).toBe(2);
  t.load(results);
  expect(t.state()).toEqual(results);
  t.search(FLEET_01, 'White', true);
  expect(t.state().page).toBe(1);
  t.search('');
  expect(t.state()).toEqual(initial);
  t.search('absent');
  t.toggleScope();
  expect(t.state()).toEqual(initial);
});

test('revealing a pick replaces the page to return to', () => {
  t.loadAll(2, { page: 2 });
  t.search('absent');
  t.chat('https://dune.zone/factions/fleet-01');
  t.s.flush();
  expect(t.state().page).toBe(1);
  t.search('fleet-48');
  t.chat('!find');
  t.s.flush();
  expect(t.state().page).toBe(1);
  expect(t.find('House 01 / Dawn')).toBeTruthy();
});

test('an unlinked pick on the shelf opens its catalogue page', () => {
  const { s } = t;
  t.search('fleet-48');
  const crest = t.pieces()[0];
  s.flip(crest);
  const draw = t.draftRows();
  t.search('');
  expect(t.pieces()).toHaveLength(12);
  t.expectPool(1);
  const small = t.pieces('pool')[0];
  expect(small.getGUID()).toBe(crest.getGUID());
  s.dropOn(small, t.find('dz:draft:start'));
  expect(t.state().allFactions).toBe(true);
  expect(t.state().page).toBe(2);
  expect(t.draftRows()).toEqual(draw);
  expect(t.find('House 48 / Dawn').highlighted).toBe(true);
});

test('add random prefers the linked factions in the default view', () => {
  for (let i = 0; i < 3; i += 1) {
    t.addRandom();
  }
  const picks = t.draftRows().filter((row) => row.enabled);
  expect(picks).toHaveLength(3);
  for (const row of picks) {
    expect(t.linkedPicks()).toContainEqual(row);
  }
  expect(t.state().allFactions).toBeFalsy();
});

test('a random draw on a full pool keeps the current picks', () => {
  const picks = t.draftRows().map((row) => ({ id: row.id, enabled: true }));
  t.loadAll(2, { draft: picks });
  const before = t.selectedIds();
  expect(before.size).toBe(72);
  t.addRandom();
  expect(t.selectedIds()).toEqual(before);
  expect(t.find('dz:draft:status').data.Text.Text).toBe('Every faction is in the pool.');
});

test('a random faction opens the page with the new pick', () => {
  t.loadDraft(2, { draft: t.linkedPicks() });
  const before = t.selectedIds();
  t.addRandom();
  const after = t.selectedIds();
  const added = [...after].filter((id) => !before.has(id));
  expect(added).toHaveLength(1);
  for (const id of before) {
    expect(after.has(id)).toBe(true);
  }
  expect(t.state().allFactions).toBe(true);
  const row = t.rows.find((entry) => entry.id === added[0])!;
  expect(t.find(`${row.name} / ${row.variantName}`).highlighted).toBe(true);
});

test('a pasted faction link opens the page with an unlinked pick', () => {
  t.search('absent');
  t.chat('https://dune.zone/factions/fleet-48');
  t.s.flush();
  expect(t.state().search).toBe('');
  expect(t.state().allFactions).toBe(true);
  expect(t.state().page).toBe(2);
  expect(t.find('House 48 / Dawn').highlighted).toBe(true);
  expect(t.draftRows()).toContainEqual({ id: t.rows[48].id, enabled: true });
});

test('the selected row keeps its order and position across pages and search', () => {
  t.loadAll(2, { draft: t.linkedPicks() });
  const selected = t.expectSelectedRow(range(60, 72));
  const seen: string[] = [];
  for (const [count, small] of [
    [52, 0],
    [20, 12],
  ]) {
    expect(t.pieces()).toHaveLength(count);
    t.expectPool(small);
    expect(t.expectSelectedRow(range(60, 72))).toEqual(selected);
    seen.push(...t.positions().keys());
    t.s.flip(t.find(NEXT_ARROW));
  }
  expect([...seen].sort((a, b) => a.localeCompare(b))).toEqual(range(0, 72).map(dawnLabel));
  expect(t.state().page).toBe(1);
  t.expectPool(0);
  for (const [term, small] of [
    [FLEET_04, 12],
    [HOUSE_71_QUERY, 11],
    ['absent', 12],
    ['', 0],
  ] as const) {
    t.search(term);
    t.expectPool(small);
    expect(t.expectSelectedRow(range(60, 72))).toEqual(selected);
  }
});

test('six linked families leave room for forty other results', () => {
  for (const row of t.rows.slice(0, 66)) {
    row.linked = false;
  }
  t.loadAll(2, { draft: t.linkedPicks() });
  expect(t.pieces()).toHaveLength(46);
  const selected = t.expectSelectedRow(range(66, 72));
  t.s.flip(t.find(NEXT_ARROW));
  expect(t.pieces()).toHaveLength(26);
  t.expectPool(6);
  expect(t.expectSelectedRow(range(66, 72))).toEqual(selected);
  expect(t.find('House 42 / Dawn')).toBeTruthy();
});

test('dragging between the row and the results adds and removes a pick', () => {
  const { s } = t;
  t.loadAll();
  s.flip(t.find(HOUSE_60_DAWN));
  const initial = t.draftRows();
  const crest = t.find(HOUSE_04_DAWN);
  expect(crest.getPosition().z).toBeLessThan(2.5);
  s.dropOn(crest, t.find(HOUSE_60_DAWN));
  expect(t.draftRows()).toContainEqual({ id: t.rows[4].id, enabled: true });
  expect(Math.abs(crest.getPosition().z - 7.65)).toBeLessThanOrEqual(0.1);
  s.dropOn(crest, t.find('House 05 / Dawn'));
  expect(t.draftRows()).toEqual(initial);
  expect(crest.getPosition().z).toBeLessThan(2.5);
});
