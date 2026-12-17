import { zodToConvex } from 'convex-helpers/server/zod4';
import { v } from 'convex/values';

import {
  Background,
  CanonicalFactionStoredObject,
  CatalogueFactionStoredSchema,
} from '../../src/shared/factions/schema';

/**
 * Wire validators for faction payloads, derived from their authority, the canonical faction Zod schemas (ADR-0002).
 * Zod still owns semantic rules (parsed in handlers via the catalogue helpers);
 * these derived validators give the wire the same structural contract instead of `v.any()`.
 * Exception: `extras` reads through a preprocess that drops the retired link lists, which derives as `v.any()`, so the wire leaves its shape to the Zod parse.
 * Derived from the object rather than the parse schema: handlers return parsed data, so the wire carries the Faction leader as `factionLeader` alone, never the old `hero` key.
 */
export const factionDataValidator = zodToConvex(CanonicalFactionStoredObject);

/** The catalogue's narrowed `data`, derived from the same authority as the full shape (#642). */
export const catalogueFactionDataValidator = zodToConvex(CatalogueFactionStoredSchema);
/** What a Faction family stores for its variants to share, derived from the same authority. */
export const factionSharedValidator = factionDataValidator.pick('name', 'emblem', 'background', 'themeColor', 'colors');
export const factionBackgroundValidator = zodToConvex(Background);
/** The addresses of the pictures a faction card draws: its token, and its Leaders' by member id. */
export const factionCardImagesValidator = v.object({ faction: v.string(), members: v.record(v.string(), v.string()) });
/** The cache tokens of the published pictures a faction card draws: its token's, and its Leaders' by member id. */
export const factionCardPictureTokensValidator = v.object({
  faction: v.optional(v.string()),
  members: v.record(v.string(), v.string()),
});
