import { expect, test } from 'vite-plus/test';

import type { SlotCapture } from '../capture';
import { isDiscoveryToken } from '../discoveryToken';
import { piece } from '../setupSupply';
import { discoveryTokens } from './setup';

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
    /* Nothing but the back names a token: neither its id nor its stack key says which one it is. */
    expect(token.stackKey).toBe(`token:back:${token.items[0]!.artwork!.back}`);
    expect(token.id).not.toMatch(/cistern|ornithopter/);
    expect(token.items[0]!.id).not.toMatch(/cistern|ornithopter/);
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
