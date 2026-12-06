import { v } from 'convex/values';
import type { Infer } from 'convex/values';

import { profileAvatarUrl } from '../../src/shared/profiles/avatar';
import { internal } from '../_generated/api';
import type { Doc } from '../_generated/dataModel';
import type { MutationCtx } from '../types';
import { nowIso } from './utils';

export { profileAvatarUrl };

/**
 * A stored avatar, written only by the rehost pipeline.
 * `url` is our delivery URL over the one square rendition;
 * `source_url` is the external URL the rehost fetched, kept for provenance.
 * `width` and `height` describe the rendition and are equal by construction.
 */
export const storedProfileAvatarValidator = v.object({
  url: v.string(),
  source_url: v.string(),
  width: v.number(),
  height: v.number(),
});

/**
 * A pending avatar: the external URL a save or a sign-in accepted, waiting for its rehost.
 * Pages render `source_url` until the ledger's consume replaces this with the stored shape.
 * The absence of `url` is what tells it apart from a stored avatar.
 */
export const pendingProfileAvatarValidator = v.object({
  source_url: v.string(),
});

/** The `profiles.avatar` shape, defined once so the schema field and the rehost pipeline cannot drift. */
export const profileAvatarValidator = v.union(storedProfileAvatarValidator, pendingProfileAvatarValidator);

export type StoredProfileAvatar = Infer<typeof storedProfileAvatarValidator>;
export type PendingProfileAvatar = Infer<typeof pendingProfileAvatarValidator>;
export type ProfileAvatar = Infer<typeof profileAvatarValidator>;

/** Whether an avatar is still waiting for its rehost. */
export function isPendingAvatar(avatar: ProfileAvatar | null | undefined): avatar is PendingProfileAvatar {
  return avatar != null && !('url' in avatar);
}

/** The pending avatar a newly accepted external URL becomes. */
export function pendingAvatar(sourceUrl: string): PendingProfileAvatar {
  return { source_url: sourceUrl };
}

/**
 * The one way a stored avatar lands on a profile row, called only by the ledger consume (and the Play test seed).
 * It replaces the pending shape whose source the rehost fetched.
 */
export async function patchStoredAvatar(
  ctx: MutationCtx,
  id: Doc<'profiles'>['_id'],
  avatar: StoredProfileAvatar
): Promise<void> {
  await ctx.db.patch(id, {
    avatar,
    /* A row the source migration has not reached yet drops its legacy pending URL here too; the narrow release removes this line with the field. */
    avatar_url: undefined,
    updated_at: nowIso(),
  });
}

/**
 * Schedules the async rehost for a profile whose avatar is still pending.
 * The scheduling commits with the calling mutation, so a rolled-back save never fires a fetch.
 * A stored avatar is settled: re-fetching its source would only re-store the same bytes.
 */
export async function scheduleAvatarRehostIfPending(ctx: MutationCtx, profile: Doc<'profiles'>): Promise<void> {
  if (!isPendingAvatar(profile.avatar)) {
    return;
  }
  await ctx.scheduler.runAfter(0, internal.profileAvatars.rehost, {
    profile_id: profile._id,
    source_url: profile.avatar.source_url,
  });
}

/**
 * Old-tab compatibility for one release: a profile row returned to the browser carries `avatar_url` as the URL it renders.
 * Tabs opened before the `profile_avatar_source_v1` release prefill the settings form from `avatar_url` and send it back on save;
 * without this, a migrated row would prefill an empty field and a save would clear the avatar.
 * The echo guard in `profiles.updateCurrent` accepts this value as "unchanged".
 * The narrow release that removes `avatar_url` from the schema removes this too.
 */
export function withLegacyAvatarUrl<T extends Doc<'profiles'>>(profile: T): T {
  return { ...profile, avatar_url: profileAvatarUrl(profile) };
}
