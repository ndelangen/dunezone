import { expect, test, vi } from 'vite-plus/test';

import { PLANET, TROOP, TROOP_MODIFIER } from '../../src/shared/assetIds';
import discoverySpiceCards from '../../src/shared/assets/fixtures/discoverySpiceCards.json';
import { arrakisBoardCapture } from '../../src/shared/boards/arrakisPreset';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { assetPublishingFaction } from '../../src/shared/factions/fixtures/assetPublishingFaction';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import { SPICE_TOKEN_ID } from '../../src/shared/play/spiceToken';
import { ttsAsset, ttsCatalogue, ttsFaction, ttsRulebooks, ttsRuleset } from './tts-data';

const fingerprint = skinFingerprint(skinOutline(arrakisBoardCapture.definition));
const stock = [
  { id: 'stock:gf9', name: 'GF9', shading: `skins/${fingerprint}.gf9.png` },
  { id: 'stock:fancy', name: 'Fancy', shading: `skins/${fingerprint}.fancy.png` },
  { id: 'stock:treachery', name: 'Treachery Online', shading: `skins/${fingerprint}.treachery.png` },
];

const first = { id: 'a', name: 'First', slug: 'first' };
const second = { id: 'b', name: 'Second', slug: 'second' };
const today = Date.parse('2026-10-19T12:00:00Z');

function lastFactionPage(page: unknown[]) {
  return { page, isDone: true, continueCursor: '' };
}

function factionPageArgs(cursor: string | null) {
  return { rulesetId: first.id, paginationOpts: { cursor, numItems: 128, maximumBytesRead: 4_000_000 } };
}

test('the catalogue keeps supplements in order and marks only the rulesets that can start a game', async () => {
  const cover = `/user-images/${'b'.repeat(64)}.jpg`;
  const query = vi.fn(async (_path: string, args: Record<string, unknown>) => ({
    entries: [
      args.page === 2
        ? { ...second, ready: true, coverThumbUrl: 'https://dune.zone' + cover }
        : { ...first, ready: false },
    ],
    pageCount: 2,
  }));
  expect(await ttsCatalogue(query)).toEqual({
    rulesets: [
      { ...first, ready: false },
      { ...second, ready: true, cover },
    ],
    phases: TABLE_PHASES.map(({ id, label, symbol }) => ({ id, label, symbol })),
  });
  expect(query.mock.calls).toEqual([
    ['rulesets:playCatalogue', {}],
    ['rulesets:playCatalogue', { page: 2 }],
  ]);
});

test('a malformed or off-site cover leaves the ruleset available without a cover', async () => {
  const image = `/user-images/${'a'.repeat(64)}.jpg`;
  const entries = [
    image,
    'https://dune.zone/user-images/not-a-hash.jpg',
    'https://dune.zone.example.org' + image,
    'https://dune.zone' + image + '?w=160',
    'http://dune.zone' + image,
    'https://dune.zone/../' + image,
    null,
    { source: 'private' },
  ].map((coverThumbUrl) => ({ ...first, ready: true, coverThumbUrl }));
  const result = await ttsCatalogue(async () => ({ entries, pageCount: 1 }));
  expect(result.rulesets).toStrictEqual(entries.map(() => ({ ...first, ready: true })));
});

test('a large catalogue keeps page order while limiting simultaneous reads', async () => {
  let reading = 0;
  let peak = 0;
  const catalogue = await ttsCatalogue(async (_path, args) => {
    reading++;
    peak = Math.max(peak, reading);
    await Promise.resolve();
    reading--;
    const page = typeof args.page === 'number' ? args.page : 1;
    return { entries: [{ ...first, ready: true, id: String(page) }], pageCount: 22 };
  });
  expect(catalogue.rulesets.map(({ id }) => id)).toEqual(Array.from({ length: 22 }, (_, i) => String(i + 1)));
  expect(peak).toBeLessThanOrEqual(4);
});

test('an invalid page count fails before the cache can retain an incomplete catalogue', async () => {
  const query = vi.fn(async () => ({ entries: [], pageCount: 1.5 }));
  await expect(ttsCatalogue(query)).rejects.toThrow();
  expect(query).toHaveBeenCalledTimes(1);
});

function publishedBook(id: string, slug: string, edition: number) {
  return {
    _id: id,
    slug,
    name: 'Rules for ' + slug,
    current_edition_number: edition,
    pdf: { status: 'ready', href: `/published/rulebooks/${id}/editions/${edition}/rulebook.pdf` },
    created_by: 'owner',
    settings: { size: 'square' },
  };
}

test('only live books with a ready PDF for the exact current edition reach TTS, in public order', async () => {
  const expansion = publishedBook('b'.repeat(32), 'expansion-2'.repeat(16), 4);
  const core = publishedBook('a'.repeat(32), 'core', 1);
  const query = vi.fn(async () => [
    expansion,
    { ...core, is_deleted: true },
    { ...core, pdf: { status: 'preparing', href: null } },
    { ...core, pdf: { ...core.pdf, status: 'failed' } },
    { ...core, current_edition_number: 2 },
    { ...core, pdf: expansion.pdf },
    { ...core, pdf: { ...core.pdf, href: 'https://example.org' + core.pdf.href } },
    { ...core, pdf: { ...core.pdf, href: core.pdf.href + '?download' } },
    core,
  ]);
  expect(await ttsRulebooks(query, 'home-rules')).toStrictEqual({
    books: [
      { id: expansion._id, name: expansion.name, slug: expansion.slug, edition: 4 },
      { id: core._id, name: core.name, slug: core.slug, edition: 1 },
    ],
  });
  expect(query.mock.calls).toEqual([['rulebooks:listByRulesetSlug', { ruleset_slug: 'home-rules' }]]);
});

