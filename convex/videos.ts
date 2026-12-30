import { ConvexError, v } from 'convex/values';

import {
  VIDEO_CATEGORIES,
  VIDEO_FACTIONS,
  VIDEO_FLAG_REASONS,
  VIDEO_LANGUAGES,
  VIDEO_NOTE_MAX,
  VIDEO_RULESETS,
  VIDEO_SUGGESTION_KINDS,
  VIDEO_TITLE_MAX,
  isVideoDay,
  isVideoSuggestionValue,
  parseVideoLink,
} from '../src/shared/videos/videos';
import type { VideoCategory } from '../src/shared/videos/videos';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { adminQuery, mutation, publicQuery, viewerQuery } from './functions';
import { optionalActiveUserId } from './lib/accountLifecycle';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummaryReader } from './lib/profileSummary';
import type { MutationCtx, QueryCtx } from './types';

/* How many videos one shelf shows before its "All" link, and how many a category page lists. */
const SHELF_SIZE = 8;
const CATEGORY_PAGE_SIZE = 200;
const MORE_SIZE = 4;
/* Abuse bounds: posts and suggestions per person per day, and suggestions waiting on one video. */
const POSTS_PER_DAY = 10;
const SUGGESTIONS_PER_DAY = 40;
const OPEN_SUGGESTIONS_PER_VIDEO = 20;
const QUEUE_SIZE = 100;
const DAY_MS = 24 * 60 * 60_000;

const categoryValidator = v.union(...VIDEO_CATEGORIES.map((category) => v.literal(category)));
const suggestionKindValidator = v.union(...VIDEO_SUGGESTION_KINDS.map((kind) => v.literal(kind)));

const videoCardValidator = v.object({
  id: v.id('videos'),
  source: v.union(v.literal('youtube'), v.literal('twitch')),
  sourceId: v.string(),
  title: v.string(),
  channel: v.string(),
  category: categoryValidator,
  language: v.string(),
  recordedOn: v.union(v.string(), v.null()),
  minutes: v.union(v.number(), v.null()),
  summary: v.union(v.string(), v.null()),
  rulesets: v.array(v.string()),
  factions: v.array(v.string()),
  addedAt: v.number(),
  review: v.union(v.literal('reviewed'), v.literal('new'), v.literal('flagged')),
});

function reviewOf(video: Doc<'videos'>) {
  if (video.open_flags > 0) {
    return 'flagged' as const;
  }
  return video.reviewed_at === undefined ? ('new' as const) : ('reviewed' as const);
}

function card(video: Doc<'videos'>) {
  return {
    id: video._id,
    source: video.source,
    sourceId: video.source_id,
    title: video.title,
    channel: video.channel,
    category: video.category,
    language: video.language,
    recordedOn: video.recorded_on ?? null,
    minutes: video.minutes ?? null,
    summary: video.summary ?? null,
    rulesets: video.rulesets,
    factions: video.factions,
    addedAt: video.created_at,
    review: reviewOf(video),
  };
}

const newestIn = (ctx: QueryCtx, category: VideoCategory, limit: number) =>
  ctx.db
    .query('videos')
    .withIndex('by_category_created', (q) => q.eq('category', category))
    .order('desc')
    .take(limit);

async function videoBySourceId(ctx: QueryCtx | MutationCtx, sourceId: string) {
  return await ctx.db
    .query('videos')
    .withIndex('by_source_id', (q) => q.eq('source_id', sourceId))
    .first();
}

/** The videos page: the newest video, then the newest few of every category with how many each holds. */
export const shelves = publicQuery({
  args: {},
  returns: v.object({
    featured: v.union(videoCardValidator, v.null()),
    shelves: v.array(v.object({ category: categoryValidator, total: v.number(), videos: v.array(videoCardValidator) })),
  }),
  handler: async (ctx) => {
    const featured = await ctx.db.query('videos').withIndex('by_created').order('desc').first();
    const lists = await Promise.all(
      VIDEO_CATEGORIES.map(async (category) => {
        const rows = await newestIn(ctx, category, CATEGORY_PAGE_SIZE);
        return { category, total: rows.length, videos: rows.slice(0, SHELF_SIZE).map(card) };
      })
    );
    return { featured: featured ? card(featured) : null, shelves: lists };
  },
});

/** One category whole, newest first; the page narrows and orders it itself. */
export const category = publicQuery({
  args: { category: categoryValidator },
  returns: v.array(videoCardValidator),
  handler: async (ctx, args) => (await newestIn(ctx, args.category, CATEGORY_PAGE_SIZE)).map(card),
});

