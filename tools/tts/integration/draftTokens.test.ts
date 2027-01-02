/* Ported from draft_tokens.py: crest placement, motion and native Tabletop Simulator states. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { DraftTable } from './draft';
import {
  DRAFT_PREFIX,
  FLEET_01,
  FLEET_04,
  HOUSE_04_DAWN,
  HOUSE_60_DAWN,
  HOUSE_71_DAWN,
  HOUSE_71_DRIFT_MOON,
  HOUSE_71_QUERY,
  NEXT_ARROW,
  SEARCH_FIELD,
  catalogue,
  createDraftTable,
  dawnLabel,
  key32,
} from './draft';
import type { Data, FakeObject } from './fakeTable';

const LAST_CREST = 'dz:draft:crest:52';

let t: DraftTable;

beforeEach(() => {
  t = createDraftTable();
});

afterEach(() => {
  t.s.uninstall();
});

const still = (o: FakeObject) => Boolean(o.interactable) && !o.getLock();
const frozen = (o: FakeObject) => Boolean(o.getLock()) && !o.interactable;
const hiddenCount = (o: FakeObject) => Object.keys(o.hidden ?? {}).length;

test('a full page clears the selected row and controls', () => {
  t.loadAll();
  expect(t.pieces()).toHaveLength(52);
  t.expectSpacing();
  t.loadAll(2, { draft: t.linkedPicks() });
  t.expectSpacing();
});

test('large selections use multiple rows without overlap', () => {
  t.rows = catalogue(116);
  const choices = t.rows.slice(0, 116).map((row) => ({ id: row.id, enabled: true }));
  t.loadAll(6, { draft: choices });
  expect(t.pieces()).toHaveLength(52);
  t.expectPool(64);
  expect(new Set([...t.pieces(), ...t.pieces('pool')].map((p) => p.getPosition().z)).size).toBeGreaterThan(1);
  t.expectSpacing();
});

test('a single variant match keeps its arrows when selected', () => {
  t.loadAll(2, { draft: t.linkedPicks() });
  const rows = Array.from({ length: 12 }, (_, i) => 60 + i);
  const selected = t.expectSelectedRow(rows);
  t.search(HOUSE_71_QUERY);
  expect(t.pieces()).toHaveLength(1);
  expect(t.expectSelectedRow(rows)).toEqual(selected);
  for (const key of ['prev', 'next']) {
    expect(t.find(DRAFT_PREFIX + key).interactable).toBeTruthy();
  }
  t.s.flip(t.pieces()[0]);
  const focused = t.pieces()[0];
  expect(focused.getPosition().x).toBeCloseTo(0, 7);
  expect(focused.getPosition().z).toBeCloseTo(-4.5, 7);
  expect(focused.getScale().x).toBeCloseTo(3.12, 7);
  for (const [key, x] of [
    ['prev', -5],
    ['next', 5],
  ] as const) {
    const arrow = t.find(DRAFT_PREFIX + key);
    expect(arrow.interactable).toBeTruthy();
    expect(arrow.getPosition().x).toBeCloseTo(x, 7);
    expect(arrow.getPosition().z).toBeCloseTo(-4.5, 7);
  }
  expect(t.find(NEXT_ARROW).data.Nickname).toBe('Next variant');
  t.expectSpacing();
  t.search('house 70');
  for (const key of ['prev', 'next']) {
    const arrow = t.find(DRAFT_PREFIX + key);
    expect(arrow.interactable).toBeFalsy();
    expect(arrow.getPosition().y).toBeLessThan(0);
  }
  t.search('');
  expect(t.find(NEXT_ARROW).data.Nickname).toBe('Next page');
  expect(t.pieces()).toHaveLength(52);
});

test('dropping an off-page pick on a lower result removes it', () => {
  const { s } = t;
  t.loadAll(6, { draft: t.linkedPicks() });
  s.flip(t.find(NEXT_ARROW));
  const result = t.find('House 48 / Dawn');
  const small = t.pieces('pool')[0];
  const chosen = (small.getGMNotes() as string).split(':').at(-1);
  s.dropOn(small, small);
  expect(t.state().page).toBe(2);
  t.expectPool(12);
  s.dropOn(small, result);
  expect(t.state().page).toBe(2);
  t.expectPool(11);
  expect(t.draftRows()).toContainEqual({ id: chosen, enabled: false });
});

test('a resize preserves the field but a reload invalidates it', () => {
  t.loadAll();
  const old = t.find(SEARCH_FIELD);
  t.g.onObjectNumberTyped(t.find('dz:draft:options'), 'White', 3);
  t.s.flush();
  expect(old.getGUID()).toBe(t.find(SEARCH_FIELD).getGUID());
  expect(t.state().count).toBe(3);
  t.load(t.state());
  expect(old.isDestroyed()).toBe(true);
  t.g.searchFactions(old, 'White', FLEET_01, false);
  expect(t.state().search).toBe('');
  expect(t.pieces()).toHaveLength(52);
});

test('a page turn retires old crests in order and can reverse mid flight', () => {
  const { s } = t;
  t.loadAll();
  const initial = t.expectTokenGuids();
  /* The next page occupies the first two rows. Only the last two can fade out. */
  const covered = t.find('dz:draft:crest:13');
  const [first, last] = [t.find('dz:draft:crest:33'), t.find(LAST_CREST)];
  const [r1, r2] = [first.getScale().x, last.getScale().x];
  s.flip(t.find(NEXT_ARROW), 10);
  expect(covered.getPosition().y).toBeLessThan(0);
  expect(frozen(first)).toBe(true);
  expect(first.getPosition().y).toBeGreaterThan(0);
  expect(first.getScale().x).toBeLessThan(r1);
  expect(last.getScale().x).toBe(r2);
  const bothPages = t.expectTokenGuids();
  expect(bothPages.size).toBe(72);
  for (const [url, guid] of initial) {
    expect(bothPages.get(url)).toBe(guid);
  }
  s.flip(t.find('dz:draft:prev'));
  expect(t.expectTokenGuids()).toEqual(bothPages);
  expect([first.getScale().x, last.getScale().x]).toEqual([r1, r2]);
  for (const crest of t.pieces()) {
    expect(crest.getPosition().y).toBeGreaterThan(0);
    expect(still(crest)).toBe(true);
  }
});

