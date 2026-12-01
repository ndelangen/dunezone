import type { TableItem, TablePiece } from './model';
import type { TokenDraw } from './protocol';
import { drawableTechTokens } from './techToken';

/** The asset type the Discovery tokens are published as: a plain disc token. */
const DISC_TOKEN = 'token-disc';

/** A random draw of tech tokens, as the older `tech-token-draw` command means it. */
export const TECH_TOKEN_DRAW: TokenDraw = { type: 'token-tech' };

/* The pieces a draw can take from: those still in the game box that nobody is carrying. */
function inBox<Piece extends TablePiece>(pieces: readonly Piece[]): Piece[] {
  return pieces.filter((piece) => piece.inventory === 'shared' && !piece.locked);
}

const isDisc = (item: TableItem) => item.artwork?.type === DISC_TOKEN;

/**
 * Every token a random draw can take, one entry for each token however they are stacked, so each is as likely as any other.
 * A tech token draw takes from every tech token in the game box;
 * a disc token draw from the disc tokens there that wear the back it names.
 */
export function drawableTokens<Piece extends TablePiece>(
  pieces: readonly Piece[],
  from: TokenDraw
): { piece: Piece; item: TableItem }[] {
  if (from.type === 'token-tech') {
    return drawableTechTokens(pieces).flatMap((piece) => piece.items.map((item) => ({ piece, item })));
  }
  return inBox(pieces)
    .filter((piece) => piece.kind === 'force')
    .flatMap((piece) =>
      piece.items.filter((item) => isDisc(item) && item.artwork?.back === from.back).map((item) => ({ piece, item }))
    );
}

/** The disc tokens in the game box that share one back, which a random draw picks from. */
export type DiscDrawGroup = Readonly<{ back: string; count: number }>;

/**
 * The backs a random disc token draw is offered for: each back that two or more different disc tokens in the game box share, in the order the box lists them.
 * Different faces behind one back cannot be told apart face down, which is what makes drawing one at random mean something: the Discovery tokens are such a set.
 * Tokens turned face down in the box count as such a set too, since nobody can see their faces any more.
 * Otherwise copies of one token, or a token alone on its back, are no draw;
 * they are dragged out as they are.
 */
export function discDrawGroups(pieces: readonly TablePiece[]): DiscDrawGroup[] {
  const groups = new Map<string, { count: number; fronts: Set<string | undefined>; hidden: boolean }>();
  for (const piece of inBox(pieces)) {
    for (const item of piece.kind === 'force' ? piece.items.filter(isDisc) : []) {
      const { back, front } = item.artwork!;
      const group = groups.get(back) ?? { count: 0, fronts: new Set(), hidden: false };
      group.count += 1;
      group.fronts.add(front);
      group.hidden ||= !item.faceUp;
      groups.set(back, group);
    }
  }
  return [...groups]
    .filter(([, group]) => group.fronts.size > 1 || group.hidden)
    .map(([back, { count }]) => ({ back, count }));
}

/** The token shelves whose tokens can be hidden. */
export type HideableShelf = 'token-tech' | 'token-disc';

/**
 * The game box pieces a shelf's Hide turns face down: every tech token there, or the disc tokens a random draw is offered for, such as the Discovery tokens.
 * Copies of one token, such as faction tokens, stay as they are, since a draw never takes them.
 */
export function hideableBoxTokens<Piece extends TablePiece>(pieces: readonly Piece[], type: HideableShelf): Piece[] {
  if (type === 'token-tech') {
    return drawableTechTokens(pieces);
  }
  const backs = new Set(discDrawGroups(pieces).map((group) => group.back));
  return inBox(pieces).filter(
    (piece) => piece.kind === 'force' && piece.items.some((item) => isDisc(item) && backs.has(item.artwork!.back))
  );
}
