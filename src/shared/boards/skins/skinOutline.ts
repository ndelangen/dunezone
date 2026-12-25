import { z } from 'zod';

import { canonicalJson } from '../../canonicalJson';
import { sha256Hex } from '../../sha256';
import { HistoricalBoardDefinition } from '../schema';
import type { Board } from '../schema';
import { SKIN_DRAWING_REVISION, TERRAIN_TYPES } from './skinBasics';

/**
 * What a skin is drawn from: the linework and each territory's terrain, and nothing else.
 * Names, artwork and decals are left out, so editing them keeps the board's skin images.
 */
export const skinOutlineSchema = z.strictObject({
  nodes: HistoricalBoardDefinition.shape.nodes,
  edges: HistoricalBoardDefinition.shape.edges,
  types: z.record(z.string(), z.enum(TERRAIN_TYPES)),
});
export type SkinOutline = z.infer<typeof skinOutlineSchema>;

export function skinOutline(board: Board): SkinOutline {
  return {
    nodes: board.nodes,
    edges: board.edges,
    types: Object.fromEntries(Object.entries(board.properties).map(([key, property]) => [key, property.type])),
  };
}

/**
 * Names one board's skin images: equal outlines share them, and any change to the linework, a terrain or the drawing gives new ones.
 * The images are published under it rather than under the board, so a game that kept an older copy of the board still finds its own.
 */
export function skinFingerprint(outline: SkinOutline): string {
  return sha256Hex(canonicalJson({ revision: SKIN_DRAWING_REVISION, outline }));
}
