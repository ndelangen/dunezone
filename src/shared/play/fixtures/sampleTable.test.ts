import { expect, test } from 'vite-plus/test';

import { placementAnchorForPose } from '../tableFurnitureLayout';
import { isCollisionFreePosition } from '../tablePhysics';
import { sampleTableSnapshot } from './sampleTable';

test('the sample table deck starts in a supported card well', () => {
  const snapshot = sampleTableSnapshot('https://dune.zone');
  const deck = snapshot.table.pieces.find((piece) => piece.id === 'treachery-deck')!;

  expect(placementAnchorForPose(deck, deck.position)).not.toBeNull();
  expect(
    isCollisionFreePosition(
      deck,
      deck.position,
      snapshot.table.pieces.filter((piece) => piece !== deck)
    )
  ).toBe(true);
});
