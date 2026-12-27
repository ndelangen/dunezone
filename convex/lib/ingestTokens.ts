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
     * Retired: nothing mints it and the consume no longer checks it.
     * Old ledger rows held it until `ingest_tokens_expected_echo_unset_v1` removed it;
     * the field leaves the validator in the next release.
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