test('selecting the first arrival repositions the rest of the page', () => {
  const { s } = t;
  t.toggleScope();
  s.flip(t.find(NEXT_ARROW), 42);
  const first = t.find('dz:draft:crest:1');
  expect(first.interactable).toBeTruthy();
  expect(t.find('dz:draft:crest:20').interactable).toBeFalsy();
  s.flip(first);
  expect(first.getPosition().z).toBeGreaterThan(2.85);
  expect(t.pieces().every(still)).toBe(true);
  /* A reload lays out the same picks without the previous page's flights. */
  const settled = t.positions();
  t.load(t.state());
  expect(t.positions()).toEqual(settled);
});

test('show all releases a crest still moving between rows', () => {
  const { s } = t;
  const first = t.find(HOUSE_60_DAWN);
  const other = t.find('House 61 / Dawn');
  other.isSmoothMoving = () => true;
  s.flip(first, 1);
  expect(frozen(other)).toBe(true);
  t.toggleScope();
  expect(still(other)).toBe(true);
  s.flip(other);
  expect(t.draftRows()).toContainEqual({ id: t.rows[61].id, enabled: true });
});

test('narrowing a live search keeps the single match at full size', () => {
  t.search('fleet-0', 'White', true);
  t.search('fleet-00', 'White', true);
  t.s.flush();
  const pieces = t.pieces();
  expect(pieces).toHaveLength(1);
  expect(pieces[0].data.Nickname).toBe('House 00 / Dawn');
  expect(pieces[0].getScale().x).toBeCloseTo(3.12, 7);
  expect(still(pieces[0])).toBe(true);
});

