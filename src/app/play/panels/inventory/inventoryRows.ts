import { ASSET_TYPES, isRetiredAssetType } from '@shared/assets/types';
import { isSpawnType, SPAWN_TYPES } from '@shared/play/captureTypes';
import type { SpawnType } from '@shared/play/captureTypes';
import { isDiscoveryToken } from '@shared/play/discoveryToken';
import { topItemFaceUp } from '@shared/play/model';
import type { TablePiece } from '@shared/play/model';

/**
 * One shelf of the game box: every piece of one catalogue type, which stays on its shelf however many there are.
 * The Bundles shelf only adds: a bundle's tokens land on their own types' shelves, so it never holds a piece.
 */
export type InventoryRow = Readonly<{
  key: string;
  label: string;
  pieces: TablePiece[];
  /** How many items the shelf holds, counting every item of every stack. */
  count: number;
  /** The catalogue type that adds to this shelf; null for the pieces of no spawnable type. */
  spawnType: SpawnType | null;
  /** Whether pieces sit on the shelf, false for one that only adds to others. */
  holdsPieces: boolean;
}>;

/** The key of the Discovery token shelf: the ruleset's Discovery tokens, and any bundle loaded onto it, whose disc tokens land there as Discovery tokens. */
export const DISCOVERY_SHELF = 'discovery';

/* A card came in a deck; a token is of its own type. A bundle's tokens land on their own types' shelves. */
function spawnTypeOf(piece: TablePiece): SpawnType | null {
  if (piece.kind === 'card') {
    return 'deck';
  }
  const type = piece.items[0]?.artwork?.type;
  return type && isSpawnType(type) ? type : null;
}

/* A shelf as the panel lists it. */
function shelf(
  key: string,
  label: string,
  pieces: TablePiece[],
  spawnType: SpawnType | null,
  holdsPieces = spawnType !== 'bundle'
): InventoryRow {
  return {
    key,
    label,
    pieces,
    count: pieces.reduce((count, piece) => count + piece.items.length, 0),
    spawnType,
    holdsPieces,
  };
}

/**
 * The game box as shelves: one for every type the catalogue can add, in the catalogue's order, each kept when it is empty so its own + can add the first;
 * then any pieces of no spawnable type.
 * The shelves holding pieces come first and the empty ones after them, so the pieces there read first.
 */
export function inventoryRows(pieces: readonly TablePiece[]): InventoryRow[] {
  const byType = new Map<SpawnType | null, TablePiece[]>();
  /* The Discovery tokens keep a shelf of their own, whatever type they were published as; its + loads a bundle whose disc tokens land there. */
  const discoveries = pieces.filter((piece) => isDiscoveryToken(piece));
  for (const piece of pieces.filter((candidate) => !isDiscoveryToken(candidate))) {
    const type = spawnTypeOf(piece);
    byType.set(type, [...(byType.get(type) ?? []), piece]);
  }
  const other = byType.get(null) ?? [];
  const shelves = [
    shelf(DISCOVERY_SHELF, 'Discovery tokens', discoveries, 'bundle', true),
    /* A retired type keeps a shelf only for pieces of it already on the table (#3013). */
    ...SPAWN_TYPES.filter((type) => !isRetiredAssetType(type) || byType.has(type)).map((type) =>
      shelf(type, ASSET_TYPES[type].label, byType.get(type) ?? [], type)
    ),
    ...(other.length ? [shelf('other', 'Other pieces', other, null)] : []),
  ];
  return [...shelves.filter((row) => row.pieces.length), ...shelves.filter((row) => !row.pieces.length)];
}

/**
 * The artwork a piece shows in the game box: a card its back, as the box keeps cards face down;
 * and a token its face, unless it went back face down, such as a secret discovery draw, when it shows its back too.
 */
export function inventoryFace(piece: TablePiece): string | null {
  const artwork = piece.items.at(-1)?.artwork;
  return (piece.kind === 'card' || !topItemFaceUp(piece) ? artwork?.back : artwork?.front) ?? null;
}
