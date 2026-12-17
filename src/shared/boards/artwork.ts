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
 * The largest vector source a board keeps, the most sources, and the most bytes in all, counted as the capture stores them.
 * The game keeps its whole capture, boards and decks, as JSON in one Durable Object row, which must stay well under SQLite's 2 MB value limit.
 * Artwork past the budget is left to the page's fetch.
 */
export const BOARD_ARTWORK_MAX_LENGTH = 262_144;
const BOARD_ARTWORK_MAX_COUNT = 256;
export const BOARD_ARTWORK_MAX_TOTAL = 524_288;

/** The bytes one source takes in the stored capture: JSON-escaped and UTF-8 encoded. */
export function storedArtworkBytes(svg: string): number {
  return new TextEncoder().encode(JSON.stringify(svg)).length;
}

export const embeddedArtworkSchema = z
  .array(z.object({ path: z.string().max(512), svg: z.string().max(BOARD_ARTWORK_MAX_LENGTH) }))
  .max(BOARD_ARTWORK_MAX_COUNT)
  .refine(
    (entries) => entries.reduce((sum, entry) => sum + storedArtworkBytes(entry.svg), 0) <= BOARD_ARTWORK_MAX_TOTAL,
    {
      message: 'The board keeps too much artwork',
    }
  );
export type EmbeddedArtwork = z.infer<typeof embeddedArtworkSchema>;

/** Whether a source reads as an SVG document; the page still parses it before drawing. */
function looksLikeSvg(source: string): boolean {
  const head = source.trimStart().slice(0, 512);
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

/** One path's source, if it reads and is usable SVG within the per-file limit. */
async function readUsableArtwork(
  path: string,
  read: (path: string) => Promise<string | null>
): Promise<EmbeddedArtwork[number] | null> {
  const svg = await read(path).catch(() => null);
  return isUsableArtwork(svg) ? { path, svg } : null;
}

/** Text that is present, small enough to embed and shaped like an SVG. */
function isUsableArtwork(svg: string | null): svg is string {
  if (!svg) {
    return false;
  }
  return svg.length <= BOARD_ARTWORK_MAX_LENGTH && looksLikeSvg(svg);
}

/** The entries that fit the total budget, in order; one that does not fit is skipped and later smaller ones may still fit. */
function withinBudget(entries: readonly EmbeddedArtwork[number][]): EmbeddedArtwork {
  let total = 0;
  const kept: EmbeddedArtwork = [];
  for (const entry of entries) {
    const bytes = storedArtworkBytes(entry.svg);
    if (total + bytes <= BOARD_ARTWORK_MAX_TOTAL) {
      total += bytes;
      kept.push(entry);
    }
  }
  return kept;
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
  const entries = await Promise.all(paths.map(async (path) => await readUsableArtwork(path, read)));
  return withinBudget(entries.filter((entry) => entry !== null));
}
