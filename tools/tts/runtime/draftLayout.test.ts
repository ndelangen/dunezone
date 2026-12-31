import { expect, test } from 'vite-plus/test';

import { createDraftLayout } from './draftLayout';

const layout = createDraftLayout(() => ({}));

test('the draw keeps every pick on the page and the closest 24 earlier picks when it overflows', () => {
  const pages = [1, 2, 3].map((page) =>
    Array.from({ length: layout.pageSize }, (_, index) => ({
      page,
      slot: index + 1,
      enabled: true,
      rows: [{ id: `${page}-${index + 1}` }],
    }))
  );
  const families = pages.flat();
  const plan = layout.plan({ families, pages, page: 2, search: '', matches: families.length });
  expect(plan).toMatchObject({ count: 156, shown: 116, choices: 0 });
  for (const family of pages[1]) {
    expect(plan.byKey[`crest:${family.slot}`].family).toBe(family);
  }
  expect(plan.byKey['pool:1-28']).toBeUndefined();
  expect(plan.byKey['pool:1-29'].family).toBe(pages[0][28]);
  expect(plan.byKey['pool:3-40'].family).toBe(pages[2][39]);
  expect(plan.byKey['pool:3-41']).toBeUndefined();
});

test('filtering leaves picks in catalogue order and centres the short last row of choices', () => {
  const hidden = { enabled: true, rows: [{ id: 'hidden' }] };
  const page = Array.from({ length: 12 }, (_, index) => ({
    page: 1,
    slot: index + 1,
    enabled: index === 1,
    rows: [{ id: String(index) }],
  }));
  const draft = { families: [hidden, ...page], pages: [page], page: 1, matches: page.length, search: 'house' };
  const { byKey, choices } = layout.plan(draft);
  expect(byKey['pool:hidden']).toMatchObject({ name: 1, offPage: true, x: -2.16 });
  expect(byKey['crest:2']).toMatchObject({ name: 2, offPage: false, x: 2.16 });
  expect(choices).toBe(11);
  expect(byKey['crest:12'].x).toBe(0);
  expect(byKey['crest:12'].z).toBeLessThan(byKey['crest:11'].z);
});

test('a single match reserves space around the variant arrows as well as the enlarged crest', () => {
  const families = [{ enabled: false, rows: [{ id: 'first' }, { id: 'second' }], page: 1, slot: 1 }];
  const plan = layout.plan({ families, pages: [families], page: 1, search: 'house', matches: 1 });
  expect(plan.byKey['crest:1']).toMatchObject({ x: 0, z: layout.focusZ, diameter: 6.24 });
  function clearAt(x: number) {
    const piece = { getPosition: () => ({ x, z: layout.focusZ }), getScale: () => ({ x: 0.5 }) };
    return layout.clearOfResults(piece as GObject, plan);
  }
  expect(clearAt(0)).toBe(false);
  for (const side of [-1, 1]) {
    expect(clearAt(side * 6.47)).toBe(false);
    expect(clearAt(side * 6.48)).toBe(true);
  }
});
