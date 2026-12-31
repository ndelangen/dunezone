import { expect, test } from 'vite-plus/test';

import { draftCatalogue } from './draftCatalogue';

function row(slug: string, name: string, linked = false) {
  return { id: slug, slug, name, linked, published: true, token: '/shared.jpg' };
}

test('a late alias unites two families before assigning slots', () => {
  const first = row('classic', 'Atreides');
  const second = row('copy', 'Duke', true);
  const bridge = { ...row('bridge', 'House Atreides'), familyId: second.id };
  const unseen = row('other', 'Another house');
  for (const rows of [
    [first, second, unseen, bridge],
    [bridge, unseen, second, first],
  ]) {
    const { families, lookup } = draftCatalogue(rows);
    expect(families).toEqual([
      { rows: [second, first, bridge], index: 1, linked: true, enabled: false },
      { rows: [unseen], index: 1, linked: false, enabled: false },
    ]);
    expect(lookup.bridge?.family).toBe(families[0]);
    expect(lookup.bridge?.index).toBe(3);
  }
});

test('old picks prefer enabled copies, then the linked edition, then slug order', () => {
  const rows = [row('z', 'Ixians', true), row('a', 'Ixians', true), row('b', 'Ixians')];
  const saved = (a: boolean, z: boolean, b: boolean) => ({
    draft: [
      { id: 'a', enabled: a },
      { id: 'z', enabled: z },
      { id: 'b', enabled: b },
    ],
  });
  expect(draftCatalogue(rows, saved(true, true, true)).families[0].index).toBe(1);
  expect(draftCatalogue(rows, saved(false, true, true)).families[0].index).toBe(2);
  expect(draftCatalogue(rows, saved(false, false, true)).families[0]).toMatchObject({ index: 3, enabled: true });
  const disabled = draftCatalogue(rows, { draft: [{ id: 'b', enabled: false }] });
  expect(disabled.families[0]).toMatchObject({ index: 3, enabled: false });
});

test('only published rows with a crest can link families', () => {
  const first = row('a', 'Atreides');
  const second = row('b', 'Duke');
  const alias = { ...row('bridge', 'House Atreides', true), familyId: second.id };
  for (const hidden of [
    { ...alias, published: false },
    { ...alias, token: null },
  ]) {
    const { families, lookup } = draftCatalogue([first, second, hidden]);
    expect(families.map((family) => family.rows)).toEqual([[first], [second]]);
    expect(lookup.bridge).toBeUndefined();
  }
});

test.each([
  ['House_Atreides (Unfinished)', 'Atreides'],
  ['HOUSE richese', 'Richese'],
  ['Bene Tleilaxu', 'Tleilaxu'],
  ['Thaydean-Ixians (In Progress)', 'Ixians'],
  ['Ginaz Swordmasters', 'Ginaz'],
  ['Spice Smugglers', 'Smugglers'],
  ['Combine Honnete Ober Advancer Mercantiles', 'CHOAM'],
  ['Emperor\tCHOAM [Herring Edition]', 'Emperor'],
  ['Bîr-Élysée', 'bîr Élysée'],
])('legacy edition %s belongs to %s', (edition, name) => {
  const { lookup } = draftCatalogue([row('a', edition), row('b', name)]);
  expect(lookup.a?.family.rows).toHaveLength(2);
});

test('older catalogues may omit links and unpublished rows may lack token data', () => {
  const first = row('a', 'Atreides');
  const second = { id: 'b', slug: 'b', name: 'Fremen', published: true, token: '/fremen.jpg' };
  const draft = draftCatalogue([second, first, { id: 'c', slug: 'c', name: 'Guild' }]);
  expect(draft.families.map((family) => family.rows)).toEqual([[first], [second]]);
});

test('blank labels stay separate even if their crests match', () => {
  expect(draftCatalogue([row('a', '-'), row('b', '?!')]).families).toHaveLength(2);
});
