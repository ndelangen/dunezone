/* Ported from draft_controls.py: draft controls, and recovering missing boards or decks. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl, expectControl } from './controls';
import type { DraftTable } from './draft';
import { DRAFT_PREFIX, HOUSE_60_DAWN, SCOPE_CONTROL, createDraftTable, dawnLabel } from './draft';
import type { Data } from './fakeTable';

const BROKEN_RULESET = 'rulesets/broken';
const SUPPLY_CONTROL = 'dz:draft:supply';

let t: DraftTable;

beforeEach(() => {
  t = createDraftTable();
});

afterEach(() => {
  t.s.uninstall();
});

const copy = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;
const tags = () => new Set(t.s.objects().map((piece) => piece.getGMNotes() as string));
const supply = () => t.find(SUPPLY_CONTROL);

test('the welcome loads the published cover thumbnail', () => {
  const digest = 'f'.repeat(64);
  t.fixtures.catalogue.rulesets[0].cover = `/user-images/${digest}.jpg`;
  t.load({ stage: 'welcome', page: 1 });
  const cover = t.find('KISS').data.ChildObjects[0].CustomMesh;
  expect(cover.DiffuseURL).toBe(`https://dune.zone/api/tts/v1/covers/${digest}.jpg`);
});

test.each(['token', 'link'])('a seated non-host can choose rules by %s', (method) => {
  t.load({ stage: 'welcome', page: 1 });
  t.g.Player.Red.seated = true;
  expect(t.g.Player.Red.host).toBeFalsy();
  if (method === 'token') {
    t.s.rotate(t.find('KISS'), 0, true, 'Red');
  } else {
    t.chat('https://dune.zone/rulesets/kiss', 'Red');
    t.s.flush();
  }
  expect(t.state().stage).toBe('draft');
});

test('a seated non-host can resize the table', () => {
  t.g.Player.Red.seated = true;
  t.g.onObjectNumberTyped(t.find('dz:draft:count'), 'Red', 3);
  t.s.flush();
  expect(t.state().count).toBe(3);
});

test('random and deal require a seat or the host', () => {
  const initial = t.state();
  t.addRandom('Red');
  expect(t.state()).toEqual(initial);
  t.g.Player.Red.seated = true;
  t.addRandom('Red');
  t.addRandom('Red');
  const chosen = t.state();
  expect((chosen.draft as Data[]).filter((row) => row.enabled)).toHaveLength(2);
  t.g.Player.Red.seated = false;
  t.startDraft('Red');
  expect(t.state()).toEqual(chosen);
  t.g.Player.Red.seated = true;
  t.startDraft('Red');
  expect(t.state().picks).toHaveLength(2);
});

test('draft controls ignore clicks while a crest is held', () => {
  t.pickFactions();
  const before = t.state();
  t.find(HOUSE_60_DAWN).held_by_color = 'White';
  t.addRandom();
  expect(t.state()).toEqual(before);
  t.startDraft();
  expect(t.state()).toEqual(before);
});

test('a group drag never clicks a control', () => {
  t.pickFactions();
  const before = t.state();
  const crest = t.pieces()[0];
  expect(t.s.press(crest, 'White')).toBe(true);
  for (const key of ['scope', 'random', 'start']) {
    const control = t.find(DRAFT_PREFIX + key);
    for (const [first, last] of [
      [control, crest],
      [crest, control],
    ]) {
      expect(t.s.press(first, 'White', last)).toBe(false);
      t.s.flush();
      expect(t.state()).toEqual(before);
    }
  }
});

test('a double click restores the original grey after the flash', () => {
  const scope = t.find(SCOPE_CONTROL);
  const original = copy(scope.getColorTint());
  clickControl(t.s, SCOPE_CONTROL, 'White', 3);
  expect(copy(scope.getColorTint())).not.toEqual(original);
  clickControl(t.s, SCOPE_CONTROL);
  expect(copy(scope.getColorTint())).toEqual(original);
  expect(t.state().allFactions).toBeFalsy();
});

test('turning a control keeps it under the label and a flip still works', () => {
  const scope = t.find(SCOPE_CONTROL);
  const rotation = copy(scope.getRotation());
  t.s.turn(scope, 15);
  expect(t.state().allFactions).toBeFalsy();
  expect(copy(scope.getRotation())).toEqual(rotation);
  t.s.flip(scope);
  expect(t.state().allFactions).toBe(true);
  expect(copy(scope.getRotation())).toEqual(rotation);
});

test('a reloaded draft ignores clicks from old controls', () => {
  t.pickFactions();
  const old = ['scope', 'random', 'start'].map((key) => t.find(DRAFT_PREFIX + key));
  const before = t.state();
  t.load(before);
  for (const piece of old) {
    expect(piece.isDestroyed()).toBe(true);
    t.s.press(piece, 'White');
    t.s.flush();
    expect(t.state()).toEqual(before);
  }
});

test('a reload removes the borrow control and caption when only the storm is missing', () => {
  const { slots, board } = t.rules as { slots: Data[]; board: Data };
  Object.assign(t.rules, { board: null, slots: slots.filter((slot) => !['spice', 'treachery'].includes(slot.slot)) });
  t.loadDraft();
  const control = supply();
  const caption = t.find('dz:draft:supplyValue');
  expect(control.getPosition().y).toBeGreaterThan(0);
  expect(control.getName()).toBe('Borrow map and decks');
  expect(caption.data.Text.Text).toBe(control.getName());

  Object.assign(t.rules, { board, slots: slots.filter((slot) => slot.slot !== 'storm') });
  t.loadDraft();
  expect(control.isDestroyed()).toBe(true);
  expect(caption.isDestroyed()).toBe(true);
  expect(tags().has(SUPPLY_CONTROL)).toBe(false);
  expect(tags().has('dz:draft:supplyValue')).toBe(false);
});

function borrowSources() {
  const board = t.rules.board;
  delete t.rules.board;
  for (const slug of ['first', 'broken', 'last']) {
    const rule = { id: slug, name: slug[0].toUpperCase() + slug.slice(1), slug, ready: false };
    t.fixtures.catalogue.rulesets.push(rule);
    t.fixtures['rulesets/' + slug] = { ruleset: rule, slots: [], board };
  }
  const recovered = t.fixtures[BROKEN_RULESET] as Data;
  t.fixtures[BROKEN_RULESET] = null;
  return recovered;
}

const status = () => t.find('dz:draft:status').data.Text.Text as string;

test('borrow turns pass a failed source both ways and a flip retries it', () => {
  const recovered = borrowSources();
  t.loadDraft(2, { extra: 'first' });
  for (const [direction, current, target] of [
    [15, 'first', 'last'],
    [-15, 'last', 'first'],
  ] as const) {
    t.s.turn(supply(), direction);
    expect(t.requests.at(-1)).toBe(BROKEN_RULESET);
    expect(t.state().extra).toBe(current);
    expect(status()).toContain('retry');
    t.s.turn(supply(), direction);
    expect(t.state().extra).toBe(target);
  }
  t.s.turn(supply(), 15);
  t.fixtures[BROKEN_RULESET] = recovered;
  t.s.flip(supply());
  expect(t.state().extra).toBe('broken');
  t.s.flip(supply());
  expect(t.state().extra).toBe('last');
  t.s.turn(supply(), 15);
  expect(t.state()).not.toHaveProperty('extra');
});

test('borrow reloads by slug and can replace an unavailable saved source', () => {
  const recovered = borrowSources();
  t.loadDraft(2, { extra: 'broken', draft: t.linkedPicks() });
  expect(t.state().stage).toBe('draft');
  expect(t.state().extra).toBe('broken');
  expect(t.draftRows().filter((row) => row.enabled)).toEqual(t.linkedPicks());
  t.s.turn(supply(), 15);
  expect(t.state().extra).toBe('last');
  const saved = t.state();
  t.fixtures[BROKEN_RULESET] = recovered;
  const rules = t.fixtures.catalogue.rulesets as Data[];
  rules.splice(1, 0, rules.pop()!);
  t.load(saved);
  expect(t.state().extra).toBe('last');
  t.s.turn(supply(), 15);
  expect(t.state().extra).toBe('first');
});

test('a borrow retry restores the saved skin only on its own board', () => {
  const recovered = borrowSources();
  const saved = { stage: 'draft', count: 2, rule: 'kiss', extra: 'broken', skin: 'custom' };
  t.load(saved);
  t.s.flip(supply());
  expect(t.state().skin).toBe('custom');
  t.load(t.state());
  t.fixtures[BROKEN_RULESET] = recovered;
  t.s.flip(supply());
  expect(t.state().skin).toBe('custom');
  expect(t.state().extra).toBe('broken');

  t.fixtures[BROKEN_RULESET] = null;
  t.load(saved);
  t.s.turn(supply(), 15);
  expect(t.state().extra).toBe('last');
  expect(t.state()).not.toHaveProperty('skin');
});

test('the draft can replace a source missing from the catalogue', () => {
  borrowSources();
  t.loadDraft(2, { extra: 'removed', draft: t.linkedPicks() });
  expect(t.state().stage).toBe('draft');
  expect(status()).toContain('choose another');
  t.s.turn(supply(), -15);
  expect(t.state().extra).toBe('last');
  expect(t.draftRows().filter((row) => row.enabled)).toEqual(t.linkedPicks());
});

test.each(['detail', 'catalogue'])(
  'a failed borrow during a trade reload keeps seats for a retry (%s missing)',
  (missing) => {
    const recovered = borrowSources();
    const picks = t.rows.slice(0, 2).map((row, i) => ({ id: row.id, seat: i + 1, ready: false }));
    const saved = { stage: 'swap', count: 2, rule: 'kiss', extra: 'broken', picks };
    const rules = t.fixtures.catalogue.rulesets as Data[];
    if (missing === 'catalogue') {
      rules.splice(rules.indexOf(recovered.ruleset), 1);
    }
    t.load(saved);
    expect(t.state()).toEqual(saved);
    if (missing === 'catalogue') {
      rules.splice(1, 0, recovered.ruleset);
    }
    t.fixtures[BROKEN_RULESET] = recovered;
    t.s.flip(t.find('dz:welcome:coin:0'));
    expect(t.state().stage).toBe('swap');
    expect(t.state().extra).toBe('broken');
    const seats = (rows: Data[]) => Object.fromEntries(rows.map((row) => [row.seat, row.id]));
    expect(seats(t.state().picks)).toEqual(seats(picks));
  }
);

test('the setup controls and small skin are visible without a gear', () => {
  t.rules.slots = [];
  t.requests.length = 0;
  t.loadDraft();
  for (const tag of ['dz:draft:settings', 'dz:draft:settingsTitle', 'dz:rulebook:public']) {
    expect(tags().has(tag), tag).toBe(false);
  }
  for (const key of ['skin', 'rule', 'supply', 'count']) {
    const piece = t.find(DRAFT_PREFIX + key);
    expect(piece.getLock(), key).toBeFalsy();
    expect(piece.interactable, key).not.toBe(false);
    expect(piece.getPosition().y, key).toBeGreaterThan(0);
    expect(piece.getPosition().z, key).toBeGreaterThan(11);
  }
  const skin = t.find('dz:draft:skin');
  for (const key of ['skin', 'rule', 'supply', 'count', 'eye', 'prev', 'next']) {
    const mark = t.find(DRAFT_PREFIX + key);
    expect(mark.data.ColorDiffuse.a, key).toBe(0);
    expect(mark.getScale().y, key).toBeLessThan(0.3);
    expect(mark.data.ChildObjects.length, key).toBeGreaterThan(0);
  }
  for (const [key, title] of [
    ['random', 'Add random'],
    ['start', 'Start'],
  ]) {
    expectControl(t.find(DRAFT_PREFIX + key), t.find(DRAFT_PREFIX + key + 'Title'), title);
  }
  expect(skin.getScale().x).toBeLessThan(2.5);
  expect(skin.data.Description).toContain('Alt');
  expect(copy(skin.data.AltLookAngle)).toEqual({ x: 0, y: 180, z: 0 });
  t.s.turn(skin, 15);
  expect(t.state().skin).toBe('custom');
  expect(t.requests.filter((key) => key === 'boards/plain')).toHaveLength(1);
});

test('a click adds and removes without a button covering the drag target', () => {
  t.toggleScope();
  const original = t.draftRows();
  for (const enabled of [true, false]) {
    const tile = t.find('House 00 / Dawn');
    expect(tile.getButtons()).toHaveLength(0);
    t.g.onObjectPickUp('White', tile);
    t.s.flush(6);
    t.s.dropOn(tile, tile);
    expect(t.draftRows()).toContainEqual({ id: '0'.repeat(32), enabled });
  }
  expect(t.draftRows()).toEqual(original);
  expect(t.find('dz:draft:empty').data.Text.Text).toBe('Your picks appear here');
});

test('releasing a group does not click the last crest', () => {
  const before = t.draftRows();
  const tiles = [60, 61].map((i) => t.find(dawnLabel(i)));
  for (const tile of tiles) {
    tile.held_by_color = 'White';
    t.g.onObjectPickUp('White', tile);
  }
  for (const tile of tiles) {
    tile.held_by_color = undefined;
    t.s.dropOn(tile, tile);
  }
  expect(t.draftRows()).toEqual(before);
});

test('a long hold, a move or a rotation cancels the click', () => {
  /* Turning a single-print family leaves the edition unchanged. */
  const tile = t.find(HOUSE_60_DAWN);
  const before = t.draftRows();
  t.g.onObjectPickUp('White', tile);
  t.s.flush(36);
  t.s.dropOn(tile, tile);
  t.g.onObjectPickUp('White', tile);
  t.s.dropOn(tile, t.find('House 61 / Dawn'));
  t.g.onObjectPickUp('White', tile);
  t.s.turn(tile, 15);
  t.s.dropOn(tile, tile);
  expect(t.draftRows()).toEqual(before);
});
