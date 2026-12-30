import { expect, test, vi } from 'vite-plus/test';

import { arrakisBoardCapture } from '../../src/shared/boards/arrakisPreset';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { TABLE_PHASES } from '../../src/shared/play/phases';
import { ttsCatalogue, ttsRulebooks, ttsRuleset } from './tts-data';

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
  const path = `/published/faction-tokens/${variant.id}/token.jpg`;
  expect(result?.factions).toMatchObject([
    { variantName: 'Original', emblemObj: '/obj/emblem/atreides.obj', token: path + '?v=tts-2026-10-19' },
    { emblemObj: null, token: null },
  ]);
  expect(result?.factions[0]).not.toHaveProperty('sheet');
  expect(query).toHaveBeenCalledTimes(2);
  const evening = await ttsRuleset(query, first.id, Date.parse('2026-10-19T23:59:59Z'));
  const tomorrow = await ttsRuleset(query, first.id, Date.parse('2026-10-20T00:00:00Z'));
  expect(evening).toEqual(result);
  expect(tomorrow?.factions[0]?.token).toBe(path + '?v=tts-2026-10-20');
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
