import { expect, test } from 'vite-plus/test';

import type { SlotCapture } from '../capture';
import { isDiscoveryToken } from '../discoveryToken';
import type { TablePiece } from '../model';
import { publicPieceLabel } from '../peeking';
import { tablePieceSchema } from '../schema';
import { piece } from '../setupSupply';
import { discoveryPiles } from '../tokenDraw';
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