test('malformed public identities and edition numbers cannot supply PDF paths', async () => {
  const id = 'a'.repeat(32);
  const invalid = [
    ...['', id.slice(1), id + 'b', id.toUpperCase(), '../books'].map((value) => publishedBook(value, 'core', 1)),
    ...['', 'a--b', 'abc/abc'].map((slug) => publishedBook(id, slug, 1)),
    ...[0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1].map((edition) => publishedBook(id, 'core', edition)),
    { ...publishedBook(id, 'core', 1), current_edition_number: '1' },
  ];
  expect(await ttsRulebooks(async () => invalid, 'test')).toEqual({ books: [] });
  expect(await ttsRulebooks(async () => [], 'test')).toEqual({ books: [] });
  await expect(ttsRulebooks(async () => null, 'test')).rejects.toThrow();
});

test('a missing ruleset does not trigger a scan of all variants', async () => {
  const query = vi.fn(async () => null);
  expect(await ttsRuleset(query, first.id)).toBeNull();
  expect(query).toHaveBeenCalledTimes(1);
});

test('the ruleset keeps both variants in a family and omits editor geometry', async () => {
  const one = {
    ...first,
    id: 'a'.repeat(32),
    familyId: 'family',
    variantName: 'Classic',
    published: true,
    linked: true,
    color: '#123456',
    preferredColors: ['Green', 'Blue', 'White'],
  };
  const two = {
    ...one,
    ...second,
    id: 'b'.repeat(32),
    variantName: 'Homebrew',
    linked: false,
    preferredColors: ['Red'],
  };
  const defaultStorm = { ...second, type: 'deck' };
  const slots = [
    { slot: 'custom', asset: { ...first, type: 'deck' } },
    { slot: 'fate', asset: { id: 'c', slug: 'house', name: 'House', type: 'deck' } },
  ];
  const query = vi.fn(async (path: string) =>
    path === 'playCatalogue:rulesetSupply'
      ? {
          ruleset: first,
          slots: [...slots, { slot: 'boardSkins', asset: { ...second, type: 'skin' } }],
          defaultStorm,
          board: { ...arrakisBoardCapture, asset: second },
        }
      : lastFactionPage([
          { ...one, background: {}, emblem: '/vector/emblem/choam.svg' },
          { ...two, emblem: '/vector/generic/guildeyes.svg' },
        ])
  );
  expect(await ttsRuleset(query, first.id, today)).toEqual({
    ruleset: first,
    board: { asset: second, skinFingerprint: fingerprint, skins: stock },
    factions: [
      {
        ...one,
        emblemObj: '/obj/generic/choam.obj',
        token: `/published/faction-tokens/${one.id}/token.jpg?v=tts-2026-10-19`,
      },
      {
        ...two,
        emblemObj: '/obj/generic/guild-eyes.obj',
        token: `/published/faction-tokens/${two.id}/token.jpg?v=tts-2026-10-19`,
      },
    ],
    slots,
    defaultStorm,
  });
  expect(query.mock.calls).toEqual([
    ['playCatalogue:rulesetSupply', { rulesetId: first.id }],
    ['playCatalogue:draftableFactionPage', factionPageArgs(null)],
  ]);
});

test('the draft lists more than 500 variants once each and follows the cursor through an empty page', async () => {
  const variants = Array.from({ length: 501 }, (_, index) => ({
    id: String(index).padStart(32, '0'),
    slug: 'variant-' + index,
    name: 'Variant ' + index,
    color: '#123456',
    linked: index < 500,
    published: true,
  }));
  const last = variants[500]!;
  const sheet = `/published/factions/${last.id}/sheet.pdf?v=late-revision`;
  const pages = [
    variants.slice(0, 128),
    [],
    variants.slice(128, 256),
    variants.slice(256, 384),
    [variants[383], ...variants.slice(384, 500), { ...last, sheet }],
  ];
  const query = vi.fn().mockResolvedValueOnce({ ruleset: first, slots: [], board: null });
  for (const [index, page] of pages.entries()) {
    query.mockResolvedValueOnce({ page, isDone: index === pages.length - 1, continueCursor: String(index + 1) });
  }
  const ruleset = await ttsRuleset(query, first.id, today);
  expect(ruleset?.factions.map(({ id }) => id)).toEqual(variants.map(({ id }) => id));
  expect(ruleset?.factions.at(-1)).toMatchObject({ id: last.id, linked: false, sheet });
  expect(query.mock.calls.slice(1)).toEqual(
    [null, '1', '2', '3', '4'].map((cursor) => ['playCatalogue:draftableFactionPage', factionPageArgs(cursor)])
  );
});

test.each([
  ['a repeated cursor', { page: [], isDone: false, continueCursor: 'next' }],
  ['a missing page', { isDone: true, continueCursor: '' }],
  ['a missing completion flag', { page: [], continueCursor: 'another' }],
  ['a malformed variant', { page: [{ id: 'broken' }], isDone: true, continueCursor: '' }],
])('the draft rejects %s on a continuation', async (_label, continuation) => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ ruleset: first, slots: [], board: null })
    .mockResolvedValueOnce({ page: [], isDone: false, continueCursor: 'next' })
    .mockResolvedValueOnce(continuation);
  await expect(ttsRuleset(query, first.id, today)).rejects.toThrow();
  expect(query).toHaveBeenCalledTimes(3);
});

