import { z } from 'zod';

/*
 * A game keeps its board's decal artwork, not just the paths to it: a retained game draws the map it was created with,
 * whatever today's media catalogue holds, and the table never waits on a runtime fetch for it (Norbert, 2026-12-09).
 */

/** The artwork paths a board may reference: bundled vector files under /vector/, never anything that climbs out of it. */
export function isBoardArtworkPath(path: string): boolean {
  return /^\/vector\/[A-Za-z0-9_./-]+\.svg$/.test(path) && !path.split('/').includes('..');
}

/** Each artwork path the board's decals reference, once. */
export function boardArtworkPaths(board: {
  properties: Record<string, { decals: readonly { artwork: string }[] }>;
}): string[] {
  return [...new Set(Object.values(board.properties).flatMap((p) => p.decals.map((d) => d.artwork)))];
}

/*
 * The largest vector source a board keeps, the most sources, and the most characters in all: the game keeps its capture in one
 * Durable Object row, which must stay well under SQLite's value limit. Artwork past the budget is left to the page's fetch.
 */
export const BOARD_ARTWORK_MAX_LENGTH = 262_144;
export const BOARD_ARTWORK_MAX_COUNT = 256;
export const BOARD_ARTWORK_MAX_TOTAL = 1_048_576;

export const embeddedArtworkSchema = z
  .array(z.object({ path: z.string().max(512), svg: z.string().max(BOARD_ARTWORK_MAX_LENGTH) }))
  .max(BOARD_ARTWORK_MAX_COUNT)
  .refine((entries) => entries.reduce((sum, entry) => sum + entry.svg.length, 0) <= BOARD_ARTWORK_MAX_TOTAL, {
    message: 'The board keeps too much artwork',
  });
export type EmbeddedArtwork = z.infer<typeof embeddedArtworkSchema>;

/** Whether a source reads as an SVG document; the page still parses it before drawing. */
function looksLikeSvg(source: string): boolean {
  const head = source.trimStart().slice(0, 512);
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

/**
 * The board's artwork as the game keeps it, read once at creation.
 * A path that cannot be read is left out rather than refusing the game: the page then fetches it as it did before.
 */
export async function embedBoardArtwork(
  board: Parameters<typeof boardArtworkPaths>[0],
  read: (path: string) => Promise<string | null>
): Promise<EmbeddedArtwork> {
  const paths = boardArtworkPaths(board).filter(isBoardArtworkPath).slice(0, BOARD_ARTWORK_MAX_COUNT);
  const entries = await Promise.all(
    paths.map(async (path) => {
      const svg = await read(path).catch(() => null);
      return svg && svg.length <= BOARD_ARTWORK_MAX_LENGTH && looksLikeSvg(svg) ? { path, svg } : null;
    })
  );
  let total = 0;
  const kept: EmbeddedArtwork = [];
  for (const entry of entries) {
    if (entry && total + entry.svg.length <= BOARD_ARTWORK_MAX_TOTAL) {
      total += entry.svg.length;
      kept.push(entry);
    }
  }
  return kept;
}
