import { expect, test } from 'vite-plus/test';

import type { SlotCapture } from '../capture';
import { initialSnapshot } from '../commands';
import { becomesDiscoveryToken, isDiscoveryToken } from '../discoveryToken';
import { boxAdditionText } from '../inventory';
import type { TablePiece } from '../model';
import { publicPieceLabel } from '../peeking';
import { tablePieceSchema } from '../schema';
import { piece } from '../setupSupply';
import { discoveryPiles } from '../tokenDraw';
import { hostedFixturePlan } from './fixture';
import { Room } from './room';
import { discoveryTokens } from './setup';
import { RoomProjection } from './state';

const HIEREG = 'https://table.test/hiereg.jpg';
const SMUGGLER = 'https://table.test/smuggler.jpg';

/* The ruleset's Discovery token bundle as the catalogue captures it: one piece per member, a stack of its copies. */
function bundle(members: { slug: string; back: string; copies: number; type?: string }[]): SlotCapture {
  return {
    asset: { id: 'discovery', type: 'bundle', slug: 'discovery', name: 'Discovery tokens' },
    contents: {
      assetId: 'discovery',
      type: 'bundle',
      members: [],
      definitions: [],
      name: 'Discovery tokens',
      pieces: members.map(({ slug, back, copies, type = 'token-disc' }) => ({
        ...piece(slug, slug, 'shared', '#d5ba8c', 'force', `token:${slug}`),
        items: Array.from({ length: copies }, (_, index) => ({
          id: `${slug}-${index}`,
          faceUp: true,
          artwork: { front: `https://table.test/${slug}.jpg`, back, name: slug, type, size: 2 },
        })),
      })),
    },
  };
}

test('the Discovery token bundle starts in the game box as Discovery tokens, each alone and face down', () => {
  const tokens = discoveryTokens(
    bundle([
      { slug: 'cistern', back: HIEREG, copies: 2 },
      { slug: 'ornithopter', back: SMUGGLER, copies: 1 },
    ]),
    () => 0
  );
  expect(tokens).toHaveLength(3);
  for (const token of tokens) {
    expect(token.inventory).toBe('shared');
    expect(token.items).toHaveLength(1);
    expect(token.items[0]!.faceUp).toBe(false);
    expect(isDiscoveryToken(token)).toBe(true);
    /* Nothing but the back names a token: neither its ids nor its stack key say which one it is. */
    expect(JSON.stringify([token.id, token.items[0]!.id, token.stackKey])).not.toMatch(/cistern|ornithopter/);
  }
  expect(new Set(tokens.map((token) => token.id)).size).toBe(3);
});

test('they are shuffled: the pick decides which token lies first', () => {
  const slot = bundle([
    { slug: 'cistern', back: HIEREG, copies: 1 },
    { slug: 'shrine', back: HIEREG, copies: 1 },
  ]);
  const first = (pick: (count: number) => number) => discoveryTokens(slot, pick)[0]!.items[0]!.artwork!.name;
  expect(first(() => 0)).toBe('cistern');
  expect(first((count) => count - 1)).toBe('shrine');
});

test('a ruleset without a Discovery token bundle has none', () => {
  expect(discoveryTokens(null)).toEqual([]);
});

test('a tech token slipped into the bundle is no Discovery token: it goes in the game box face up as any bundle token does', () => {
  const tokens = discoveryTokens(
    bundle([
      { slug: 'cistern', back: HIEREG, copies: 1 },
      { slug: 'customs', back: HIEREG, copies: 1, type: 'token-tech' },
    ]),
    () => 0
  );
  expect(tokens.filter((token) => isDiscoveryToken(token)).map((token) => token.items[0]!.artwork!.name)).toEqual([
    'cistern',
  ]);
  const tech = tokens.find((token) => !isDiscoveryToken(token))!;
  expect(tech.items[0]).toMatchObject({ faceUp: true, artwork: { type: 'token-tech' } });
  expect(tech.inventory).toBe('shared');
});

test('every player sees them as Discovery tokens in their piles, without their faces, and the view is valid game state', () => {
  const projection = new RoomProjection('secret');
  const seen: TablePiece[] = discoveryTokens(
    bundle([
      { slug: 'cistern', back: HIEREG, copies: 2 },
      { slug: 'ornithopter', back: SMUGGLER, copies: 1 },
    ]),
    () => 0
  ).map((token) => tablePieceSchema.parse(projection.piece(token as TablePiece)));
  for (const token of seen) {
    expect(isDiscoveryToken(token)).toBe(true);
    expect(publicPieceLabel(token)).toBe('Discovery token');
    expect(token.items[0]!.artwork).not.toHaveProperty('front');
    expect(token.items[0]!.artwork).not.toHaveProperty('name');
  }
  expect(discoveryPiles(seen)).toEqual([
    { back: HIEREG, count: 2 },
    { back: SMUGGLER, count: 1 },
  ]);
});

