import { v } from 'convex/values';
import type { Infer } from 'convex/values';

/**
 * What one ingest token may write: a Ruleset cover, a profile avatar, a staged Rulebook cover, or a staged board skin texture.
 * The capability fixes its target before the Worker fetches an image.
 */
export const ingestTokenCapabilityValidator = v.union(
  v.object({
    kind: v.literal('ruleset_cover'),
    ruleset_id: v.id('rulesets'),
    /**
     * What the stored cover's delivery URL (`cover.url`) must still read at consume time, present only on a mint that has an expectation to defend.
     * A mint that pins it bounces as superseded when the cover changed while the Worker was fetching, instead of overwriting the newer cover.
     * The retired legacy backfill pinned the `image_cover` string it scanned, which for every rehosted row equalled `cover.url`, so a token it left in the ledger keeps the same meaning;
     * one minted for a row that had no stored cover bounces, which is the safe direction.
     * The author path omits it: a save mints against a URL the document does not carry yet, since the rehost runs before the update and the document only ever holds our delivery URL.
     * The avatar arm needs no such field because its mutation writes the source first, so the pinned `source_url` is already the echo.
     */
    expected_echo: v.optional(v.string()),
  }),
  v.object({
    kind: v.literal('profile_avatar'),
    profile_id: v.id('profiles'),
  }),
  v.object({
    kind: v.literal('rulebook_cover'),
    rulebook_id: v.id('rulebooks'),
  }),
  /** Keyed by the signed-in creator rather than a skin, because a texture is staged before its skin is first saved. */
  v.object({
    kind: v.literal('board_skin_texture'),
    user_id: v.id('users'),
  })
);

export type IngestTokenCapability = Infer<typeof ingestTokenCapabilityValidator>;

/** The kind alone, which the check query hands the Worker so the rendition recipe comes from the ledger rather than the request body. */
export const ingestTokenCapabilityKindValidator = v.union(
  v.literal('ruleset_cover'),
  v.literal('profile_avatar'),
  v.literal('rulebook_cover'),
  v.literal('board_skin_texture')
);

/**
 * How long a minted token lives.
 * The Worker's whole job fits in seconds (a 10s source fetch cap plus encode and store), so fifteen minutes is generous headroom without leaving stale credentials lying around.
 */
export const INGEST_TOKEN_TTL_MS = 15 * 60 * 1000;