test('a live filter keeps the match clear and cancels stale exits', () => {
  t.loadAll();
  const initial = t.positions();
  const radius = t.find(LAST_CREST).getScale().x;
  t.search(FLEET_01, 'White', true);
  const match = t.pieces()[0];
  expect(match.interactable).toBeTruthy();
  expect(match.getScale().x).toBe(3.12);
  t.s.flush(5);
  const fading = t.parked().filter((o) => o.getPosition().y > 0);
  expect(fading.length).toBeGreaterThan(0);
  for (const obj of fading) {
    expect(t.distance(obj.getPosition(), match.getPosition())).toBeGreaterThan(match.getScale().x + obj.getScale().x);
  }
  t.search('', 'White', true);
  const last = t.find(LAST_CREST);
  expect(last.interactable).toBeTruthy();
  expect(last.getScale().x).toBeLessThan(radius);
  t.s.flush();
  expect(last.getScale().x).toBe(radius);
  expect(t.positions()).toEqual(initial);
  expect(t.parked().every((o) => o.getPosition().y < 0)).toBe(true);
});

test('search clears displaced crests from the match and the variant arrows at once', () => {
  t.loadAll();
  t.search(HOUSE_71_QUERY);
  const keys = ['prev', 'crest:1', 'next'];
  const targets = keys.map((key) => t.find(DRAFT_PREFIX + key).getPosition());
  t.search('');
  const displaced = [0, 1, 2].map((i) => t.find(dawnLabel(i)));
  displaced.forEach((crest, i) => {
    crest.setPosition([targets[i].x, targets[i].y, targets[i].z]);
  });
  t.search(HOUSE_71_QUERY, 'White', true);
  for (const crest of displaced) {
    expect(crest.getPosition().y).toBeLessThan(0);
  }
  for (const key of keys) {
    expect(t.find(DRAFT_PREFIX + key).interactable, key).toBeTruthy();
  }
});

test('a search during a page turn cancels the old entrance', () => {
  t.loadAll();
  t.s.flip(t.find(NEXT_ARROW), 1);
  const old = t.pieces();
  expect(old).toHaveLength(20);
  expect(old.every(frozen)).toBe(true);
  t.search(FLEET_01);
  for (const crest of old) {
    expect(crest.isDestroyed()).toBe(false);
    expect(frozen(crest)).toBe(true);
    expect((crest.getGMNotes() as string).startsWith('dz:draft:parked:')).toBe(true);
    expect(crest.getPosition().y).toBeLessThan(0);
    expect(Math.hypot(crest.getPosition().x, crest.getPosition().z)).toBeGreaterThan(49);
    expect(crest.data.Hands).toBeFalsy();
    expect(hiddenCount(crest)).toBe(18);
  }
  expect(t.nicknames()).toEqual(['House 01 / Dawn']);
  const crest = t.pieces()[0];
  expect(crest.getLock()).toBeFalsy();
  expect(crest.getPosition().y).toBeGreaterThan(0);
});

test('pages, search and selection keep the same physical tokens', () => {
  const { s } = t;
  t.loadAll();
  const byName = () => Object.fromEntries(t.pieces().map((o) => [o.data.Nickname, o.getGUID()]));
  const initial = byName();
  for (let i = 0; i < 2; i += 1) {
    s.flip(t.find(NEXT_ARROW));
  }
  for (const term of [HOUSE_71_QUERY, 'absent', FLEET_04, '']) {
    t.search(term);
  }
  expect(byName()).toEqual(initial);
  for (const o of t.pieces()) {
    expect(still(o)).toBe(true);
    expect(hiddenCount(o)).toBe(0);
  }
  const crest = t.find(HOUSE_60_DAWN);
  for (const expected of [1, 0]) {
    s.flip(crest);
    expect(crest.lines).toHaveLength(expected);
    expect(crest.getGUID()).toBe(initial[HOUSE_60_DAWN]);
  }
  expect(t.parked()).toHaveLength(20);
  expect(t.s.save()).not.toContain('parked');
  t.load(t.state());
  expect(t.parked()).toHaveLength(0);
  expect(t.expectTokenGuids().size).toBe(52);
});

