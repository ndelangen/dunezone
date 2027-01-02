import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createDraftLayout } from './draftLayout';
import { createDraftSearch, hasArtwork, save, variant } from './draftSearch';
import type { Faction, Selection } from './draftSearch';
import { createCharacters } from './letterFit';

afterEach(() => {
  vi.unstubAllGlobals();
});

function row(slug: string, name: string, variantName?: string, linked = false) {
  return { id: slug, slug, name, variantName, token: '/' + slug, published: true, linked };
}

function catalogue(factions: Faction[], saved?: Parameters<ReturnType<typeof createDraftSearch>['prepare']>[1]) {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const letters = createCharacters((unit) => unit.charCodeAt(0));
  const { pageSize } = createDraftLayout(() => ({}));
  const search = createDraftSearch(letters, pageSize);
  const draft: Selection & { rules: { factions: Faction[] } } = {
    rules: { factions },
    families: [],
    lookup: {},
    allFactions: false,
    page: 1,
    matches: 0,
    search: '',
    pages: [],
  };
  search.prepare(draft, saved);
  return { draft, ...search };
}

test('the first download needs every published alias of a linked faction', () => {
  const factions = [row('duke', 'Atreides', 'Classic', true), row('house', 'House Atreides'), row('guild', 'Guild')];
  expect(hasArtwork({ factions })).toBe(false);
  expect(hasArtwork({ factions, files: { '/duke': 'one' } })).toBe(false);
  expect(hasArtwork({ factions, files: { '/duke': 'one', '/house': 'two' } })).toBe(true);
});

test('a slug beats identical labels, and tied labels keep the saved edition', () => {
  const factions = [
    row('first', 'Guild', 'Classic', true),
    row('second', 'Guild', 'Classic'),
    row('classic', 'Guild', 'Dawn'),
  ];
  const saved = [{ id: 'second', enabled: true }];
  const { draft, paginate } = catalogue(factions, { draft: saved, search: 'Classic' });
  const family = draft.families[0];
  expect(family.target).toBe(draft.lookup.classic?.index);
  expect(variant(family).id).toBe('second');
  paginate(draft, 'guild classic');
  expect(family.target).toBeUndefined();
  expect(save(draft)).toEqual(saved);
  expect(save({})).toBeUndefined();
});

test('searching by family, edition or slug leaves the chosen edition in the draw', () => {
  const neighbour = row('fleet-70', 'House 70', 'Dawn', true);
  const chosen = row('fleet-71', 'House 71', 'Dawn', true);
  const alternate = row('silver-thread', 'House 71', 'Drift Moon');
  const saved = [neighbour, chosen].map(({ id }) => ({ id, enabled: true }));
  const { draft, paginate } = catalogue([neighbour, chosen, alternate], { draft: saved });
  expect(draft.families.every((family) => !family.search)).toBe(true);
  for (const [query, target] of [
    ['House 71', undefined],
    ['FLEET-71', undefined],
    ['Drift Moon', 2],
    ['silver_thread', 2],
  ] as const) {
    paginate(draft, query);
    expect(draft.matches).toBe(1);
    const [match] = draft.pages[0];
    expect(variant(match)).toBe(chosen);
    expect(match.target).toBe(target);
    expect(save(draft)).toEqual(saved);
  }
  expect(draft.families.every((family) => family.search)).toBe(true);
});

test('search folds ligatures, combining marks and punctuation without changing the saved query', () => {
  const { draft, paginate } = catalogue([row('faction', 'Æsir Œil', 'Été')]);
  for (const term of ['Aesir_Oeil---ete', 'Œil E\u0301te\u0301', 'été', 'AEsir']) {
    paginate(draft, term);
    expect(draft.search).toBe(term);
    expect(draft.matches).toBe(1);
  }
  paginate(draft, '[]<>\n' + '🪐'.repeat(65));
  expect(draft.search).toBe('🪐'.repeat(64));
  expect(draft.pages).toEqual([[]]);
});

test('clearing a restored query returns to the same catalogue page and restores one-based slots', () => {
  const factions = Array.from({ length: 100 }, (_, i) => row(String(i), 'House ' + i, 'Dawn', i < 6));
  const { draft, paginate } = catalogue(factions, { search: 'Dawn', page: 5, browsePage: 3, allFactions: true });
  expect(draft.page).toBe(2);
  expect(draft.pages.map((page) => page.length)).toEqual([52, 48]);
  paginate(draft, '?!');
  expect(draft.page).toBe(3);
  expect(draft.browsePage).toBeUndefined();
  expect(draft.pages.map((page) => page.length)).toEqual([46, 52, 2]);
  expect(draft.families[98]).toMatchObject({ page: 3, slot: 1 });
  paginate(draft, 'absent');
  expect(draft.families[98].page).toBeUndefined();
  expect(draft.families[98].slot).toBeUndefined();
});

test('captions strip markup and shorten at complete characters', () => {
  const { caption } = catalogue([]);
  expect(caption('[A]\r\n <B>🪐C', 5)).toBe('A B🪐C');
  expect(caption('[A]\r\n <B>🪐CD', 5)).toBe('A B🪐…');
});