test('a split retries the current page with fewer rows and drops its partial results', async () => {
  const row = { ...first, color: '#123456', linked: true, published: true };
  const query = vi
    .fn()
    .mockResolvedValueOnce({ ruleset: first, slots: [], board: null })
    .mockResolvedValueOnce({ page: [], isDone: false, continueCursor: 'next' })
    .mockResolvedValueOnce({ page: [row], isDone: true, continueCursor: 'skip', pageStatus: 'SplitRequired' })
    .mockResolvedValueOnce({ page: [], isDone: false, continueCursor: 'dense', pageStatus: 'SplitRecommended' })
    .mockResolvedValueOnce({ page: [], isDone: false, continueCursor: 'normal' })
    .mockResolvedValueOnce({ page: [], isDone: true, continueCursor: '' });
  expect((await ttsRuleset(query, first.id))?.factions).toEqual([]);
  expect(query.mock.calls.at(-3)?.[1].paginationOpts).toEqual({
    cursor: 'next',
    maximumBytesRead: 4_000_000,
    numItems: 64,
  });
  expect(query.mock.calls.at(-2)?.[1].paginationOpts).toMatchObject({ cursor: 'dense', numItems: 64 });
  expect(query.mock.calls.at(-1)?.[1].paginationOpts).toMatchObject({ cursor: 'normal', numItems: 128 });
});

test('an incomplete single row fails the request instead of retrying forever', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce({ ruleset: first, slots: [], board: null })
    .mockResolvedValue({ page: [], isDone: true, continueCursor: '', pageStatus: 'SplitRequired' });
  await expect(ttsRuleset(query, first.id)).rejects.toThrow('single faction');
  expect(query).toHaveBeenCalledTimes(9);
});

test('a missing or unsupported emblem leaves the draft token available without a mesh', async () => {
  const variant = { ...first, linked: true, published: true, color: '#123456' };
  const factions = [
    undefined,
    null,
    '/vector/icon/fate.svg',
    '/vector/emblem/nonexistent.svg',
    'https://example.org/emblem.svg',
    { source: 'other' },
  ].map((emblem, index) => ({ ...variant, id: String(index).repeat(32), emblem, emblemObj: 'untrusted' }));
  const result = await ttsRuleset(
    async (path) =>
      path === 'playCatalogue:rulesetSupply' ? { ruleset: first, slots: [], board: null } : lastFactionPage(factions),
    first.id,
    today
  );
  expect(result?.factions).toEqual(
    factions.map(({ id }) => ({
      ...variant,
      id,
      variantName: 'Original',
      preferredColors: [],
      emblemObj: null,
      token: `/published/faction-tokens/${id}/token.jpg?v=tts-2026-10-19`,
    }))
  );
});

test('a custom skin follows the three published built-in looks for the same board', async () => {
  const texture = (key: string) => ({ url: `https://dune.zone/user-images/${key.repeat(64)}.jpg` });
  const textures = { sand: texture('a'), rock: texture('b'), stronghold: texture('c') };
  const skin = { id: 'sunset', name: 'Sunset', creator: 'Author', textures };
  const board = { ...arrakisBoardCapture, skins: [skin] };
  const result = await ttsRuleset(
    async (path) =>
      path === 'playCatalogue:rulesetSupply' ? { ruleset: first, slots: [], board } : lastFactionPage([]),
    first.id
  );
  const imageId = customSkinImageId(skinFingerprint(skinOutline(board.definition)), customSkinLookHash(textures));
  expect(result?.board).toEqual({
    asset: board.asset,
    skinFingerprint: fingerprint,
    skins: [...stock, { id: skin.id, name: skin.name, front: `/published/custom-board-skins/${imageId}/skin.jpg` }],
  });
});

test('a preview only accepts the published front revision for its own faction', async () => {
  const id = 'a'.repeat(32);
  const revision = '10000000-1000-4000-8000-100000000002';
  const path = `/published/faction-tokens/${id}/token.jpg`;
  const front = `${path}?v=${revision}`;
  const variant = { ...first, id, color: '#123456', linked: true, published: true };
  const otherId = 'b'.repeat(32);
  const invalid = [
    () => front,
    (url: string, id: string) => url.replace(id, id + '.back'),
    (url: string) => 'https://example.org' + url,
    (url: string) => url + '&other=1',
    (url: string) => url + '?v=' + revision,
    (url: string) => url.replace(revision, 'bad/part'),
    (url: string) => url.replace(revision, '%xx'),
    (url: string) => url.replace(revision, ''),
    (url: string) => url + '#other',
    (url: string) => url.split('?')[0],
    () => null,
    () => ({}),
  ].map((invalidToken, index) => {
    const rowId = String(index).padStart(32, '0');
    return { ...variant, id: rowId, token: invalidToken(front.replace(id, rowId), rowId) };
  });
  const query = vi.fn(async (name: string) =>
    name === 'playCatalogue:rulesetSupply'
      ? { ruleset: first, slots: [], board: null }
      : lastFactionPage([
          { ...variant, token: front },
          { ...variant, id: otherId, token: front.replace(id, otherId), published: false },
          ...invalid,
        ])
  );
  const result = await ttsRuleset(query, first.id, today);
  expect(result?.factions.map(({ token }) => token)).toEqual([
    front,
    null,
    ...invalid.map((row) => path.replace(id, row.id) + '?v=tts-2026-10-19'),
  ]);
  expect(query).toHaveBeenCalledTimes(2);
  const tomorrow = await ttsRuleset(query, first.id, today + 86_400_000);
  expect(tomorrow?.factions[0]?.token).toBe(front);
});

