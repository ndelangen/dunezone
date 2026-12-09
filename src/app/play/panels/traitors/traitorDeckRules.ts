import { rosterFactionIds } from '@shared/play/protocol';
import { TRAITORS_PER_PLAYER } from '@shared/play/setup';

import type { TableProjection, TableSession } from '../../../db/tabletop/TableSession';
import type { TraitorDeckAction } from './TraitorDeckActions';

const ONLY_SEATED = 'Only a seated player can handle the traitor cards.';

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

/** The force collect and normal deal for a live table, or null where neither applies: before setup, and once the game has finished. */
export function traitorDeckActions(
  client: TableSession,
  table: TableProjection
): Readonly<{ collect: TraitorDeckAction; deal: TraitorDeckAction }> | null {
  const { setup, stage } = table.snapshot;
  if (!setup || (stage !== 'setup' && stage !== 'play')) {
    return null;
  }
  const blocked = table.canHandleTable ? undefined : ONLY_SEATED;
  return {
    collect: { disabledReason: blocked, run: () => client.command({ kind: 'traitors-collect' }) },
    deal: { disabledReason: blocked ?? dealBlocker(table), run: () => client.command({ kind: 'traitors-deal' }) },
  };
}
