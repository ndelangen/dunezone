import type { TablePiece } from '@shared/play/model';
import { expect, test } from 'vite-plus/test';

import { inventoryFace, inventoryRows } from './inventoryRows';

const piece = (id: string, kind: TablePiece['kind'], type: string, count = 1, backName?: string): TablePiece => ({
  id,
  label: id,
  owner: 'shared',
  inventory: 'shared',
  color: '#000000',
  accent: '#000000',
  items: Array.from({ length: count }, (_, index) => ({
    id: `${id}-${index}`,
    faceUp: kind !== 'card',
    artwork: { back: 'https://dune.zone/back.jpg', backName, type },
  })),
  stackKey: `token:${id}`,
  position: [-25, 0, -25],
  orientation: 0,
  zoneId: null,
  locked: false,
  kind,
});

const shelves = (pieces: TablePiece[]) =>
  inventoryRows(pieces).map((row) => [row.label, row.pieces.map((entry) => entry.id), row.count, row.spawnType]);

test('keeps the Bundles shelf for adding only, since a bundle unpacks onto the shelves of its tokens', () => {
  const rows = inventoryRows([]);
  expect(rows.filter((row) => !row.holdsPieces).map((row) => row.label)).toEqual(['Bundles']);
});

test('keeps the Discovery tokens shelf even when empty, for its + to load a bundle onto it', () => {
  const discovery = inventoryRows([]).find((row) => row.label === 'Discovery tokens');
  expect(discovery).toMatchObject({ key: 'discovery', spawnType: 'bundle', holdsPieces: true, count: 0 });
});

test('keeps a shelf for every type the catalogue can add, in its order, even when empty', () => {
  expect(shelves([])).toEqual([
    ['Discovery tokens', [], 0, 'bundle'],
    ['Decks', [], 0, 'deck'],
    ['Bundles', [], 0, 'bundle'],
    ['Disc tokens', [], 0, 'token-disc'],
    ['Leader tokens', [], 0, 'token-leader'],
    ['Tech tokens', [], 0, 'token-tech'],
    ['Plate tokens', [], 0, 'token-plate'],
    ['Pointer tokens', [], 0, 'token-pointer'],
  ]);
});

test('keeps a retired type’s shelf only while pieces of it are on the table (#3013)', () => {
  expect(shelves([piece('peace', 'force', 'token-enhance')])[0]).toEqual([
    'Enhance tokens',
    ['peace'],
    1,
    'token-enhance',
  ]);
});

test('puts every card on the Decks shelf and every token on its own type, other pieces last', () => {
  const rows = shelves([
    piece('customs', 'force', 'token-tech'),
    piece('recovery', 'force', 'token-disc', 3),
    piece('treachery', 'card', 'card-treachery', 5, 'Treachery'),
    piece('heighliners', 'force', 'token-tech'),
    piece('mystery', 'force', 'unknown'),
  ]);
  expect(rows.filter(([, ids]) => (ids as string[]).length)).toEqual([
    ['Decks', ['treachery'], 5, 'deck'],
    ['Disc tokens', ['recovery'], 3, 'token-disc'],
    ['Tech tokens', ['customs', 'heighliners'], 2, 'token-tech'],
    ['Other pieces', ['mystery'], 1, null],
  ]);
});

test('puts the shelves holding pieces first, each group in the catalogue order', () => {
  const rows = shelves([piece('customs', 'force', 'token-tech'), piece('recovery', 'force', 'token-disc')]);
  expect(rows.map(([label]) => label)).toEqual([
    'Disc tokens',
    'Tech tokens',
    'Discovery tokens',
    'Decks',
    'Bundles',
    'Leader tokens',
    'Plate tokens',
    'Pointer tokens',
  ]);
});

test('the box shows a card its back, a token its face, and a token returned face down its back', () => {
  const faces = (kind: TablePiece['kind'], faceUp: boolean): TablePiece => ({
    ...piece('shown', kind, 'token-disc'),
    items: [
      {
        id: 'item',
        faceUp,
        artwork: { front: 'https://dune.zone/front.jpg', back: 'https://dune.zone/back.jpg', type: 'token-disc' },
      },
    ],
  });
  expect(inventoryFace(faces('card', false))).toBe('https://dune.zone/back.jpg');
  expect(inventoryFace(faces('force', true))).toBe('https://dune.zone/front.jpg');
  expect(inventoryFace(faces('force', false))).toBe('https://dune.zone/back.jpg');
});