test('older catalogues refresh previews daily without a separate query per variant', async () => {
  const variant = { ...first, id: 'a'.repeat(32), color: '#123456', linked: true };
  const query = vi.fn(async (path: string) =>
    path === 'playCatalogue:rulesetSupply'
      ? { ruleset: first, slots: [], board: null }
      : lastFactionPage([
          { ...variant, published: true, token: 'untrusted', emblem: '/vector/emblem/atreides.svg' },
          { ...variant, id: 'b'.repeat(32), published: false },
        ])
  );
  const result = await ttsRuleset(query, first.id, today);
  expect(result?.factions[0]?.variantName).toBe('Original');
  expect(result?.factions[0]).not.toHaveProperty('sheet');
  expect(result?.factions.map(({ emblemObj }) => emblemObj)).toEqual(['/obj/emblem/atreides.obj', null]);
  expect(result?.factions.map(({ token }) => token)).toEqual([
    `/published/faction-tokens/${variant.id}/token.jpg?v=tts-2026-10-19`,
    null,
  ]);
  expect(query).toHaveBeenCalledTimes(2);
  const evening = await ttsRuleset(query, first.id, Date.parse('2026-10-19T23:59:59Z'));
  const tomorrow = await ttsRuleset(query, first.id, Date.parse('2026-10-20T00:00:00Z'));
  expect(evening?.factions[0]?.token).toEqual(result?.factions[0]?.token);
  expect(tomorrow?.factions[0]?.token).toBe(`/published/faction-tokens/${variant.id}/token.jpg?v=tts-2026-10-20`);
});

test('only a revisioned PDF for the exact variant reaches the draft, with no extra queries', async () => {
  const id = 'a'.repeat(32);
  const path = `/published/factions/${id}/sheet.pdf`;
  const sheet = path + '?v=revision-1';
  const variant = { ...first, id, color: '#123456', linked: true, published: true };
  const otherId = 'b'.repeat(32);
  const otherSheet = sheet.replace(id, otherId);
  const invalid = [
    () => null,
    () => ({}),
    (url: string) => url.split('?')[0],
    (url: string) => url.replace('revision-1', ''),
    (url: string) => url.replace('revision-1', '%xx'),
    () => sheet,
    (url: string) => 'https://example.org' + url,
    (url: string) => url + '&other=1',
    (url: string) => url + '#other',
  ].map((invalidSheet, index) => {
    const rowId = String(index).padStart(32, '0');
    return { ...variant, id: rowId, sheet: invalidSheet(sheet.replace(id, rowId)) };
  });
  const query = vi.fn(async (name: string) =>
    name === 'playCatalogue:rulesetSupply'
      ? { ruleset: first, slots: [], board: null }
      : lastFactionPage([
          { ...variant, sheet },
          { ...variant, id: otherId, sheet: otherSheet, published: false },
          ...invalid,
        ])
  );
  const result = await ttsRuleset(query, first.id, today);
  expect(result?.factions.map((row) => row.sheet)).toEqual([sheet, otherSheet, ...invalid.map(() => false)]);
  expect(query).toHaveBeenCalledTimes(2);
});

const faction = {
  faction: first,
  data: assetPublishingFaction,
  token: null,
  tokenBack: null,
  cardbacks: { traitor: null, alliance: null },
  leaders: [],
  troops: [],
  traitors: [],
  alliance: null,
};

test('a troop with an unpublished back stays distinguishable from a one-sided troop', async () => {
  const [troop] = faction.data.troops;
  const back = { name: 'Reverse', description: 'Flipped', image: troop!.image };
  const data = {
    ...faction.data,
    troops: [{ ...troop, combat: undefined, back }],
    extras: [{ type: 'deck', slug: 'supplies' }],
  };
  const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
  expect(result?.data?.troops).toEqual([
    {
      troopId: troop!.troopId,
      name: troop!.name,
      count: troop!.count,
      vector: '/obj/troop/atreides.obj',
      star: null,
      hasBack: true,
      faces: [],
    },
  ]);
  expect(result?.data?.extras).toEqual(data.extras);
  expect(result?.data?.preferredColors).toEqual(data.colors);
  expect(result?.data).not.toHaveProperty('colors');
  expect(result?.data?.extraPhases).toEqual([]);
  expect(result?.data?.planets).toEqual([]);
  expect(result?.data?.leaders[0]).not.toHaveProperty('image');
  expect(result?.data?.rules).not.toHaveProperty('advantages');
  expect(result?.emblemObj).toBe('/obj/emblem/atreides.obj');
});

test('faction planets stay in authored order and match troop references after trimming', async () => {
  const [troop] = faction.data.troops;
  const planet = [
    {
      name: ' Meridian ',
      image: '/image/planet/engineered-legacies/meridian-foundry.png',
      description: 'First',
      private: 'omit',
    },
    { name: 'Second', image: '/image/planet/01.png', description: '**Home**' },
  ];
  const troops = [
    { ...troop, planet: 'Meridian ' },
    { ...troop, planet: 'Second' },
    { ...troop, planet: ' ' },
  ];
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, planet, troops } }), first.id);
  expect(result?.data?.planets).toEqual([
    { name: 'Meridian', image: '/image/planet/engineered-legacies/meridian-foundry.png', description: 'First' },
    { name: 'Second', image: '/image/planet/01.png', description: '**Home**' },
  ]);
  expect(result?.data).not.toHaveProperty('planet');
  expect(result?.data?.troops.map((row) => row.planet)).toEqual(['Meridian', 'Second', undefined]);
});

