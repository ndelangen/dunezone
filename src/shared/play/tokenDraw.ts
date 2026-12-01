import { isDiscoveryItem } from './discoveryToken';
import type { TableItem, TablePiece } from './model';
import type { TokenDraw } from './protocol';
import { drawableTechTokens } from './techToken';

/** A random draw of tech tokens, as the older `tech-token-draw` command means it. */
export const TECH_TOKEN_DRAW: TokenDraw = { type: 'token-tech' };

/* The pieces a draw can take from: those still in the game box that nobody is carrying. */
function inBox<Piece extends TablePiece>(pieces: readonly Piece[]): Piece[] {
  return pieces.filter((piece) => piece.inventory === 'shared' && !piece.locked);
}

/* The Discovery tokens in the game box, one entry for each token however they are stacked. */
function boxedDiscoveries<Piece extends TablePiece>(pieces: readonly Piece[]): { piece: Piece; item: TableItem }[] {
  return inBox(pieces)
    .filter((piece) => piece.kind === 'force')
    .flatMap((piece) => piece.items.filter(isDiscoveryItem).map((item) => ({ piece, item })));
}

/**
 * Every token a random draw can take, one entry for each token however they are stacked, so each is as likely as any other.
 * A tech token draw takes from every tech token in the game box;
 * a Discovery token draw from the Discovery tokens there that wear the back it names.
 */
export function drawableTokens<Piece extends TablePiece>(
  pieces: readonly Piece[],
  from: TokenDraw
): { piece: Piece; item: TableItem }[] {
  if (from.type === 'token-tech') {
    return drawableTechTokens(pieces).flatMap((piece) => piece.items.map((item) => ({ piece, item })));
  }
  return boxedDiscoveries(pieces).filter(({ item }) => item.artwork?.back === from.back);
}

/** The Discovery tokens in the game box that share one back: one pile, which a random draw picks from. */
export type DiscoveryPile = Readonly<{ back: string; count: number }>;

/** The Discovery token piles in the game box, one for each back, in the order the box lists them. */
export function discoveryPiles(pieces: readonly TablePiece[]): DiscoveryPile[] {
  const piles = new Map<string, number>();
  for (const { item } of boxedDiscoveries(pieces)) {
    const back = item.artwork!.back;
    piles.set(back, (piles.get(back) ?? 0) + 1);
  }
  return [...piles].map(([back, count]) => ({ back, count }));
}

/** The token shelves whose tokens can be hidden. */
export type HideableShelf = 'token-tech' | 'discovery';

/** The game box pieces a shelf's Hide turns face down: every tech token there, or every Discovery token. */
export function hideableBoxTokens<Piece extends TablePiece>(pieces: readonly Piece[], type: HideableShelf): Piece[] {
  if (type === 'token-tech') {
    return drawableTechTokens(pieces);
  }
  return inBox(pieces).filter((piece) => piece.kind === 'force' && piece.items.some(isDiscoveryItem));
}
