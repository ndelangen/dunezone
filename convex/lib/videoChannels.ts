import { v } from 'convex/values';

import { channelDetailsSchema, channelKey, channelUrl, parseChannelLink } from '../../src/shared/videos/channels';
import { VIDEO_SOURCES } from '../../src/shared/videos/videos';
import type { Doc } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../types';
import { isPublicProfile } from './accountLifecycle';
import { STARTER_CHANNELS } from './starterChannels';
import { videoCategoryCardValidator } from './videoCards';
import { profileOfAccount, videoPlayerOf, videoPlayerValidator } from './videoPlayers';

/* A channel as the page of people to subscribe to lists it, and as an admin reviews it. */

export const channelCardValidator = v.object({
  id: v.id('video_channels'),
  source: v.union(...VIDEO_SOURCES.map((source) => v.literal(source))),
  url: v.string(),
  name: v.string(),
  about: v.union(v.string(), v.null()),
  languages: v.array(v.string()),
  makes: v.array(videoCategoryCardValidator),
  dedicated: v.boolean(),
  avatarUrl: v.union(v.string(), v.null()),
  bannerUrl: v.union(v.string(), v.null()),
  /* The person behind it, when they have a public profile here; before the review only an admin is told whom it names. */
  person: v.union(videoPlayerValidator, v.null()),
  reviewed: v.boolean(),
});

async function personOf(ctx: QueryCtx, channel: Doc<'video_channels'>) {
  const profile = channel.user_id ? await profileOfAccount(ctx, channel.user_id) : null;
  return profile && isPublicProfile(profile) ? videoPlayerOf(profile) : null;
}

/** A channel with everything said about it, for an admin. */
export async function channelCard(ctx: QueryCtx, channel: Doc<'video_channels'>) {
  return {
    id: channel._id,
    source: channel.source,
    url: channelUrl(channel),
    name: channel.name,
    about: channel.about ?? null,
    languages: channel.languages,
    makes: channel.makes,
    dedicated: channel.dedicated,
    avatarUrl: channel.avatar_url ?? null,
    bannerUrl: channel.banner_url ?? null,
    person: await personOf(ctx, channel),
    reviewed: channel.reviewed_at !== undefined,
  };
}

/**
 * A channel as everyone sees it.
 * Anyone can add a channel and name a person behind it, so nobody is shown as that person until an admin has looked.
 */
export async function publicChannelCard(ctx: QueryCtx, channel: Doc<'video_channels'>) {
  const card = await channelCard(ctx, channel);
  return card.reviewed ? card : { ...card, person: null };
}

/** The listed channel with this key, if any. */
export const channelByKey = (ctx: QueryCtx | MutationCtx, key: string) =>
  ctx.db
    .query('video_channels')
    .withIndex('by_key', (q) => q.eq('key', key))
    .unique();

/* The starter channels that pass the checks an added one gets, with what those checks read from them. */
const VALID_STARTER_CHANNELS = STARTER_CHANNELS.flatMap((channel) => {
  const link = parseChannelLink(channel.link);
  const parsed = channelDetailsSchema.safeParse(channel);
  return link && parsed.success ? [{ ...channel, ...parsed.data, ...link, key: channelKey(link) }] : [];
});

/** The starter channels not on the site yet: one small read per channel, and the list is short. */
export async function missingStarterChannels(ctx: QueryCtx | MutationCtx) {
  const found = await Promise.all(VALID_STARTER_CHANNELS.map(({ key }) => channelByKey(ctx, key)));
  return VALID_STARTER_CHANNELS.filter((_, nth) => found[nth] === null);
}

/* How many channels one visit to the review page lists. */
const QUEUE_SIZE = 100;

/** What an admin's review page shows of channels: the ones nobody has reviewed, and how many starter channels are missing. */
export async function channelQueue(ctx: QueryCtx) {
  const fresh = await ctx.db
    .query('video_channels')
    .withIndex('by_reviewed_created', (q) => q.eq('reviewed_at', undefined))
    .order('desc')
    .take(QUEUE_SIZE);
  return {
    fresh: await Promise.all(
      fresh.map(async (row) => {
        const adder = await profileOfAccount(ctx, row.added_by);
        return {
          channel: await channelCard(ctx, row),
          addedBy: adder && isPublicProfile(adder) ? videoPlayerOf(adder).name : null,
        };
      })
    ),
    starter: (await missingStarterChannels(ctx)).length,
  };
}

export const channelQueueValidator = v.object({
  fresh: v.array(v.object({ channel: channelCardValidator, addedBy: v.union(v.string(), v.null()) })),
  starter: v.number(),
});