test('an unnamed planet keeps its curated artwork but a missing name field or empty placeholder is skipped', async () => {
  const unnamed = { name: '', image: '/image/planet/03.png', description: '' };
  const planet = [
    { image: unnamed.image },
    { name: null, image: unnamed.image },
    unnamed,
    { name: '   ', image: 'https://example.org/world.png' },
    { name: '', description: 'No artwork' },
  ];
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, planet } }), first.id);
  expect(result?.data?.planets).toEqual([unnamed]);
});

test('named legacy planets keep their text but cannot direct TTS to external or unknown media', async () => {
  const images = [
    'https://example.org/world.png',
    '/image/planet/../other.png',
    '/image/planet/unlisted.png',
    undefined,
  ];
  const planet = images.map((image, i) => ({ name: 'Planet ' + i, image, description: 'Lore' }));
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, planet } }), first.id);
  expect(result?.data?.planets).toEqual(planet.map((row) => ({ ...row, image: null })));
});

test('the full curated planet catalogue is available to homebrew factions', async () => {
  const planet = PLANET.options.map((image, i) => ({ name: 'Planet ' + i, image, description: '' }));
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, planet } }), first.id);
  expect(result?.data?.planets).toEqual(planet);
});

test('reserve plates use each published troop front even when it differs from the emblem and reverse', async () => {
  const [troop] = faction.data.troops;
  const back = { name: 'Reverse', description: '', image: troop!.image };
  const troops = TROOP.options.map((image) => ({ ...troop, image, back }));
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, troops } }), first.id);
  expect(result?.data?.troops.map(({ vector }) => vector)).toEqual(
    TROOP.options.map((path) => path.replace('/vector/', '/obj/').replace('.svg', '.obj'))
  );
});

test('a missing or unknown troop vector leaves the reserve playable without a relief', async () => {
  const images = [
    undefined,
    '/vector/troop/unknown.svg',
    '/vector/troop/../icon/eye.svg',
    '/vector/emblem/atreides.svg',
  ];
  const troops = images.map((image) => ({ ...faction.data.troops[0], image, vector: '/obj/troop/injected.obj' }));
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, troops } }), first.id);
  expect(result?.data?.troops.map(({ vector }) => vector)).toEqual([null, null, null, null]);
});

test('reserve plates distinguish elite troops sharing the regular silhouette by their front star and hue', async () => {
  const [troop] = faction.data.troops;
  const image = '/vector/troop/fremen.svg';
  const hue = '#cC121a';
  const back = { name: 'Reverse', description: '', image, star: '/vector/troop_modifier/star-left.svg', hue };
  const troops = [
    { ...troop, image, back, hue },
    ...TROOP_MODIFIER.options.map((star) => ({ ...troop, image, star, hue })),
    { ...troop, image, star: '/vector/troop_modifier/star-right.svg', hue: 'invalid' },
    { ...troop, image, star: '/vector/troop_modifier/../../icon/eye.svg', hue },
  ];
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, troops } }), first.id);
  expect(result?.data?.troops.map(({ vector, star, hue }) => [vector, star, hue])).toEqual([
    ['/obj/troop/fremen.obj', null, undefined],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-left-red.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-left.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right-red.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right.obj', hue],
    ['/obj/troop/fremen.obj', '/obj/troop_modifier/star-right.obj', undefined],
    ['/obj/troop/fremen.obj', null, undefined],
  ]);
});

test('the battle wheel uses each capable side and preserves explicit free support', async () => {
  const [troop] = faction.data.troops;
  const combat = { strength: 0.5, supportedStrength: 1 };
  const back = { name: 'Elite', image: troop!.image, description: '', combat: { ...combat, supportCost: 0 } };
  const data = {
    ...faction.data,
    troops: [
      { ...troop, combat, capable: true, back },
      { ...troop, combat, capable: false },
    ],
  };
  const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
  expect(result?.data?.troops.map(({ faces }) => faces)).toEqual([
    [
      { side: 'front', name: troop!.name, ...combat, supportCost: 1 },
      { side: 'back', name: 'Elite', ...combat, supportCost: 0 },
    ],
    [],
  ]);
});

test('the kit carries the opening treachery deal, hand limit and tracker permission', async () => {
  const deal = { treacheryCount: 0, handLimit: 7, treacheryTracker: true };
  const rules = { ...faction.data.rules, ...deal };
  const result = await ttsFaction(async () => ({ ...faction, data: { ...faction.data, rules } }), first.id);
  expect(result?.data?.rules).toEqual({
    spiceCount: rules.spiceCount,
    startText: rules.startText,
    revivalText: rules.revivalText,
    ...deal,
  });
});

test('valid setup and turn phases survive an invalid declaration and a duplicate ID', async () => {
  const setup = {
    id: 'prediction',
    type: 'prediction',
    title: 'Predict a winner',
    before: 'traitors',
    symbol: '/vector/icon/fate.svg',
  };
  const turn = {
    ...setup,
    id: 'trade',
    type: 'instruction',
    before: 'bidding',
    title: 'Trade',
    priority: -3,
    symbol: '/vector/icon/arrakis-city.svg',
  };
  const extraPhases = [
    setup,
    { ...turn, symbol: 'https://example.org/foreign.svg' },
    { ...turn, instructions: 'Trade with a neighbour.' },
    { ...turn, title: 'Repeat' },
  ];
  const data = { ...faction.data, extraPhases };
  const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
  expect(result?.data?.extraPhases).toEqual([
    {
      id: setup.id,
      type: setup.type,
      allPlayersMustBeReady: false,
      label: setup.title,
      before: setup.before,
      priority: 10,
      symbol: setup.symbol,
    },
    {
      id: turn.id,
      type: turn.type,
      allPlayersMustBeReady: false,
      label: turn.title,
      before: turn.before,
      priority: turn.priority,
      symbol: '/vector/icon/city.svg',
      instructions: 'Trade with a neighbour.',
    },
  ]);
});