test('the variant arrows reuse both faces and the PNG selection rim', () => {
  const { s } = t;
  delete t.rows[71].emblemObj;
  t.loadDraft();
  t.search(HOUSE_71_QUERY);
  let crest = t.pieces()[0];
  expect(crest.data.Name).toBe('Custom_Tile');
  s.flip(crest);
  expect(crest.lines).toHaveLength(1);
  s.flip(crest);
  expect(crest.lines).toHaveLength(0);
  s.turn(t.find(NEXT_ARROW), 15);
  expect(t.pieces()[0].data.Nickname).toBe(HOUSE_71_DRIFT_MOON);
  s.turn(t.find('dz:draft:prev'), 15);
  expect(t.pieces()[0].getGUID()).toBe(crest.getGUID());
  expect(crest.isDestroyed()).toBe(true);
  crest = t.pieces()[0];
  s.flip(crest);
  expect(crest.lines).toHaveLength(1);
  const [line] = crest.lines as { points: { y: number }[] }[];
  expect(line.points[0].y).toBeGreaterThan(0.125);
});

test('a large catalogue bounds the parked models', () => {
  t.rows = catalogue(225);
  t.loadAll();
  const seen = new Map<string, string>();
  for (let page = 0; page < 10; page += 1) {
    const visible = new Map(
      t.pieces().map((tile) => [tile.data.CustomImage.ImageURL as string, tile.getGUID() as string])
    );
    for (const [url, guid] of visible) {
      seen.set(url, guid);
    }
    expect(seen.size).toBe(Math.min(52 * (page + 1), 225));
    expect(t.expectTokenGuids()).toEqual(seen);
    expect(t.parked()).toHaveLength(seen.size - visible.size);
    t.s.flip(t.find(NEXT_ARROW));
  }
});

test.each([1, 72])('eighty variant turns keep one physical token per family (%i families)', (families) => {
  const rows = catalogue().slice(0, families);
  for (let i = 0; i < 80; i += 1) {
    const key = key32(i + 100);
    rows.push({
      ...rows[0],
      id: key,
      slug: `alternate-${i}`,
      variantName: `Edition ${i}`,
      token: `/published/faction-tokens/${key}/token.jpg`,
    });
  }
  t.rows = rows;
  t.loadDraft(2, { search: 'House 00' });
  for (let i = 0; i < 80; i += 1) {
    t.s.turn(t.pieces()[0], 15);
  }
  expect(t.pieces()[0].getStates()).toHaveLength(80);
  expect(t.pieces()).toHaveLength(1);
  expect(t.parked()).toHaveLength(0);
  expect(t.pieces('pool')).toHaveLength(0);
});

test('the state menu rebinds the same family through search and reload', () => {
  const { s } = t;
  s.flip(t.find(HOUSE_71_DAWN));
  t.search(HOUSE_71_QUERY);
  const search = t.find(SEARCH_FIELD).getGUID();
  const original = t.pieces()[0];
  expect(original.getStateId()).toBe(1);
  expect(original.getStates()[0].nickname).toBe(HOUSE_71_DRIFT_MOON);
  const selected = original.setState(2)!;
  s.flush();
  expect(original.isDestroyed()).toBe(true);
  expect(t.pieces()[0].getGUID()).toBe(selected.getGUID());
  expect(still(selected)).toBe(true);
  expect(selected.lines).toHaveLength(1);
  expect(t.find(SEARCH_FIELD).getGUID()).toBe(search);
  expect(t.draftRows()).toContainEqual({ id: 'a'.repeat(32), enabled: true });
  t.search('house 02');
  const small = t.find('dz:draft:pool:' + t.rows[71].id);
  expect(small.getStateId()).toBe(2);
  const radius = small.getScale().x;
  const restored = small.setState(1)!;
  s.flush();
  expect(restored.getGUID()).toBe(original.getGUID());
  expect(restored.getScale().x).toBeCloseTo(radius, 7);
  expect((restored.data.Nickname as string).endsWith('Dawn')).toBe(true);
  t.search(HOUSE_71_QUERY);
  s.turn(t.pieces()[0], 15);
  t.load(t.state());
  expect(t.pieces()[0].getStateId()).toBe(2);
  expect(t.pieces()[0].getStates()).toHaveLength(1);
  expect(t.pieces()[0].data.Nickname).toBe(HOUSE_71_DRIFT_MOON);
});

