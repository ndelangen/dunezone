/* Ported from draft_controls.py: draft controls, and recovering missing boards or decks. */
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';

import { modal } from '../runtime/modal';
import { clickControl, expectControl } from './controls';
import type { DraftTable } from './draft';
import { DRAFT_PREFIX, HOUSE_60_DAWN, SCOPE_CONTROL, createDraftTable, dawnLabel } from './draft';
import type { Data } from './fakeTable';
import { chooseSetupOption, openSetupOptions, setupOptionId, setupPanel } from './setupOptions';

const BROKEN_RULESET = 'rulesets/broken';
const OPTIONS = 'dz:draft:options';

let t: DraftTable;

beforeEach(() => {
  t = createDraftTable();
});

afterEach(() => {
  t.s.uninstall();
});

const copy = <T>(value: T) => JSON.parse(JSON.stringify(value)) as T;
const tags = () => new Set(t.s.objects().map((piece) => piece.getGMNotes() as string));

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
  t.g.onObjectNumberTyped(t.find(OPTIONS), 'Red', 3);
  t.s.flush();
  expect(t.state().count).toBe(3);
});

test.each([
  [2, 'fewer', -15, 16],
  [16, 'more', 15, 2],
] as const)('the seat buttons stop at %i while Q and E still wrap', (limit, action, step, wrapped) => {
  t.loadDraft(limit);
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, action);
  chooseSetupOption(t.s, 'confirm');
  expect(t.state().count).toBe(limit);
  t.s.turn(t.find(OPTIONS), step);
  expect(t.state().count).toBe(wrapped);
});

test('a guest click from an older panel cannot discard the draft after zooming or reopening Options', () => {
  t.g.Player.Red.seated = true;
  t.pickFactions();
  const before = t.state();
  function delayedClick(id: string) {
    const panel = t.s.ui.xml;
    t.g.setupOption(t.g.Player.Red, '-1', id);
    t.s.flush();
    expect(t.state()).toEqual(before);
    expect(t.s.ui.xml).toBe(panel);
  }
  openSetupOptions(t.s, 'draft');
  const initial = setupOptionId(t.s, 'rulesets');
  const zoom = chooseSetupOption(t.s, 'zoom');
  delayedClick(initial);
  delayedClick(zoom);
  expect(setupPanel(t.s).querySelector('[id^="setupOption_rulesets_"]')).toBeNull();
  chooseSetupOption(t.s, 'zoom');
  const restored = setupOptionId(t.s, 'rulesets');
  expect(restored).not.toBe(initial);
  delayedClick(initial);
  chooseSetupOption(t.s, 'cancel');
  openSetupOptions(t.s, 'draft');
  delayedClick(restored);
  const confirmSettings = setupOptionId(t.s, 'confirm');
  chooseSetupOption(t.s, 'rulesets', 'Red');
  delayedClick(confirmSettings);
  chooseSetupOption(t.s, 'confirm');
  expect(t.state().stage).toBe('welcome');
});

test('Cancel keeps the draft intact when another player asks to change rulesets', () => {
  t.g.Player.Red.seated = true;
  t.pickFactions();
  const before = t.state();
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'more');
  chooseSetupOption(t.s, 'rulesets', 'Red');
  expect(t.state()).toEqual(before);
  chooseSetupOption(t.s, 'cancel');
  expect(t.state()).toEqual(before);
  expect(t.s.ui.xml).toBe('');
});

