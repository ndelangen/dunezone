import { ConvexError, v } from 'convex/values';

import { profileAvatarUrl } from '../../src/shared/profiles/avatar';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../types';
import { isPublicProfile } from './accountLifecycle';
import { memoised } from './memoised';
import { profileListName } from './profileCatalogue';
import { byRowRecording, videoCard } from './videoCards';
import { videoTagReader } from './videoTags';

/*
 * The people who play in a video: DuneZone accounts, named by their profile everywhere outside this file.
 * A row holds the account, so a rename changes nothing and an account merge moves the row.
 */

export const videoPlayerValidator = v.object({
  id: v.id('profiles'),
  slug: v.string(),
  name: v.string(),
  image: v.union(v.string(), v.null()),
});

/* How many of a person's videos their profile considers, and how many it shows. */
const PLAYED_VIDEOS_READ = 200;
const PLAYED_VIDEOS_SHOWN = 24;
/* No more are named on one video, so reading this many reads them all. */
const PLAYERS_PER_VIDEO = 100;

/* The profile an id leads to now: itself, or the one its account was merged into. */
async function readProfile(ctx: QueryCtx, value: string): Promise<Doc<'profiles'> | null> {
  const id = ctx.db.normalizeId('profiles', value);
  const profile = id ? await ctx.db.get('profiles', id) : null;
  const kept = profile?.merged_into_profile_id ? await ctx.db.get('profiles', profile.merged_into_profile_id) : profile;
  return kept && isPublicProfile(kept) ? kept : null;
}

/** The account behind a public profile, or null. */
export const accountOfProfile = async (ctx: QueryCtx, profileId: string) =>
  (await readProfile(ctx, profileId))?.user_id ?? null;

/** The account behind the public profile at an address, if any. */
export async function accountAtSlug(ctx: QueryCtx, slug: string) {
  const profile = await ctx.db
    .query('profiles')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique();
  return profile && isPublicProfile(profile) ? profile.user_id : undefined;
}

export const videoPlayerOf = (profile: Doc<'profiles'>) => ({
  id: profile._id,
  slug: profile.slug,
  name: profileListName(profile),
  image: profileAvatarUrl(profile),
});

/** Reads profile ids as the people they stand for, each once, leaving out anyone without a public profile. */
export function videoPlayerReader(ctx: QueryCtx) {
  const read = memoised((value: string) => readProfile(ctx, value));
  return async (values: readonly string[]) => {
    const profiles = (await Promise.all(values.map(read))).filter((profile) => profile !== null);
    return [...new Map(profiles.map((profile) => [profile._id, videoPlayerOf(profile)])).values()];
  };
}

/* In the order they were named, which the index by person does not keep. */
async function rowsOf(ctx: QueryCtx, videoId: Id<'videos'>) {
  const rows = await ctx.db
    .query('video_players')
    .withIndex('by_video_user', (q) => q.eq('video_id', videoId))
    .take(PLAYERS_PER_VIDEO);
  return rows.sort((first, second) => first._creationTime - second._creationTime);
}

/** The profile of an account, public or not. */
export const profileOfAccount = (ctx: QueryCtx, userId: Id<'users'>) =>
  ctx.db
    .query('profiles')
    .withIndex('by_user_id', (q) => q.eq('user_id', userId))
    .unique();

/** The people who play in a video, in the order they were named. */
export async function loadVideoPlayers(ctx: QueryCtx, videoId: Id<'videos'>) {
  const rows = await rowsOf(ctx, videoId);
  const profiles = await Promise.all(rows.map((row) => profileOfAccount(ctx, row.user_id)));
  return profiles.flatMap((profile) => (profile && isPublicProfile(profile) ? [videoPlayerOf(profile)] : []));
}

/** Names more people on a video, each at most once. */
export async function addVideoPlayers(ctx: MutationCtx, videoId: Id<'videos'>, profileIds: readonly string[]) {
  const named = new Set((await rowsOf(ctx, videoId)).map((row) => row.user_id));
  for (const value of profileIds) {
    const profile = await readProfile(ctx, value);
    if (profile && !named.has(profile.user_id)) {
      if (named.size >= PLAYERS_PER_VIDEO) {
        throw new ConvexError(`A video names at most ${PLAYERS_PER_VIDEO} players.`);
      }
      named.add(profile.user_id);
      await ctx.db.insert('video_players', { video_id: videoId, user_id: profile.user_id, created_at: Date.now() });
    }
  }
}

/** Forgets who played in a video that leaves the site. */
export async function removeVideoPlayers(ctx: MutationCtx, videoId: Id<'videos'>) {
  await Promise.all((await rowsOf(ctx, videoId)).map((row) => ctx.db.delete(row._id)));
}

/**
 * The videos a person plays in, for their profile, latest recording first.
 * Only videos an admin has reviewed: anyone can post a video and name people on it, and a profile is that person's own page.
 */
export async function loadPlayedVideos(ctx: QueryCtx, userId: Id<'users'>) {
  const rows = await ctx.db
    .query('video_players')
    .withIndex('by_user_created', (q) => q.eq('user_id', userId))
    .order('desc')
    .take(PLAYED_VIDEOS_READ);
  const videos = await Promise.all(rows.map((row) => ctx.db.get('videos', row.video_id)));
  const shown = videos
    .filter((video) => video !== null)
    .filter((video) => video.reviewed_at !== undefined)
    .sort(byRowRecording)
    .slice(0, PLAYED_VIDEOS_SHOWN);
  const tags = videoTagReader(ctx);
  return await Promise.all(shown.map((video) => videoCard(tags, video)));
}