test.each(['/vector/emblem/choam.svg', '/vector/generic/choam.svg', '/vector/generic/chaom.svg'])(
  'the CHOAM symbol supplies a mesh for %s',
  async (emblem) => {
    const data = { ...faction.data, emblem };
    const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
    expect(result?.data?.emblem).toBe('/vector/generic/choam.svg');
    expect(result?.emblemObj).toBe('/obj/generic/choam.obj');
    expect(result?.data?.troops[0]?.hasBack).toBe(false);
    expect(result?.data?.extras).toEqual([]);
  }
);

test.each([
  ['guildeyes', 'guild-eyes'],
  ['matres', 'honored-matres'],
  ['mortal', 'draconis-combine'],
  ['flauqre', 'great-house-emblem'],
  ['orbsword', 'sword-and-atom'],
  ['8472', 'species-8472'],
  ['bluks', 'united-earth-federation'],
])('the legacy %s emblem and its OBJ use the same artwork', async (legacy, current) => {
  const data = { ...faction.data, emblem: `/vector/generic/${legacy}.svg` };
  const result = await ttsFaction(async () => ({ ...faction, data }), first.id);
  expect(result?.data?.emblem).toBe(`/vector/generic/${current}.svg`);
  expect(result?.emblemObj).toBe(`/obj/generic/${current}.obj`);
});

test('a missing faction definition cannot supply a kit', async () => {
  expect(await ttsFaction(async () => ({ ...faction, data: null }), first.id)).toBeNull();
});

test('bundle counts, token size and artwork survive without any source definitions', async () => {
  const bundle = { ...first, type: 'bundle' };
  const token = { ...second, type: 'token-disc' };
  const member = { count: 4, front: '/published/round-tokens/b/token.jpg?v=1', backMode: 'same', back: null };
  const supply = {
    asset: { ...bundle, data: { description: 'Kit' } },
    front: null,
    back: null,
    backMode: null,
    members: [{ ...member, asset: { ...token, data: { physicalSize: 1.5, notes: 'draft' } }, backToken: token }],
    membersTruncated: false,
  };
  const result = await ttsAsset(async () => supply, bundle.type, bundle.slug);
  expect(result?.asset).toEqual(bundle);
  expect(result?.members).toEqual([{ ...member, asset: { ...token, data: { physicalSize: 1.5 } } }]);
  await expect(ttsAsset(async () => supply, 'deck', bundle.slug)).rejects.toThrow();
});

test('battle cards carry only their subtitle group through custom decks and standalone supplies', async () => {
  const member = { count: 2, front: 'published', back: null, backMode: null };
  const card = (subName: unknown, type = 'card-treachery') => ({
    ...member,
    asset: { ...second, type, data: { subName, name: 'Secret card', notes: 'Draft' } },
  });
  const supply = {
    ...member,
    asset: { ...first, type: 'deck' },
    membersTruncated: false,
    members: [
      card(' Weapon - Projectile'),
      card('DEFENCE – Custom'),
      card('Defense - Poison'),
      card('Special - Weapon'),
      card('Shield Defense'),
      card('Weaponry'),
      card(4),
      card('Weapon', 'card-custom'),
      card('Weapon', 'card-storm'),
    ],
  };
  const result = await ttsAsset(async () => supply, 'deck', first.slug);
  expect(result?.members.map(({ asset }) => ('data' in asset ? asset.data : undefined))).toEqual([
    { battlePriority: 1 },
    { battlePriority: 2 },
    { battlePriority: 2 },
    { battlePriority: 1 },
    { battlePriority: 2 },
    undefined,
    undefined,
    { battlePriority: 1 },
    undefined,
  ]);
  const single = {
    ...supply,
    asset: { ...second, type: 'card-treachery', data: { physicalSize: 1.5, subName: 'Defense' } },
    members: [],
  };
  const standalone = await ttsAsset(async () => single, single.asset.type, single.asset.slug);
  expect(standalone?.asset).toEqual({
    ...second,
    type: 'card-treachery',
    data: { physicalSize: 1.5, battlePriority: 2 },
  });
});

test('weather cards expose validated placements and distances only', async () => {
  const member = { count: 1, front: 'printed', back: null, backMode: null };
  const spice = { amount: 6, board: { tints: [{ territories: ['arsunt'], stamps: ['spice'] }] } };
  const card = (type: string, data: unknown) => ({ ...member, asset: { ...second, type, data } });
  const supply = {
    ...member,
    asset: { ...first, type: 'deck', data: {} },
    membersTruncated: false,
    members: [
      card('card-spice', spice),
      card('card-storm', { sectors: 4, about: 'unpublished' }),
      card('card-storm', { sectors: 7 }),
      card('card-treachery', spice),
    ],
  };
  const result = await ttsAsset(async () => supply, 'deck', first.slug);
  expect(result?.members.map(({ asset }) => ('data' in asset ? asset.data : undefined))).toEqual([
    { spiceBlow: { amount: 6, territories: ['arsunt'] } },
    { sectors: 4 },
    undefined,
    undefined,
  ]);
});