test('Confirm applies changes from both players once and keeps the search and selected crests', () => {
  t.g.Player.Red.seated = true;
  t.fixtures.catalogue.rulesets.push({ id: 's', name: 'Other', slug: 'other', ready: false });
  t.load({ stage: 'welcome', count: 3, showFactionSheets: true });
  const start = t.state();
  const welcome = openSetupOptions(t.s, 'welcome', 'Red');
  expect(welcome.querySelector('[id="setupSkin"]')?.textContent).toBe('Choose a ruleset first');
  expect(welcome.querySelector('[id^="setupOption_skinNext_"]')).toBeNull();
  expect(welcome.querySelector('[id="setupMap"]')).toBeNull();
  expect(welcome.querySelector('[id^="setupOption_custom_"]')).toBeNull();
  chooseSetupOption(t.s, 'fewer', 'Red');
  chooseSetupOption(t.s, 'sheets');
  chooseSetupOption(t.s, 'scope', 'Red');
  expect(t.state()).toEqual(start);
  chooseSetupOption(t.s, 'confirm');
  t.s.flip(t.find('KISS'));
  t.toggleScope();
  t.pickFactions();
  t.search('house 71', 'Red');
  const before = t.state();
  expect(before).toMatchObject({
    stage: 'draft',
    count: 2,
    allRulesets: true,
    allFactions: true,
    showFactionSheets: false,
    skin: 'custom',
  });
  expect(t.selectedIds().size).toBe(2);
  const crests = t.expectTokenGuids();
  const changed: Record<string, string> = {};
  t.g.UI.setValue = (id: string, value: string) => {
    changed[id] = value;
  };
  const repaint = vi.fn();
  t.g.UI.setAttribute = repaint;
  t.s.rotate(t.find(OPTIONS), 0, true, 'Red');
  const panel = setupPanel(t.s);
  expect(panel.querySelector('[id="setupSheets"]')?.textContent).toBe('Off');
  expect(panel.querySelector('[id="setupSheets"]')?.getAttribute('color')).toBe(modal.ink);
  expect(panel.querySelector('[id="setupScope"]')?.getAttribute('color')).toBe(modal.background);
  repaint.mockClear();
  const scope = chooseSetupOption(t.s, 'scope');
  const sheets = chooseSetupOption(t.s, 'sheets', 'Red');
  expect(repaint).toHaveBeenCalledTimes(4);
  expect(repaint).toHaveBeenCalledWith(scope, 'colors', modal.neutral.colors);
  expect(repaint).toHaveBeenCalledWith('setupScope', 'color', modal.ink);
  expect(repaint).toHaveBeenCalledWith(sheets, 'colors', modal.selected.colors);
  expect(repaint).toHaveBeenCalledWith('setupSheets', 'color', modal.background);
  chooseSetupOption(t.s, 'more');
  chooseSetupOption(t.s, 'skinPrev', 'Red');
  expect(t.state()).toEqual(before);
  expect(changed).toMatchObject({ setupScope: 'Off', setupSheets: 'On', setupSeatCount: '3' });
  const classic = setupPanel(t.s);
  expect(classic.querySelector('[id="setupSkin"]')?.textContent).toBe('Classic');
  expect(classic.querySelector('[id="setupMapTexture"]')).toBeNull();
  const confirm = chooseSetupOption(t.s, 'confirm', 'Red');
  expect(t.s.ui.xml).toBe('');
  const saved = t.state();
  expect(saved).toEqual({
    ...before,
    count: 3,
    seats: ['White', 'Red', 'Orange'],
    allRulesets: undefined,
    showFactionSheets: true,
    skin: undefined,
  });
  t.g.setupOption(t.g.Player.White, '-1', confirm);
  t.s.flush();
  expect(t.state()).toEqual(saved);
  expect(t.expectTokenGuids()).toEqual(crests);
});

test('a guest seat shortcut updates the open panel after the UI loads', () => {
  t.g.Player.Red.seated = true;
  openSetupOptions(t.s, 'draft');
  const changes: Record<string, string> = {};
  t.g.UI.setValue = (id: string, value: string) => {
    changes[id] = value;
  };
  t.g.UI.loading = true;
  t.g.onObjectNumberTyped(t.find(OPTIONS), 'Red', 4);
  t.g.onUpdate();
  expect(changes).toEqual({});
  t.g.UI.loading = false;
  t.g.onUpdate();
  expect(changes.setupSeatCount).toBe('4');
});

test('a failed resize keeps all edits pending until there are enough seats', () => {
  t.loadDraft(3, { showFactionSheets: true });
  t.g.Player.Red.seated = true;
  t.g.Player.Orange.seated = true;
  const before = t.state();
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'sheets', 'Red');
  chooseSetupOption(t.s, 'fewer');
  chooseSetupOption(t.s, 'confirm');
  expect(t.state()).toEqual(before);
  chooseSetupOption(t.s, 'more');
  chooseSetupOption(t.s, 'confirm', 'Red');
  expect(t.state()).toEqual({ ...before, showFactionSheets: false });
});

test('an unseated player cannot open Options or act on a panel the host opened', () => {
  const before = t.state();
  clickControl(t.s, OPTIONS, 'Red');
  expect(t.s.ui.xml ?? '').not.toContain('setupOptions');
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'more', 'Red');
  const id = chooseSetupOption(t.s, 'rulesets', 'Red');
  expect(t.state()).toEqual(before);
  chooseSetupOption(t.s, 'confirm');
  t.g.setupOption(t.g.Player.White, '-1', id);
  t.s.flush();
  expect(t.state()).toEqual(before);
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
  clickControl(t.s, OPTIONS);
  expect(t.s.ui.xml ?? '').not.toContain('setupOptions');
});

