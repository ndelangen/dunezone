import { isFactionToken } from './factionToken';
import type { TableItem, TablePiece } from './model';

/**
 * Discovery tokens are their own concept in Play, not whatever disc tokens happen to share a back.
 * A token is one because it came from a Discovery token bundle, the ruleset's at setup or one loaded onto the game box's Discovery shelf: each of its items is marked, and the mark travels with the item wherever it goes.
 * The mark is all that makes one: its asset type and size say nothing about it.
 */
export function isDiscoveryItem(item: Pick<TableItem, 'artwork'> | undefined): boolean {
  return item?.artwork !== undefined && 'discovery' in item.artwork && item.artwork.discovery === true;
}

/** Whether a piece is a Discovery token, as its top item says. */
export function isDiscoveryToken(piece: Partial<Pick<TablePiece, 'kind' | 'items'>> | null | undefined): boolean {
  return piece?.kind === 'force' && isDiscoveryItem(piece.items?.at(-1));
}

/**
 * Whether a bundle's piece becomes Discovery tokens: only plain disc tokens do.
 * A tech token, a leader or a faction token slipped into the bundle keeps its own rules, and goes in the game box as any bundle's token does.
 */
export function becomesDiscoveryToken(piece: Pick<TablePiece, 'kind' | 'stackKey' | 'items'>): boolean {
  return (
    !isFactionToken(piece) && piece.items.length > 0 && piece.items.every((item) => item.artwork?.type === 'token-disc')
  );
}

/** Marks a token as a Discovery token, as setup does to the ruleset's Discovery token bundle. */
export function asDiscoveryItem<Item extends TableItem>(item: Item): Item {
  return item.artwork ? { ...item, artwork: { ...item.artwork, discovery: true } } : item;
}
