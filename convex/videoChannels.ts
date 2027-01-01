import { DAY, RateLimiter } from '@convex-dev/rate-limiter';
import { ConvexError, v } from 'convex/values';

import { channelDetailsSchema, channelKey, parseChannelLink } from '../src/shared/videos/channels';
import { components, internal } from './_generated/api';
import { internalQuery } from './_generated/server';
import { adminQuery, mutation, publicQuery } from './functions';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { loadPublicProfileBySlug } from './lib/profileAddress';
import { videoCategoryCardValidator } from './lib/videoCards';
import {
  channelByKey,
  channelCard,
  channelCardValidator,
  missingStarterChannels,
  publicChannelCard,
} from './lib/videoChannels';
import { accountOfProfile } from './lib/videoPlayers';
import type { MutationCtx } from './types';

/* Far more channels than the page is meant to hold; past it the newest are left out. */
const PAGE_SIZE = 500;

/* Counted as channels added rather than rows left: a removed one still spent its turn. */
const limiter = new RateLimiter(components.rateLimiter, {
  videoChannel: { kind: 'fixed window', rate: 10, period: DAY },
});

function refuse(message: string): never {
  throw new ConvexError(message);
}

/** Everyone to subscribe to, in the order they were added. */
export const list = publicQuery({
  args: {},
  returns: v.array(channelCardValidator),
  handler: async (ctx) => {
    const rows = await ctx.db.query('video_channels').withIndex('by_created').take(PAGE_SIZE);
    return await Promise.all(rows.map((row) => publicChannelCard(ctx, row)));
  },
});

/** One channel for the form an admin corrects it in, or null when it is not listed. */
export const forEditing = adminQuery({
  args: { channelId: v.string() },
  returns: v.union(channelCardValidator, v.null()),
  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId('video_channels', args.channelId);
    const channel = id && (await ctx.db.get('video_channels', id));
    return channel ? await channelCard(ctx, channel) : null;
  },
});

const detailArgs = {
  name: v.string(),
  about: v.string(),
  makes: v.array(videoCategoryCardValidator),
  languages: v.array(v.string()),
  /* The profile of the person behind the channel, when they are on Dune Zone. */
  person: v.union(v.string(), v.null()),
};

type Details = { name: string; about: string; makes: string[]; languages: string[]; person: string | null };

/* The details as they are stored, or a refusal naming what is wrong with them. */
async function storedDetails(ctx: MutationCtx, args: Details) {
  const parsed = channelDetailsSchema.safeParse(args);
  if (!parsed.success) {
    return refuse(parsed.error.issues[0]?.message ?? 'Check the details.');
  }
  const { about, ...details } = parsed.data;
  const user_id = args.person === null ? undefined : ((await accountOfProfile(ctx, args.person)) ?? undefined);
  return { ...details, about: about === '' ? undefined : about, user_id };
}

/**
 * Adds a channel: it shows on the site at once, marked until an admin has reviewed it.
 * Only an admin says that a channel is devoted to Dune.
 */
export const add = mutation({
  args: { link: v.string(), ...detailArgs },
  returns: v.object({ existed: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const link = parseChannelLink(args.link) ?? refuse('That is not a YouTube or Twitch channel.');
    const key = channelKey(link);
    if (await channelByKey(ctx, key)) {
      return { existed: true };
    }
    const details = await storedDetails(ctx, args);
    if (!(await limiter.limit(ctx, 'videoChannel', { key: userId })).ok) {
      refuse('That is enough channels for one day. Add more tomorrow.');
    }
    const user = await ctx.db.get('users', userId);
    const now = Date.now();
    const channelId = await ctx.db.insert('video_channels', {
      key,
      ...link,
      ...details,
      dedicated: false,
      added_by: userId,
      created_at: now,
      /* An admin's own addition needs no second look. */
      ...(user?.isAdmin ? { reviewed_at: now } : {}),
    });
    await ctx.scheduler.runAfter(0, internal.videoChannelPage.copyPictures, { channelId });
    return { existed: false };
  },
});

/** An admin corrects a channel's details, which also counts as reviewing it. */
export const save = mutation({
  args: { channelId: v.id('video_channels'), dedicated: v.boolean(), ...detailArgs },
  returns: v.null(),
  handler: async (ctx, { channelId, dedicated, ...args }) => {
    await requireAdminUserId(ctx);
    const channel = (await ctx.db.get('video_channels', channelId)) ?? refuse('This channel is no longer here.');
    await ctx.db.patch(channel._id, {
      ...(await storedDetails(ctx, args)),
      dedicated,
      reviewed_at: channel.reviewed_at ?? Date.now(),
    });
    return null;
  },
});

/** An admin keeps a channel as it was added. */
export const approve = mutation({
  args: { channelId: v.id('video_channels') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const channel = await ctx.db.get('video_channels', args.channelId);
    if (channel && channel.reviewed_at === undefined) {
      await ctx.db.patch(channel._id, { reviewed_at: Date.now() });
    }
    return null;
  },
});

/** An admin takes a channel off the site. */
export const remove = mutation({
  args: { channelId: v.id('video_channels') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const channel = await ctx.db.get('video_channels', args.channelId);
    if (channel) {
      await ctx.db.delete(channel._id);
    }
    return null;
  },
});

/* How far apart the starter channels' pictures are copied, so adding them all does not ask for every picture at once. */
const STARTER_PICTURE_GAP_MS = 2000;

/** An admin lists every starter channel the site does not have yet, as their own additions, so none waits for review. */
export const addStarterChannels = mutation({
  args: {},
  returns: v.object({ added: v.number() }),
  handler: async (ctx) => {
    const userId = await requireAdminUserId(ctx);
    const now = Date.now();
    const missing = await missingStarterChannels(ctx);
    for (const [nth, channel] of missing.entries()) {
      const { key, source, path, name, about, makes, languages, dedicated, avatar, banner, profile } = channel;
      const channelId = await ctx.db.insert('video_channels', {
        key,
        source,
        path,
        name,
        about: about === '' ? undefined : about,
        makes,
        languages,
        dedicated,
        avatar_source: avatar,
        banner_source: banner ?? undefined,
        user_id: profile === undefined ? undefined : (await loadPublicProfileBySlug(ctx, profile))?.user_id,
        added_by: userId,
        /* A millisecond apart, so the page keeps the list's order. */
        created_at: now + nth,
        reviewed_at: now,
      });
      await ctx.scheduler.runAfter(nth * STARTER_PICTURE_GAP_MS, internal.videoChannelPage.copyPictures, { channelId });
    }
    return { added: missing.length };
  },
});

/** Where a channel lives, and where its pictures come from when that is known; null once it is off the site. */
export const pictureSources = internalQuery({
  args: { channelId: v.id('video_channels') },
  returns: v.union(
    v.object({
      link: v.object({ source: v.union(v.literal('youtube'), v.literal('twitch')), path: v.string() }),
      avatar: v.union(v.string(), v.null()),
      banner: v.union(v.string(), v.null()),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const channel = await ctx.db.get('video_channels', args.channelId);
    return channel
      ? {
          link: { source: channel.source, path: channel.path },
          avatar: channel.avatar_source ?? null,
          banner: channel.banner_source ?? null,
        }
      : null;
  },
});