test('a group drag never clicks a control', () => {
  t.pickFactions();
  const before = t.state();
  const crest = t.pieces()[0];
  expect(t.s.press(crest, 'White')).toBe(true);
  for (const key of ['scope', 'random', 'start', 'options']) {
    const control = t.find(DRAFT_PREFIX + key);
    for (const [first, last] of [
      [control, crest],
      [crest, control],
    ]) {
      expect(t.s.press(first, 'White', last)).toBe(false);
      t.s.flush();
      expect(t.state()).toEqual(before);
      expect(t.s.ui.xml ?? '').not.toContain('setupOptions');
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
  const old = ['scope', 'random', 'start', 'options'].map((key) => t.find(DRAFT_PREFIX + key));
  const before = t.state();
  t.load(before);
  for (const piece of old) {
    expect(piece.isDestroyed()).toBe(true);
    t.s.press(piece, 'White');
    t.s.flush();
    expect(t.state()).toEqual(before);
    expect(t.s.ui.xml ?? '').not.toContain('setupOptions');
  }
});

test('a reload removes borrowing from Options when only the storm is missing', () => {
  const { slots, board } = t.rules as { slots: Data[]; board: Data };
  Object.assign(t.rules, { board: null, slots: slots.filter((slot) => !['spice', 'treachery'].includes(slot.slot)) });
  t.loadDraft();
  const panel = openSetupOptions(t.s, 'draft');
  expect(panel.textContent).toContain('Borrow map and decks');
  expect(panel.querySelector('[id^="setupOption_custom_"]')).toBeNull();
  expect(panel.querySelectorAll('Button[id^="setupOption_source"]')).toHaveLength(2);

  Object.assign(t.rules, { board, slots: slots.filter((slot) => slot.slot !== 'storm') });
  t.loadDraft();
  const updated = openSetupOptions(t.s, 'draft');
  expect(updated.textContent).not.toContain('Borrow');
  expect(updated.querySelectorAll('Button[id^="setupOption_source"]')).toHaveLength(0);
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

test('Cancel discards shared edits without fetching the staged source or changing the save', () => {
  borrowSources();
  t.g.Player.Red.seated = true;
  t.loadDraft(2, { extra: 'first', draft: t.linkedPicks(), skin: 'custom' });
  const saved = t.s.save();
  const requests = [...t.requests];
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'more', 'Red');
  chooseSetupOption(t.s, 'sheets');
  chooseSetupOption(t.s, 'scope', 'Red');
  chooseSetupOption(t.s, 'skinPrev');
  chooseSetupOption(t.s, 'sourceNext', 'Red');
  expect(setupPanel(t.s).querySelector('[id="setupSource"]')?.textContent).toBe('Broken');
  expect(t.s.save()).toBe(saved);
  chooseSetupOption(t.s, 'cancel');
  expect(t.s.save()).toBe(saved);
  expect(t.requests).toEqual(requests);
  const restored = openSetupOptions(t.s, 'draft', 'Red');
  expect(restored.querySelector('[id="setupSource"]')?.textContent).toBe('First');
  expect(restored.querySelector('[id="setupSkin"]')?.textContent).toBe('Test');
  expect(restored.querySelector('[id="setupSeatCount"]')?.textContent).toBe('2');
});

test('Confirm fetches just the selected source even if both players click', () => {
  borrowSources();
  t.g.Player.Red.seated = true;
  t.loadDraft(2, { extra: 'first' });
  t.requests.length = 0;
  openSetupOptions(t.s, 'draft');
  chooseSetupOption(t.s, 'sourceNext');
  chooseSetupOption(t.s, 'sourceNext', 'Red');
  expect(t.requests).toEqual([]);
  expect(t.state().extra).toBe('first');
  const id = chooseSetupOption(t.s, 'confirm');
  t.g.setupOption(t.g.Player.Red, '-1', id);
  t.s.flush();
  expect(t.state().extra).toBe('last');
  expect(t.requests.filter((key) => key.startsWith('rulesets/'))).toEqual(['rulesets/last']);
});

function borrow(choice: 'sourceNext' | 'sourcePrev' | 'retry') {
  if (!t.s.session().modules.prompt.owns('setupOptions')) {
    openSetupOptions(t.s, 'draft');
  }
  const before = t.state();
  const requests = [...t.requests];
  chooseSetupOption(t.s, choice);
  expect(t.state()).toEqual(before);
  expect(t.requests).toEqual(requests);
  chooseSetupOption(t.s, 'confirm');
  setupPanel(t.s);
}

test('the source buttons can skip a failed source both ways or retry it', () => {
  const recovered = borrowSources();
  t.loadDraft(2, { extra: 'first' });
  for (const [direction, current, target] of [
    ['sourceNext', 'first', 'last'],
    ['sourcePrev', 'last', 'first'],
  ] as const) {
    borrow(direction);
    expect(t.requests.at(-1)).toBe(BROKEN_RULESET);
    expect(t.state().extra).toBe(current);
    expect(status()).toContain('retry');
    borrow(direction);
    expect(t.state().extra).toBe(target);
  }
  borrow('sourceNext');
  t.fixtures[BROKEN_RULESET] = recovered;
  borrow('retry');
  expect(t.state().extra).toBe('broken');
  expect(setupPanel(t.s).querySelector('[id="setupSource"]')?.textContent).toBe('Broken');
  borrow('sourceNext');
  expect(t.state().extra).toBe('last');
  borrow('sourceNext');
  expect(t.state()).not.toHaveProperty('extra');
});

test('borrow reloads by slug and can replace an unavailable saved source', () => {
  const recovered = borrowSources();
  t.loadDraft(2, { extra: 'broken', draft: t.linkedPicks() });
  expect(t.state().stage).toBe('draft');
  expect(t.state().extra).toBe('broken');
  expect(t.draftRows().filter((row) => row.enabled)).toEqual(t.linkedPicks());
  borrow('sourceNext');
  expect(t.state().extra).toBe('last');
  const saved = t.state();
  t.fixtures[BROKEN_RULESET] = recovered;
  const rules = t.fixtures.catalogue.rulesets as Data[];
  rules.splice(1, 0, rules.pop()!);
  t.load(saved);
  expect(t.state().extra).toBe('last');
  borrow('sourceNext');
  expect(t.state().extra).toBe('first');
});

test('a borrow retry restores the saved skin only on its own board', () => {
  const recovered = borrowSources();
  const saved = { stage: 'draft', count: 2, rule: 'kiss', extra: 'broken', skin: 'custom' };
  t.load(saved);
  borrow('retry');
  expect(t.state().skin).toBe('custom');
  t.load(t.state());
  t.fixtures[BROKEN_RULESET] = recovered;
  borrow('retry');
  expect(t.state().skin).toBe('custom');
  expect(t.state().extra).toBe('broken');

  t.fixtures[BROKEN_RULESET] = null;
  t.load(saved);
  borrow('sourceNext');
  expect(t.state().extra).toBe('last');
  expect(t.state()).not.toHaveProperty('skin');
});

test('the draft can replace a source missing from the catalogue', () => {
  borrowSources();
  t.loadDraft(2, { extra: 'removed', draft: t.linkedPicks() });
  expect(t.state().stage).toBe('draft');
  expect(status()).toContain('choose another');
  borrow('sourcePrev');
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

test('the draft keeps the map preview inside Options', () => {
  t.rules.slots = [];
  t.requests.length = 0;
  t.loadDraft();
  const mapPieces = ['skin', 'skinValue', 'storedMap'];
  for (const tag of ['dz:draft:settings', 'dz:draft:settingsTitle', 'dz:rulebook:public']) {
    expect(tags().has(tag), tag).toBe(false);
  }
  for (const key of ['rule', 'ruleValue', 'supply', 'supplyValue', 'count', 'countValue', ...mapPieces]) {
    expect(tags().has(DRAFT_PREFIX + key), key).toBe(false);
  }
  expect(t.find(OPTIONS).getPosition().z).toBeGreaterThan(11);
  for (const key of ['eye', 'prev', 'next']) {
    const mark = t.find(DRAFT_PREFIX + key);
    expect(mark.data.ColorDiffuse.a, key).toBe(0);
    expect(mark.getScale().y, key).toBeLessThan(0.3);
    expect(mark.data.ChildObjects.length, key).toBeGreaterThan(0);
  }
  for (const [key, title] of [
    ['options', 'Options'],
    ['random', 'Add random'],
    ['start', 'Start'],
  ]) {
    expectControl(t.find(DRAFT_PREFIX + key), t.find(DRAFT_PREFIX + key + 'Title'), title);
  }
  const panel = openSetupOptions(t.s, 'draft');
  expect(panel.querySelectorAll('Image[id="setupMap"]')).toHaveLength(1);
  expect(panel.querySelector('[id="setupMapTexture"]')).toBeNull();
  chooseSetupOption(t.s, 'skinNext');
  t.g.onUpdate();
  expect(setupPanel(t.s).querySelectorAll('Image[id="setupMapTexture"]')).toHaveLength(1);
  expect(t.state()).not.toHaveProperty('skin');
  chooseSetupOption(t.s, 'confirm');
  expect(t.state().skin).toBe('custom');
  for (const key of mapPieces) {
    expect(tags().has(DRAFT_PREFIX + key), key).toBe(false);
  }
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
