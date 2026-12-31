import type { StoredPiece } from './model';
import { phaseAt, STANDARD_PHASES } from './phases';
import type { PhaseEntry } from './phases';

/** The asset type of a Treachery card: the cards a hand's public count is about. */
const TREACHERY_CARD = 'card-treachery';

/**
 * How many Treachery cards each faction holds, by faction id, with every listed faction present (zero when its hand holds none).
 * The rules make the size of a hand public, so every viewer sees these counts;
 * leaders, traitors, the alliance card and a faction's Extras in the same hand are not counted.
 */
export function treacheryHandCounts(
  inventories: Readonly<Partial<Record<string, readonly StoredPiece[]>>>,
  factionIds: readonly string[]
): Record<string, number> {
  return Object.fromEntries(
    factionIds.map((factionId) => [
      factionId,
      (inventories[factionId] ?? []).reduce(
        (total, piece) =>
          total +
          (piece.kind === 'card' ? piece.items.filter((item) => item.artwork?.type === TREACHERY_CARD).length : 0),
        0
      ),
    ])
  );
}

/**
 * Whether the table shows the hand counts: they are the display bidding is watched on, so only the Bidding phase shows them (#2671).
 * `phases` is the table's turn, the standard nine phases when it has none of its own.
 */
export function handCountsShowing(phase: number, phases: readonly PhaseEntry[] = STANDARD_PHASES): boolean {
  return phaseAt(phase, phases).id === 'bidding';
}