test('the native state is locked in on the deal', () => {
  t.loadDraft(2, { draft: [60, 71].map((i) => ({ id: t.rows[i].id, enabled: true })) });
  t.find(HOUSE_71_DAWN).setState(2);
  t.s.flush();
  t.startDraft();
  for (let round = 0; round < 2; round += 1) {
    const snapshot = t.state();
    expect(snapshot.stage).toBe('swap');
    expect(new Set((snapshot.picks as Data[]).map((pick) => pick.id))).toEqual(
      new Set([t.rows[60].id, 'a'.repeat(32)])
    );
    for (const o of t.s.objects()) {
      expect(o.getStateId()).toBe(-1);
    }
    t.chat('https://dune.zone/factions/fleet-71');
    t.load(snapshot);
  }
});

test('the same emblem with different printed tokens reuses each variant tile', () => {
  t.search(HOUSE_71_QUERY);
  const original = t.pieces()[0];
  t.s.turn(original, 15);
  const silver = t.pieces()[0];
  expect(silver.getGUID()).not.toBe(original.getGUID());
  expect(silver.data.Name).toBe('Custom_Tile');
  expect((silver.data.CustomImage.ImageURL as string).endsWith(`/${'a'.repeat(32)}/token.jpg?v=silver`)).toBe(true);
  expect(silver.data.Nickname).toBe(HOUSE_71_DRIFT_MOON);
  expect(silver.data.Description).toContain('silver-thread');
  t.s.turn(silver, 15);
  expect(t.pieces()[0].getGUID()).toBe(original.getGUID());
  expect((original.data.CustomImage.ImageURL as string).endsWith(`/${key32(71)}/token.jpg?v=dawn`)).toBe(true);
  t.s.turn(t.pieces()[0], 15);
  expect(t.pieces()[0].getGUID()).toBe(silver.getGUID());
});

test('a crest is reclaimed after TTS assigns its GUID', () => {
  t.loadAll();
  const waiting = t.find(HOUSE_04_DAWN);
  const assigned = waiting.getGUID;
  waiting.getGUID = () => '';
  t.chat('!find absent');
  expect(waiting.getLock()).toBeTruthy();
  waiting.getGUID = assigned;
  t.chat('!find');
  t.s.flush();
  expect(t.find(HOUSE_04_DAWN).getGUID()).toBe(assigned());
  expect(waiting.getPosition().y).toBeGreaterThan(0);
  expect(waiting.getLock()).toBeFalsy();
});

test('only the host or seated players can submit, with all crests down', () => {
  t.search(FLEET_01, 'Red');
  t.chat('!find fleet-02', 'Red');
  expect(t.find(SEARCH_FIELD).input!.value).toBe('');
  t.g.Player.Red.seated = true;
  t.search('fleet-03', 'Red');
  expect(t.nicknames()).toEqual(['House 03 / Dawn']);
  const crest = t.pieces()[0];
  crest.held_by_color = 'Red';
  t.search(FLEET_04);
  t.toggleScope();
  t.chat('!find fleet-05');
  expect(t.find(SEARCH_FIELD).input!.value).toBe('fleet-03');
  expect(crest.isDestroyed()).toBe(false);
  crest.held_by_color = undefined;
  t.chat('!find fleet-06', 'Red');
  t.s.flush();
  expect(t.nicknames()).toEqual(['House 06 / Dawn']);
});
