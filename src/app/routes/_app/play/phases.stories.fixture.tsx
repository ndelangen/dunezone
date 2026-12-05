import { composeTurn, TABLE_PHASES } from '@shared/play/phases';
import type { GameSnapshot } from '@shared/play/protocol';
import type { SpiceBlow } from '@shared/play/spiceBlow';

import { dreamrulesCard, playingSnapshot as initialSnapshot, SIX } from './product.stories.fixture';

/* A seated faction declares a phase before Bidding (#1138): the turn gains one entry, and the header, help and tracker follow it. */
export function factionPhaseSnapshot(allPlayersMustBeReady: boolean): GameSnapshot {
  const snapshot = initialSnapshot();
  const factionId = snapshot.roster!.seats[1]!.faction!.id;
  const phases = composeTurn(
    [
      {
        factionId,
        declarations: [
          {
            id: 'negotiations',
            type: 'instruction',
            title: 'Guild negotiations',
            symbol: '/vector/icon/fate.svg',
            before: 'bidding',
            priority: 10,
            allPlayersMustBeReady,
            instructions: 'Agree any shipment deals before bidding opens.',
          },
        ],
      },
    ],
    [factionId]
  );
  return {
    ...snapshot,
    phases,
    phase: phases.findIndex((entry) => entry.kind === 'faction'),
    controls: { ...snapshot.controls!, seats: SIX.map((player) => player.seat), ready: [] },
  };
}

/*
 * Turn 1 in Spice Blow (#3047). The fixture's last Spice card, Broken Land, lies on the discard pile:
 * face up it names its territory and eight spice, as a live game captures them, and face down no spice card is open.
 */
export function spiceBlowSnapshot(faceUp: boolean): GameSnapshot {
  const snapshot = initialSnapshot();
  const spiceBlow = { amount: 8, territories: ['broken_land'] } satisfies SpiceBlow;
  return {
    ...snapshot,
    phase: TABLE_PHASES.findIndex((entry) => entry.id === 'spice-blow'),
    table: {
      ...snapshot.table,
      pieces: snapshot.table.pieces.map((piece) => ({
        ...piece,
        items: piece.items.map((item) =>
          item.artwork?.type === 'card-spice' ? { ...item, faceUp, artwork: { ...item.artwork, spiceBlow } } : item
        ),
      })),
    },
  };
}

/*
 * Spice Blow with both discard piles open, as a turn's two blows leave them: Broken Land with its eight spice on one,
 * and Shai-Hulud, which places no spice, on a pile of its own beside it.
 */
export function spiceBlowTwoCardsSnapshot(): GameSnapshot {
  const snapshot = spiceBlowSnapshot(true);
  const discard = snapshot.table.pieces.find((piece) => piece.id === 'spice-discard')!;
  const [x, y, z] = discard.position;
  const worm = {
    ...discard,
    id: 'spice-discard-b',
    items: [dreamrulesCard('spice', 'Shai-Hulud', 'spice-discard-b-0')],
    position: [x + 1.4, y, z] as [number, number, number],
  };
  return {
    ...snapshot,
    table: { ...snapshot.table, pieces: [...snapshot.table.pieces, worm] },
    versions: { ...snapshot.versions, [worm.id]: snapshot.revision },
  };
}
