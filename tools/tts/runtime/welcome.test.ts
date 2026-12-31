import { expect, test } from 'vite-plus/test';

import { api } from './files';
import { coverLabel } from './rulebooksTitle';
import { catalogueLayout, coverUrl } from './welcomeLayout';

const name = 'Arrakis';
const slug = 'arrakis';
const catalogue = {
  rulesets: Array.from({ length: 11 }, (_, i) => ({ name, slug, ready: i !== 0 })),
};

test('a filtered catalogue keeps the original ruleset numbers and centres the last row', () => {
  const first = catalogueLayout({ catalogue });
  expect(first).toMatchObject({ canExpand: true, pages: 2, page: 1, bannerZ: 10.8 });
  expect(first.covers.map((item) => item.index)).toEqual([2, 3, 4, 5, 6, 7, 8, 9]);
  const last = catalogueLayout({ catalogue, page: 4 });
  expect(last).toMatchObject({ page: 2, bannerZ: 6.9 });
  expect(last.covers.map(({ index, x, z }) => [index, x, z])).toEqual([
    [10, -3.595, -0.65],
    [11, 3.595, -0.65],
  ]);
  const all = catalogueLayout({ catalogue, page: 2, allRulesets: true });
  expect(all.covers.map((item) => item.index)).toEqual([9, 10, 11]);
  expect(all.covers[1].x).toBe(0);
});

test('a loading screen leaves the saved page intact', () => {
  const saved = { page: 3, busy: true };
  expect(catalogueLayout(saved)).toMatchObject({ page: 1, pages: 1, covers: [] });
  expect(saved.page).toBe(3);
});

test('only an uploaded JPG digest replaces the alternating covers', () => {
  const files = { resolve: (url: string) => 'resolved ' + url, url: (path: string) => path };
  const defaults = ['odd', 'even'];
  const digest = 'a0'.repeat(32);
  const cover = '/user-images/' + digest + '.jpg';
  expect(coverUrl(files, defaults, { name, slug, cover }, 2)).toBe('resolved ' + api + 'covers/' + digest + '.jpg');
  for (const other of [undefined, cover + '?v=1', cover.replace('a0', 'A0'), cover.slice(1)]) {
    expect(coverUrl(files, defaults, { name, slug, cover: other }, 5)).toBe('odd');
    expect(coverUrl(files, defaults, { name, slug, cover: other }, 6)).toBe('even');
  }
});

test('native cover labels keep the closest word break and cap each row independently', () => {
  expect(coverLabel('[First]\n<king’s>')).toEqual({ title: "First king's", size: 54 });
  expect(coverLabel('A short but long enough name')).toEqual({ title: 'A short but\nlong enough name', size: 29 });
  expect(coverLabel('a'.repeat(21))).toEqual({ title: 'a'.repeat(19) + '…', size: 32 });
  expect(coverLabel('a'.repeat(21) + ' middle')).toEqual({ title: 'a'.repeat(19) + '…\nmiddle', size: 29 });
});