/* The fixture table, for a seated player to load into its game box. */
function fixtureRoom() {
  const room = new Room(
    { ...initialSnapshot(), roster: hostedFixturePlan.roster },
    () => ['harkonnen', 'atreides'],
    () => 'atreides'
  );
  const bob = {
    connectionId: 'bob-connection',
    userId: 'bob-user',
    viewerSeat: 'atreides',
    displayName: 'bob',
    color: '#d0c8b9',
  } as const;
  return { room, bob };
}

test('a bundle loaded onto the Discovery shelf mid-game lands as Discovery tokens, face down and shuffled per back', () => {
  const { room, bob } = fixtureRoom();
  const { contents } = bundle([
    { slug: 'cistern', back: HIEREG, copies: 2 },
    { slug: 'ornithopter', back: SMUGGLER, copies: 1 },
  ]);
  room.accept(
    room.publicCommand(bob, { kind: 'spawn-request', type: 'bundle', slug: 'discovery', discovery: true }, contents!)
  );
  const added = room.snapshot.table.pieces.filter((token) => isDiscoveryToken(token));
  expect(added).toHaveLength(3);
  expect(added.every((token) => token.inventory === 'shared' && !token.items[0]!.faceUp)).toBe(true);
  expect(
    JSON.stringify(added.map((token) => [token.id, token.stackKey, ...token.items.map((item) => item.id)]))
  ).not.toMatch(/cistern|ornithopter|spawn/);
  expect(room.snapshot.controls?.additions?.at(-1)).toMatchObject({ name: 'Discovery tokens', discoveries: 3 });
  expect(discoveryPiles(added)).toEqual(
    expect.arrayContaining([
      { back: HIEREG, count: 2 },
      { back: SMUGGLER, count: 1 },
    ])
  );
});

test('the same bundle loaded onto the Bundles shelf stays plain disc tokens, face up', () => {
  const { room, bob } = fixtureRoom();
  const { contents } = bundle([{ slug: 'cistern', back: HIEREG, copies: 2 }]);
  room.accept(room.publicCommand(bob, { kind: 'spawn-request', type: 'bundle', slug: 'discovery' }, contents!));
  const loaded = room.snapshot.table.pieces.filter((token) => token.items[0]?.artwork?.name === 'cistern');
  expect(loaded).toHaveLength(1);
  expect(loaded.some((token) => isDiscoveryToken(token))).toBe(false);
  expect(loaded[0]!.items.every((item) => item.faceUp)).toBe(true);
});

test('loading a bundle with no disc tokens onto the Discovery shelf is refused', () => {
  const { room, bob } = fixtureRoom();
  const { contents } = bundle([{ slug: 'customs', back: HIEREG, copies: 1, type: 'token-tech' }]);
  expect(() =>
    room.publicCommand(bob, { kind: 'spawn-request', type: 'bundle', slug: 'tech', discovery: true }, contents!)
  ).toThrow('Choose a bundle with disc tokens');
});

test('only a bundle loads as Discovery tokens: a single disc token asked for as one is refused', () => {
  const { room, bob } = fixtureRoom();
  const { contents } = bundle([{ slug: 'cistern', back: HIEREG, copies: 1 }]);
  expect(() =>
    room.publicCommand(
      bob,
      { kind: 'spawn-request', type: 'token-disc', slug: 'cistern', discovery: true },
      { ...contents!, type: 'token-disc' }
    )
  ).toThrow('Choose a bundle with disc tokens');
});

test('a load names how many of its tokens became Discovery tokens', () => {
  expect(boxAdditionText({ name: 'Discovery tokens', discoveries: 12 })).toBe(
    '12 Discovery tokens from Discovery tokens'
  );
  expect(boxAdditionText({ name: 'Cistern pack', discoveries: 1 })).toBe('1 Discovery token from Cistern pack');
  expect(boxAdditionText({ name: 'Treachery' })).toBe('Treachery');
});

test('a bundle piece with no tokens in it never counts as a Discovery token', () => {
  expect(
    becomesDiscoveryToken({ ...piece('empty', 'empty', 'shared', '#d5ba8c', 'force', 'token:empty'), items: [] })
  ).toBe(false);
});
