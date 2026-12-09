import type { TablePiece } from './model';
import { TRAITORS_PER_PLAYER } from './setup';

/** A traitor card or traitor deck lying on the table, outside the game box and every hand. */
export function isTabletopTraitor(piece: Pick<TablePiece, 'kind' | 'stackKey' | 'inventory'>) {
  return piece.kind === 'card' && piece.stackKey === 'cards:traitor' && !piece.inventory;
}

/**
 * Why a normal traitor deal cannot run on this table, if it cannot: every traitor card on the table has to lie in one unlocked deck with four for each player.
 * The room refuses a deal with these words, and the table's controls grey the deal out with them.
 */
export function traitorDealBlocker(
  pieces: readonly Pick<TablePiece, 'kind' | 'stackKey' | 'inventory' | 'locked' | 'items'>[],
  players: number
): string | undefined {
  const decks = pieces.filter(isTabletopTraitor);
  if (decks.length !== 1) {
    return decks.length ? 'Collect the traitor cards into one deck first.' : 'There is no traitor deck on the table.';
  }
  if (decks[0]!.locked) {
    return 'Unlock the traitor deck first.';
  }
  if (!players) {
    return 'Nobody is seated to deal traitor cards to.';
  }
  const needed = players * TRAITORS_PER_PLAYER;
  const have = decks[0]!.items.length;
  return have < needed
    ? `Dealing ${TRAITORS_PER_PLAYER} to each of ${players} players needs ${needed} traitor cards; the deck has ${have}.`
    : undefined;
}