const posterValidator = v.union(v.object({ slug: v.string(), username: v.union(v.string(), v.null()) }), v.null());

/** One video's page: the video, who posted it, what viewers suggested and have not had answered, and more of its kind. */
export const watch = publicQuery({
  args: { sourceId: v.string() },
  returns: v.union(
    v.object({
      video: videoCardValidator,
      postedBy: posterValidator,
      suggested: v.array(v.object({ kind: suggestionKindValidator, value: v.string() })),
      more: v.array(videoCardValidator),
    }),
    v.null()
  ),
  handler: async (ctx, args) => {
    const video = await videoBySourceId(ctx, args.sourceId);
    if (!video) {
      return null;
    }
    const [poster, suggestions, siblings] = await Promise.all([
      profileSummaryReader(ctx)(video.posted_by),
      ctx.db
        .query('video_suggestions')
        .withIndex('by_video_created', (q) => q.eq('video_id', video._id))
        .take(OPEN_SUGGESTIONS_PER_VIDEO),
      newestIn(ctx, video.category, MORE_SIZE + 1),
    ]);
    return {
      video: card(video),
      postedBy: poster ? { slug: poster.slug, username: poster.username } : null,
      suggested: suggestions.map(({ kind, value }) => ({ kind, value })),
      more: siblings
        .filter((row) => row._id !== video._id)
        .slice(0, MORE_SIZE)
        .map(card),
    };
  },
});

/** What the page shows only to the person looking: whether they flagged this video, and whether they review videos. */
export const viewer = viewerQuery({
  args: { sourceId: v.union(v.string(), v.null()) },
  returns: v.object({ flagged: v.boolean(), admin: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await optionalActiveUserId(ctx);
    if (!userId) {
      return { flagged: false, admin: false };
    }
    const user = await ctx.db.get('users', userId);
    const video = args.sourceId === null ? null : await videoBySourceId(ctx, args.sourceId);
    const flag = video
      ? await ctx.db
          .query('video_flags')
          .withIndex('by_video_flagged_by', (q) => q.eq('video_id', video._id).eq('flagged_by', userId))
          .first()
      : null;
    return { flagged: flag !== null, admin: user?.isAdmin === true };
  },
});

function refuse(message: string): never {
  throw new ConvexError(message);
}

const oneOf = (allowed: readonly string[], values: readonly string[]) => [
  ...new Set(values.filter((value) => allowed.includes(value))),
];

async function countSince<T extends 'videos' | 'video_suggestions'>(
  rows: Promise<Doc<T>[]>,
  since: number
): Promise<number> {
  return (await rows).filter((row) => row.created_at >= since).length;
}

/**
 * Posts a video: it shows on the site at once, marked until an admin has reviewed it.
 * The title and channel come from the browser, which read them from the source;
 * a wrong one is what flagging and review are for.
 */
export const post = mutation({
  args: {
    link: v.string(),
    title: v.string(),
    channel: v.string(),
    category: categoryValidator,
    language: v.string(),
    recordedOn: v.union(v.string(), v.null()),
    minutes: v.union(v.number(), v.null()),
    rulesets: v.array(v.string()),
    factions: v.array(v.string()),
    summary: v.string(),
  },
  returns: v.object({ sourceId: v.string(), existed: v.boolean() }),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const link = parseVideoLink(args.link) ?? refuse('That is not a YouTube video or a Twitch recording.');
    const existing = await videoBySourceId(ctx, link.sourceId);
    if (existing) {
      return { sourceId: existing.source_id, existed: true };
    }
    const title = args.title.trim();
    const channel = args.channel.trim();
    const summary = args.summary.trim();
    if (
      title.length === 0 ||
      title.length > VIDEO_TITLE_MAX ||
      channel.length === 0 ||
      channel.length > VIDEO_TITLE_MAX
    ) {
      refuse('A video needs a title and a channel.');
    }
    if (summary.length > VIDEO_NOTE_MAX) {
      refuse(`Keep the summary under ${VIDEO_NOTE_MAX} characters.`);
    }
    if (!(VIDEO_LANGUAGES as readonly string[]).includes(args.language)) {
      refuse('Pick a language from the list.');
    }
    if (args.recordedOn !== null && !isVideoDay(args.recordedOn)) {
      refuse('The recording date is not a date.');
    }
    if (args.minutes !== null && !(Number.isInteger(args.minutes) && args.minutes > 0 && args.minutes < 24 * 60)) {
      refuse('The length is not a number of minutes.');
    }
    const now = Date.now();
    const recent = await countSince(
      ctx.db
        .query('videos')
        .withIndex('by_posted_by_created', (q) => q.eq('posted_by', userId).gte('created_at', now - DAY_MS))
        .take(POSTS_PER_DAY),
      now - DAY_MS
    );
    if (recent >= POSTS_PER_DAY) {
      refuse('That is enough videos for one day. Post more tomorrow.');
    }
    const user = await ctx.db.get('users', userId);
    await ctx.db.insert('videos', {
      source: link.source,
      source_id: link.sourceId,
      title,
      channel,
      category: args.category,
      language: args.language,
      ...(args.recordedOn === null ? {} : { recorded_on: args.recordedOn }),
      ...(args.minutes === null ? {} : { minutes: args.minutes }),
      ...(summary.length === 0 ? {} : { summary }),
      rulesets: oneOf(VIDEO_RULESETS, args.rulesets),
      factions: oneOf(VIDEO_FACTIONS, args.factions),
      posted_by: userId,
      created_at: now,
      /* An admin's own post needs no second look. */
      ...(user?.isAdmin ? { reviewed_at: now } : {}),
      open_flags: 0,
    });
    return { sourceId: link.sourceId, existed: false };
  },
});

