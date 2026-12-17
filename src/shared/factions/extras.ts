import { z } from 'zod';

import { CAPTURE_TYPES } from '../play/captureTypes';

/**
 * Faction Extras (#1226, settled in #1021): catalogue references a faction supplies once at setup.
 *
 * Any asset a game can capture qualifies: a deck or token bundle brings its member counts;
 * a single card or token is one piece, so there is no amount field.
 * Missing and empty both mean none.
 * The same schema serves the faction editor, the Convex save and Play's capture.
 */
export const FACTION_EXTRA_TYPES = CAPTURE_TYPES;

const factionExtraSchema = z.strictObject({
  type: z.enum(FACTION_EXTRA_TYPES),
  slug: z.string().min(1).max(160),
});
export type FactionExtra = z.infer<typeof factionExtraSchema>;

export function factionExtraKey(extra: FactionExtra): string {
  return `${extra.type}/${extra.slug}`;
}

/** Each reference appears once: a second copy of the same asset belongs in a bundle's counts, not a repeated row. */
export const factionExtrasSchema = z.array(factionExtraSchema).superRefine((extras, ctx) => {
  const seen = new Set<string>();
  extras.forEach((extra, index) => {
    const key = factionExtraKey(extra);
    if (seen.has(key)) {
      ctx.addIssue({ code: 'custom', path: [index], message: 'This Extra is already listed.' });
    }
    seen.add(key);
  });
});

/**
 * The retired TTS link lists (`{name, items}`) that `extras` held before #1226.
 * Faction rows no longer hold them, but retained Play games and frozen publications can, so reads drop them rather than fail.
 */
function isLegacyFactionExtra(value: unknown): boolean {
  return typeof value === 'object' && value !== null && 'items' in value && !('slug' in value);
}

/**
 * A reference to an Asset type the catalogue no longer has, as the enhance token was until #3013.
 * Faction rows no longer hold one, but retained Play games and frozen publications can, and nothing can be captured from it.
 */
function isDroppedTypeFactionExtra(value: unknown): boolean {
  if (typeof value !== 'object' || value === null || !('type' in value) || typeof value.type !== 'string') {
    return false;
  }
  return !(FACTION_EXTRA_TYPES as readonly string[]).includes(value.type);
}

/** Stored-data reader for the compatibility window: legacy link lists and references of a dropped type read as absent, anything else must be a reference. */
export const storedFactionExtrasSchema = z.preprocess(
  (value) =>
    Array.isArray(value)
      ? value.filter((entry) => !isLegacyFactionExtra(entry) && !isDroppedTypeFactionExtra(entry))
      : value,
  factionExtrasSchema
);
