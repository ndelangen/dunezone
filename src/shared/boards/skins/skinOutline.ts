import { z } from 'zod';

import { canonicalJson } from '../../canonicalJson';
import { sha256Hex } from '../../sha256';
import { HistoricalBoardDefinition } from '../schema';
import type { Board } from '../schema';
import { TERRAIN_TYPES } from './boardFields';

/**
 * The version of the skin drawing: bump it whenever the drawn pixels change for the same board.
 * It is part of every fingerprint, so a bump gives every board new image addresses and the old images are never mistaken for new ones.
 */
export const SKIN_DRAWING_REVISION = 1;

/** Pixels along each side of a skin image, which is the size the table has always baked. */
export const SKIN_IMAGE_SIZE = 2048;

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

/** The outline as the board the bake reads, with blank territory details it never looks at. */
export function outlineBoard(outline: SkinOutline): Board {
  return {
    nodes: outline.nodes,
    edges: outline.edges,
    properties: Object.fromEntries(
      Object.entries(outline.types).map(([key, type]) => [
        key,
        { name: key, id: key, type, insetLine: 'none', decals: [] },
      ])
    ),
  };
}

/**
 * Names one board's skin images: equal outlines share them, and any change to the linework, a terrain or the drawing gives new ones.
 * The images are published under it rather than under the board, so a game that kept an older copy of the board still finds its own.
 */
export function skinFingerprint(outline: SkinOutline): string {
  return sha256Hex(canonicalJson({ revision: SKIN_DRAWING_REVISION, outline }));
}