/** Flags a video for an admin to look at. One flag per person; the first open flag on a video sends the alert. */
export const flag = mutation({
  args: { videoId: v.id('videos'), reason: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    if (!(VIDEO_FLAG_REASONS as readonly string[]).includes(args.reason)) {
      refuse('Pick a reason from the list.');
    }
    const video = (await ctx.db.get('videos', args.videoId)) ?? refuse('This video is no longer here.');
    const mine = await ctx.db
      .query('video_flags')
      .withIndex('by_video_flagged_by', (q) => q.eq('video_id', video._id).eq('flagged_by', userId))
      .first();
    if (mine) {
      return null;
    }
    await ctx.db.insert('video_flags', {
      video_id: video._id,
      flagged_by: userId,
      reason: args.reason,
      created_at: Date.now(),
    });
    await ctx.db.patch(video._id, { open_flags: video.open_flags + 1 });
    if (video.open_flags === 0) {
      await ctx.scheduler.runAfter(0, internal.videoAlerts.flagged, {});
    }
    return null;
  },
});

/** Suggests a detail for a video: it shows at once, marked, until an admin accepts or declines it. */
export const suggest = mutation({
  args: { videoId: v.id('videos'), kind: suggestionKindValidator, value: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    if (!isVideoSuggestionValue(args.kind, args.value)) {
      refuse('Pick a value from the list.');
    }
    const video = (await ctx.db.get('videos', args.videoId)) ?? refuse('This video is no longer here.');
    const settled =
      args.kind === 'language'
        ? video.language === args.value
        : (args.kind === 'ruleset' ? video.rulesets : video.factions).includes(args.value);
    const open = await ctx.db
      .query('video_suggestions')
      .withIndex('by_video_created', (q) => q.eq('video_id', video._id))
      .take(OPEN_SUGGESTIONS_PER_VIDEO);
    if (settled || open.some((row) => row.kind === args.kind && row.value === args.value)) {
      return null;
    }
    if (open.length >= OPEN_SUGGESTIONS_PER_VIDEO) {
      refuse('This video has enough suggestions waiting for an admin.');
    }
    const now = Date.now();
    const mine = await countSince(
      ctx.db
        .query('video_suggestions')
        .withIndex('by_suggested_by', (q) => q.eq('suggested_by', userId))
        .order('desc')
        .take(SUGGESTIONS_PER_DAY),
      now - DAY_MS
    );
    if (mine >= SUGGESTIONS_PER_DAY) {
      refuse('That is enough suggestions for one day.');
    }
    /* A language suggestion replaces an earlier open one: a video is spoken in one language. */
    if (args.kind === 'language') {
      await Promise.all(open.filter((row) => row.kind === 'language').map((row) => ctx.db.delete(row._id)));
    }
    await ctx.db.insert('video_suggestions', {
      video_id: video._id,
      kind: args.kind,
      value: args.value,
      suggested_by: userId,
      created_at: now,
    });
    return null;
  },
});

const queueVideoValidator = v.object({ video: videoCardValidator, postedBy: posterValidator });