const printed = { count: 1, front: 'published', back: null, backMode: null };
const spiceDeck = (...cards: unknown[]) => ({
  ...printed,
  asset: { ...first, type: 'deck' },
  members: cards.map((data) => ({ ...printed, asset: { ...second, type: 'card-spice', data } })),
  membersTruncated: false,
});

test('one lookup supplies repeated mines and custom markers without changing ordinary spice', async () => {
  const tints = [{ territories: ['arsunt'] }];
  const mine = { asset_id: 'mine', x: 236, y: 170.5 };
  const spice = { asset_id: SPICE_TOKEN_ID, x: 96, y: 68 };
  const plate = { asset_id: 'plate', x: 325, y: 63 };
  const mineCard = { amount: 3, icon: 'spice-mine', board: { tints, tokens: [mine] } };
  const deck = spiceDeck(
    mineCard,
    { ...mineCard, icon: '/vector/icon/spice-mine.svg' },
    { amount: 6, board: { tints, tokens: [spice, plate] } },
    { amount: 8, board: { tints, tokens: [spice] } }
  );
  const mineArt = {
    id: 'mine',
    name: 'Mine 3',
    type: 'token-disc',
    physicalSize: 0.8,
    front: 'mine.jpg',
    back: 'mine.jpg',
  };
  const plateArt = { id: 'plate', name: 'Scout', type: 'token-plate', front: 'front.jpg', back: 'back.jpg' };
  const query = vi.fn(async (path: string) =>
    path === 'playCatalogue:assetSupply' ? deck : [{ ...plateArt, symbol: 'unused', notes: 'draft' }, mineArt]
  );
  const result = await ttsAsset(query, 'deck', first.slug);
  expect(query).toHaveBeenCalledTimes(2);
  expect(query).toHaveBeenCalledWith('playCatalogue:spiceMarkers', { ids: ['mine', 'plate'] });
  const mineEffect = {
    amount: 3,
    territories: ['arsunt'],
    spots: [[236, 170.5]],
    replaceSpice: true,
    tokens: [{ ...mineArt, kind: 'mine', spot: [236, 170.5], territory: 'arsunt' }],
  };
  expect(
    result?.members.map(({ asset }) => 'data' in asset && 'spiceBlow' in asset.data && asset.data.spiceBlow)
  ).toEqual([
    mineEffect,
    mineEffect,
    {
      amount: 6,
      territories: ['arsunt'],
      spots: [[96, 68]],
      tokens: [{ ...plateArt, kind: 'custom', spot: [325, 63] }],
    },
    { amount: 8, territories: ['arsunt'], spots: [[96, 68]] },
  ]);
});

test('65 distinct marker prints span two bounded lookups and repeated placements share the print', async () => {
  const ids = Array.from({ length: 65 }, (_, i) => `scout-${String(i).padStart(2, '0')}`);
  const placements = [...ids, ids[0]!];
  const deck = spiceDeck(
    ...placements.map((asset_id) => ({
      amount: 1,
      board: { tints: [{ territories: ['arsunt'] }], tokens: [{ asset_id, x: 120, y: 180 }] },
    }))
  );
  const batches: string[][] = [];
  const result = await ttsAsset(
    async (path, args) => {
      if (path === 'playCatalogue:assetSupply') {
        return deck;
      }
      const batch = args.ids as string[];
      batches.push(batch);
      return batch.map((id) => ({ id, name: id, type: 'token-disc', front: id + '.jpg', back: 'back.jpg' }));
    },
    'deck',
    first.slug
  );
  expect(batches).toEqual([ids.slice(0, 64), ids.slice(64)]);
  expect(
    result?.members.map(
      ({ asset }) => 'data' in asset && 'spiceBlow' in asset.data && asset.data.spiceBlow?.tokens?.[0]?.front
    )
  ).toEqual(placements.map((id) => id + '.jpg'));
});

test('a mine can land at its printed spot in any of the named territories', async () => {
  const mine = { asset_id: 'mine', x: 366, y: 244 };
  const deck = spiceDeck({
    amount: 3,
    icon: 'spice-mine',
    board: { asset_id: 'arrakis', tints: [{ territories: ['hill', 'valley'] }], tokens: [mine] },
  });
  const art = { id: 'mine', name: 'Mine', type: 'token-disc', front: 'mine.jpg', back: 'mine.jpg' };
  const result = await ttsAsset(
    async (path) => (path === 'playCatalogue:assetSupply' ? deck : [art]),
    'deck',
    first.slug
  );
  expect(result?.members[0]?.asset).toHaveProperty('data.spiceBlow', {
    amount: 3,
    boardId: 'arrakis',
    territories: ['hill', 'valley'],
    spots: [[366, 244]],
    replaceSpice: true,
    tokens: [{ ...art, kind: 'mine', spot: [366, 244] }],
  });
});

test('a scout in the header and on a second highlighted territory keeps its own print', async () => {
  const marker = { asset_id: 'scout', layerId: 'scout', x: 366, y: 244 };
  const deck = spiceDeck({
    amount: 3,
    board: {
      asset_id: 'arrakis',
      typeToken: { asset_id: 'scout' },
      tints: [{ territories: ['hill'] }, { id: 'scouting', territories: ['valley'] }],
      tokens: [{ asset_id: SPICE_TOKEN_ID, x: 244, y: 244 }, marker],
    },
  });
  const art = { id: 'scout', name: 'Scout', type: 'token-plate', front: 'scout.jpg', back: 'back.jpg' };
  const result = await ttsAsset(
    async (path) => (path === 'playCatalogue:assetSupply' ? deck : [art]),
    'deck',
    first.slug
  );
  expect(result?.members[0]?.asset).toHaveProperty('data.spiceBlow.tokens', [
    { ...art, kind: 'custom', spot: [366, 244] },
  ]);
});

