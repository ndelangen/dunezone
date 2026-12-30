import { expect, test, vi } from 'vite-plus/test';

import discoverySpiceCards from '../../src/shared/assets/fixtures/discoverySpiceCards.json';
import { SPICE_TOKEN_ID } from '../../src/shared/play/spiceToken';
import { ttsAsset } from './tts-data';

const first = { id: 'a', name: 'First', slug: 'first' };
const second = { id: 'b', name: 'Second', slug: 'second' };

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
  expect(result?.members.map(({ asset }) => asset.data)).toEqual([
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
  expect(result?.members.map(({ asset }) => asset.data)).toEqual([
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
  expect(result?.members.map(({ asset }) => asset.data && 'spiceBlow' in asset.data && asset.data.spiceBlow)).toEqual([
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
  const placements = [ids[64]!, ...ids];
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
      ({ asset }) => asset.data && 'spiceBlow' in asset.data && asset.data.spiceBlow.tokens?.[0]?.front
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

test('Discovery piles expose the same key for authored and referenced backs', async () => {
  const emblem = discoverySpiceCards[0]!.icon;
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
  expect(piles?.members.map(({ asset }) => asset.data)).toEqual([
    { backKey: emblem },
    { physicalSize: 2, backKey: emblem },
  ]);
});

test('Discovery sends the matching pile to its own destination', async () => {
  const card = discoverySpiceCards[0]!;
  const [spice, marker] = card.board.tokens;
  const deck = spiceDeck({
    ...card,
    board: { ...card.board, tokens: [{ ...spice, asset_id: SPICE_TOKEN_ID }, marker] },
  });
  const emblem = card.icon;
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

test('a loose leader ability uses the published leader skill back', async () => {
  const asset = { ...first, type: 'card-leaderability' };
  const href = '/published/cardback-presets/leader-skill/cardback.jpg?v=edition-3';
  const query = vi
    .fn()
    .mockResolvedValueOnce({ ...looseCard, asset })
    .mockResolvedValueOnce([{ key: 'leader-skill', href }]);

  const result = await ttsAsset(query, asset.type, asset.slug);
  expect(result).toMatchObject({ asset, front: 'print', back: href, backMode: 'preset' });
  expect(result).not.toHaveProperty('cardDeck');
  expect(query).toHaveBeenLastCalledWith('cardbackPresets:list', {});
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