/** The admin's page: flagged videos with their reasons, videos nobody has reviewed, and suggested details. */
export const reviewQueue = adminQuery({
  args: {},
  returns: v.object({
    flagged: v.array(v.object({ video: videoCardValidator, postedBy: posterValidator, reasons: v.array(v.string()) })),
    fresh: v.array(queueVideoValidator),
    suggestions: v.array(
      v.object({
        id: v.id('video_suggestions'),
        kind: suggestionKindValidator,
        value: v.string(),
        suggestedBy: posterValidator,
        video: videoCardValidator,
      })
    ),
  }),
  handler: async (ctx) => {
    const profile = profileSummaryReader(ctx);
    const poster = async (userId: Id<'users'>) => {
      const summary = await profile(userId);
      return summary ? { slug: summary.slug, username: summary.username } : null;
    };
    const [flaggedRows, freshRows, suggestionRows] = await Promise.all([
      ctx.db
        .query('videos')
        .withIndex('by_open_flags', (q) => q.gt('open_flags', 0))
        .take(QUEUE_SIZE),
      ctx.db
        .query('videos')
        .withIndex('by_reviewed_created', (q) => q.eq('reviewed_at', undefined))
        .order('desc')
        .take(QUEUE_SIZE),
      ctx.db.query('video_suggestions').withIndex('by_created').take(QUEUE_SIZE),
    ]);
    const flagged = await Promise.all(
      flaggedRows.map(async (video) => {
        const flags = await ctx.db
          .query('video_flags')
          .withIndex('by_video_flagged_by', (q) => q.eq('video_id', video._id))
          .take(QUEUE_SIZE);
        return {
          video: card(video),
          postedBy: await poster(video.posted_by),
          reasons: [...new Set(flags.map((row) => row.reason))],
        };
      })
    );
    const fresh = await Promise.all(
      freshRows
        .filter((video) => video.open_flags === 0)
        .map(async (video) => ({ video: card(video), postedBy: await poster(video.posted_by) }))
    );
    const suggestions = await Promise.all(
      suggestionRows.map(async (row) => {
        const video = await ctx.db.get('videos', row.video_id);
        return video
          ? {
              id: row._id,
              kind: row.kind,
              value: row.value,
              suggestedBy: await poster(row.suggested_by),
              video: card(video),
            }
          : null;
      })
    );
    return { flagged, fresh, suggestions: suggestions.filter((row) => row !== null) };
  },
});

async function clearFlags(ctx: MutationCtx, videoId: Id<'videos'>) {
  const flags = await ctx.db
    .query('video_flags')
    .withIndex('by_video_flagged_by', (q) => q.eq('video_id', videoId))
    .take(QUEUE_SIZE);
  await Promise.all(flags.map((row) => ctx.db.delete(row._id)));
}

/** An admin keeps a video: it counts as reviewed and its flags are answered. */
export const keep = mutation({
  args: { videoId: v.id('videos') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const video = await ctx.db.get('videos', args.videoId);
    if (video) {
      await clearFlags(ctx, video._id);
      await ctx.db.patch(video._id, { reviewed_at: video.reviewed_at ?? Date.now(), open_flags: 0 });
    }
    return null;
  },
});

/** An admin takes a video off the site, with its flags and suggestions. */
export const remove = mutation({
  args: { videoId: v.id('videos') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const video = await ctx.db.get('videos', args.videoId);
    if (!video) {
      return null;
    }
    await clearFlags(ctx, video._id);
    const suggestions = await ctx.db
      .query('video_suggestions')
      .withIndex('by_video_created', (q) => q.eq('video_id', video._id))
      .take(QUEUE_SIZE);
    await Promise.all(suggestions.map((row) => ctx.db.delete(row._id)));
    await ctx.db.delete(video._id);
    return null;
  },
});

/** An admin answers a suggested detail: accepting writes it onto the video, declining only drops it. */
export const answerSuggestion = mutation({
  args: { suggestionId: v.id('video_suggestions'), accept: v.boolean() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const suggestion = await ctx.db.get('video_suggestions', args.suggestionId);
    if (!suggestion) {
      return null;
    }
    const video = await ctx.db.get('videos', suggestion.video_id);
    if (video && args.accept) {
      if (suggestion.kind === 'language') {
        await ctx.db.patch(video._id, { language: suggestion.value });
      } else if (suggestion.kind === 'ruleset') {
        await ctx.db.patch(video._id, { rulesets: [...new Set([...video.rulesets, suggestion.value])] });
      } else {
        await ctx.db.patch(video._id, { factions: [...new Set([...video.factions, suggestion.value])] });
      }
    }
    await ctx.db.delete(suggestion._id);
    return null;
  },
});
