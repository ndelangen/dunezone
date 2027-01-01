import { afterEach, expect, test, vi } from 'vite-plus/test';

import { draftCatalogue } from './draftCatalogue';
import { boardChoice, checkSkins } from './sessionBoard';
import { indexFor, restorePicks } from './sessionCatalogue';
import type { SetupState } from './sessionCatalogue';

const seats = ['White', 'Red'] as const;
const amber = { slug: 'amber', name: 'Amber', id: 'a', published: true, token: '/a.jpg' };
const blue = { slug: 'blue', name: 'Blue', id: 'b', published: true, token: '/b.jpg' };
const rows = [amber, blue, { ...amber, slug: 'amber-second', id: 'c' }];
const { lookup } = draftCatalogue(rows);

test('the first matching ruleset retains its one-based catalogue index', () => {
  const list = [{ slug: 'base' }, { slug: 'extra' }, { slug: 'extra' }];
  expect(indexFor(list, 'extra')).toBe(2);
  expect(indexFor(list, 'absent')).toBeUndefined();
});

test('restore trades by seat even when the save lists guests first', () => {
  const result = restorePicks(rows, lookup, seats, [
    { seat: 2, id: 'b', guest: true },
    { seat: 1, id: 'c', ready: true },
  ]);
  expect(result?.picks).toEqual([{ ready: true, ...rows[2] }, blue]);
  expect(result?.picks[1]).not.toBe(blue);
  expect(result?.guests[2]).toBe(true);
});

test('a trade with a missing seat or a repeated family must return to the draft', () => {
  for (const other of [
    { seat: 2, id: 'c' },
    { seat: 2, id: 'absent' },
    { seat: 3, id: 'b' },
  ]) {
    expect(restorePicks(rows, lookup, seats, [{ seat: 1, id: 'a' }, other])).toBeUndefined();
  }
});

const ruleset = { id: 'r', slug: 'classic', name: 'Classic' };
const asset = { id: 'plain', slug: 'plain', name: 'Plain' };
const skin = { id: 'sand', front: '/sand.jpg' };
const board = { asset, skins: [skin] };

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a borrowed map supplies the selected skin only when the main ruleset has no board', () => {
  const state: SetupState = {
    rules: { ruleset, factions: rows, slots: [] },
    supplement: { ruleset, slots: [], board },
  };
  boardChoice(state, skin.id);
  expect(state.board).toBe(asset);
  expect(state.skin).toBe(skin);
  expect(state.skinIndex).toBe(1);

  const other = { ...asset, id: 'other' };
  state.rules = { ruleset, factions: rows, slots: [], board: { asset: other } };
  boardChoice(state, skin.id);
  expect(state.board).toBe(other);
  expect(state.skin).toBeUndefined();
  expect(state.skinIndex).toBe(0);
});

test('a Classic save stays untextured even when the board offers skins', () => {
  const state: SetupState = { rules: { ruleset, factions: rows, slots: [], board } };
  boardChoice(state);
  expect(state.skin).toBeUndefined();
  expect(state.skins).toEqual([skin]);
  expect(state.skinIndex).toBe(0);
});

test('legacy publications match each other and warn once when a new board replaces them', () => {
  const warn = vi.fn();
  vi.stubGlobal('printToAll', warn);
  const state: SetupState = { skin, skins: [skin], skinIndex: 1 };
  checkSkins(state, {});
  expect(state.skin).toBe(skin);
  expect(warn).not.toHaveBeenCalled();
  checkSkins(state, { skinFingerprint: 'changed' });
  checkSkins(state, { skinFingerprint: 'changed' });
  expect(state.skin).toBeUndefined();
  expect(state.skinIndex).toBe(0);
  expect(state.skins).toEqual([]);
  expect(warn).toHaveBeenCalledExactlyOnceWith('The skin may not fit this board. Using Classic.');
});