test('a missing or malformed mine never turns into loose spice', async () => {
  const mine = { asset_id: 'gone', x: 120, y: 180 };
  const card = (tokens: unknown[]) => ({
    amount: 5,
    icon: 'spice-mine',
    board: { tints: [{ territories: ['arsunt'] }], tokens },
  });
  const deck = spiceDeck(card([mine]), card([]), card([{ ...mine, x: -1 }]));
  const query = vi.fn(async (path: string) => (path === 'playCatalogue:assetSupply' ? deck : []));
  const result = await ttsAsset(query, 'deck', first.slug);
  expect(query).toHaveBeenCalledWith('playCatalogue:spiceMarkers', { ids: ['gone'] });
  expect(result?.members[0]?.asset).toMatchObject({
    data: { spiceBlow: { replaceSpice: true, tokens: [{ id: 'gone', kind: 'mine', spot: [120, 180] }] } },
  });
  for (const member of result!.members.slice(1)) {
    expect(member.asset).not.toHaveProperty('data.spiceBlow');
  }
});

test('Discovery uses a distinct destination and matches both authored and referenced pile backs', async () => {
  const card = discoverySpiceCards[0]!;
  const [spice, marker] = card.board.tokens;
  const deck = spiceDeck({
    ...card,
    board: { ...card.board, tokens: [{ ...spice, asset_id: SPICE_TOKEN_ID }, marker] },
  });
  const emblem = card.icon;
  const source = {
    ...second,
    type: 'token-disc',
    data: { back: { mode: 'custom', face: { image: emblem, notes: 'draft' } } },
  };
  const bundle = {
    ...printed,
    asset: { ...first, type: 'bundle' },
    membersTruncated: false,
    members: [
      { ...printed, asset: source, back: 'pile.jpg', backMode: 'custom' },
      {
        ...printed,
        asset: { ...first, type: 'token-disc', data: { physicalSize: 2 } },
        back: 'pile.jpg',
        backMode: 'reference',
        backToken: source,
      },
    ],
  };
  const piles = await ttsAsset(async () => bundle, 'bundle', first.slug);
  expect(piles?.members.map(({ asset }) => 'data' in asset && asset.data)).toEqual([
    { backKey: emblem },
    { physicalSize: 2, backKey: emblem },
  ]);
  const result = await ttsAsset(
    async (path) =>
      path === 'playCatalogue:assetSupply'
        ? deck
        : [
            {
              id: marker!.asset_id,
              name: 'Marker',
              type: 'token-disc',
              symbol: emblem,
              front: 'marker.jpg',
              back: 'marker.jpg',
            },
          ],
    'deck',
    first.slug
  );
  expect(result?.members[0]?.asset).toEqual({
    ...second,
    type: 'card-spice',
    data: {
      spiceBlow: {
        amount: card.amount,
        boardId: card.board.asset_id,
        territories: ['sihaya_ridge'],
        spots: [[spice!.x, spice!.y]],
        tokens: [
          {
            kind: 'discovery',
            id: marker!.asset_id,
            key: emblem,
            spot: [marker!.x, marker!.y],
            territory: 'cielago_east',
          },
        ],
      },
    },
  });
});

const looseCard = {
  asset: { ...first, type: 'card-homeworld' },
  front: 'print',
  back: null,
  backMode: null,
  cardDeck: null,
  members: [],
  membersTruncated: false,
};
test.each([
  null,
  '/assets/card-homeworld/first',
  '/assets/deck/second',
  '/assets/card-homeworld/a/b',
  'https://dune.zone/assets/card-homeworld/second',
])('former addresses stop at %s', async (path) => {
  const query = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(path);
  expect(await ttsAsset(query, looseCard.asset.type, first.slug)).toBeNull();
  expect(query).toHaveBeenCalledTimes(2);
});

test('a former address must still supply the exact current asset', async () => {
  const query = vi
    .fn()
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce('/assets/card-homeworld/second')
    .mockResolvedValueOnce(looseCard);
  await expect(ttsAsset(query, looseCard.asset.type, first.slug)).rejects.toThrow('does not match');
});

test('a preset never replaces a missing deck publication or a specified back', async () => {
  const deck = { ...second, type: 'deck', data: { note: 'private' } };
  for (const patch of [
    { cardDeck: deck },
    { cardDeck: undefined },
    { backMode: 'dangling' },
    { back: 'custom', backMode: 'custom' },
    { front: null },
  ]) {
    const row = { ...looseCard, ...patch };
    const query = vi.fn().mockResolvedValue(row);
    const result = await ttsAsset(query, row.asset.type, row.asset.slug);
    expect(query).toHaveBeenCalledTimes(1);
    expect(result?.back).toBe(row.back);
    expect(result).not.toHaveProperty('cardDeck');
  }
});

test.each([null, 'https://other.invalid/card.jpg', '/published/cardback-presets/traitor/cardback.jpg'])(
  'unusable preset %s leaves a loose card incomplete',
  async (href) => {
    const query = vi
      .fn()
      .mockResolvedValueOnce(looseCard)
      .mockResolvedValueOnce([{ key: 'homeworld', href }]);
    expect((await ttsAsset(query, looseCard.asset.type, looseCard.asset.slug))?.back).toBeNull();
  }
);
