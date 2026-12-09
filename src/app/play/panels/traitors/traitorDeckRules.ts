import { rosterFactionIds } from '@shared/play/protocol';
import { TRAITORS_PER_PLAYER } from '@shared/play/setup';

import type { TableProjection } from '../../../db/tabletop/TableSession';

/** Why a normal deal cannot run on this table yet, if it cannot: the traitor cards must lie in one deck with four for each player. */
export function dealBlocker(table: TableProjection): string | undefined {
  const decks = table.snapshot.table.pieces.filter(
    (piece) => piece.kind === 'card' && piece.stackKey === 'cards:traitor' && !piece.inventory
  );
  if (decks.length !== 1) {
    return decks.length ? 'Collect the traitor cards into one deck first.' : 'There is no traitor deck on the table.';
  }
  const players = rosterFactionIds(table.snapshot.roster).length;
  const needed = players * TRAITORS_PER_PLAYER;
  const have = decks[0]!.items.length;
  return have < needed
    ? `Dealing ${TRAITORS_PER_PLAYER} to each of ${players} players needs ${needed} traitor cards; the deck has ${have}.`
    : undefined;
}
