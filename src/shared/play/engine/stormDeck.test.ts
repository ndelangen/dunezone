import { expect, test } from 'vite-plus/test';

import type { SlotCapture } from '../capture';
import { piece } from '../setupSupply';
import { cardBaySlotPositions } from '../tableFurnitureLayout';
import { STORM_DECK_POSITION, stormDeck } from './setup';

const BACK = 'https://table.test/published/decks/storm/cardback.jpg';

function deck(slug: string, cards: number): SlotCapture {
  return {
    asset: { id: slug, type: 'deck', slug, name: slug },
    contents: {
      assetId: slug,
      type: 'deck',
      members: [],
      definitions: [],
      name: slug,
      pieces: [
        {
          ...piece(slug, `${slug} label`, 'shared', '#d5ba8c', 'card', `deck:${slug}`),
          items: Array.from({ length: cards }, (_, index) => ({
            id: `${slug}-${index}`,
            faceUp: true,
            artwork: {
              front: `https://table.test/${slug}/${index}.jpg`,
              back: BACK,
              name: `${index + 1} Sectors`,
              type: 'card-storm',
            },
          })),
        },
      ],
    },
  };
}

const planar = (position: readonly number[]) => [position[0], position[2]];

test('the storm deck lies face down as one shared deck in its own card bay well (#3048)', () => {
  const [laid, ...rest] = stormDeck(deck('storm', 6));
  expect(rest).toEqual([]);
  expect(laid).toMatchObject({ label: 'storm label', owner: 'shared', stackKey: 'deck:storm' });
  expect(laid!.items.map((item) => item.artwork?.name ?? '').sort((a, b) => a.localeCompare(b))).toEqual([
    '1 Sectors',
    '2 Sectors',
    '3 Sectors',
    '4 Sectors',
    '5 Sectors',
    '6 Sectors',
  ]);
  expect(laid!.items.every((item) => !item.faceUp)).toBe(true);
  expect(planar(laid!.position)).toEqual(planar(STORM_DECK_POSITION));
});

test('the storm deck well is a card bay well apart from the treachery deck, the spice deck and the spice discard', () => {
  expect(cardBaySlotPositions('right')).toContainEqual(STORM_DECK_POSITION);
  for (const well of [cardBaySlotPositions('left')[0]!, ...cardBaySlotPositions('right').slice(0, 2)]) {
    expect(planar(well)).not.toEqual(planar(STORM_DECK_POSITION));
  }
});

test('a game retained without a storm deck lays none out', () => {
  expect(stormDeck(null)).toEqual([]);
});
