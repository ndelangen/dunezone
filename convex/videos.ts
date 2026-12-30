import { DAY, HOUR, RateLimiter } from '@convex-dev/rate-limiter';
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
import { components, internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalQuery } from './_generated/server';
import { adminQuery, internalMutation, mutation, publicQuery, viewerQuery } from './functions';
import { optionalActiveUserId } from './lib/accountLifecycle';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummaryReader } from './lib/profileSummary';
import type { MutationCtx, QueryCtx } from './types';

/* How many videos one shelf shows before its "All" link, and how many a category page lists. */
const SHELF_SIZE = 8;
const CATEGORY_PAGE_SIZE = 200;
const MORE_SIZE = 4;
/* How many suggestions may wait on one video, and how many rows one admin action or queue reads at a time. */
const OPEN_SUGGESTIONS_PER_VIDEO = 20;
const QUEUE_SIZE = 100;

/*
 * Per-account budgets, counted as actions taken rather than rows left: a removed video or a replaced suggestion still spent its turn.
 * Looking a link up calls YouTube from the backend, so it has a budget of its own.
 */
const limiter = new RateLimiter(components.rateLimiter, {
  videoPost: { kind: 'fixed window', rate: 10, period: DAY },
  videoSuggestion: { kind: 'fixed window', rate: 40, period: DAY },
  videoLookup: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 20 },
});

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
  thumbnailUrl: v.union(v.string(), v.null()),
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
    thumbnailUrl: video.thumbnail_url ?? null,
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

/** Whether the person looking has an open flag on this video, so the page can say so instead of offering to flag again. */
export const viewerFlagged = viewerQuery({
  args: { sourceId: v.string() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const userId = await optionalActiveUserId(ctx);
    const video = userId ? await videoBySourceId(ctx, args.sourceId) : null;
    if (!userId || !video) {
      return false;
    }
    const flag = await ctx.db
      .query('video_flags')
      .withIndex('by_video_flagged_by', (q) => q.eq('video_id', video._id).eq('flagged_by', userId))
      .first();
    return flag !== null;
  },
});

function refuse(message: string): never {
  throw new ConvexError(message);
}

const oneOf = (allowed: readonly string[], values: readonly string[]) => [
  ...new Set(values.filter((value) => allowed.includes(value))),
];

/* A title or channel name: something, and not a wall of text. */
function isName(text: string): boolean {
  return text.length > 0 && text.length <= VIDEO_TITLE_MAX;
}

/* A video's length in whole minutes, under a day. */
function isLength(minutes: number): boolean {
  return Number.isInteger(minutes) && minutes > 0 && minutes < 24 * 60;
}

type PostDetails = {
  title: string;
  channel: string;
  summary: string;
  language: string;
  recordedOn: string | null;
  minutes: number | null;
};

/* The first thing wrong with a post's details, in words for the poster. */
function postProblem(details: PostDetails): string | null {
  const problems: Array<[boolean, string]> = [
    [!isName(details.title), 'A video needs a title and a channel.'],
    [!isName(details.channel), 'A video needs a title and a channel.'],
    [details.summary.length > VIDEO_NOTE_MAX, `Keep the summary under ${VIDEO_NOTE_MAX} characters.`],
    [!(VIDEO_LANGUAGES as readonly string[]).includes(details.language), 'Pick a language from the list.'],
    [details.recordedOn !== null && !isVideoDay(details.recordedOn), 'The recording date is not a date.'],
    [details.minutes !== null && !isLength(details.minutes), 'The length is not a number of minutes.'],
  ];
  return problems.find(([wrong]) => wrong)?.[1] ?? null;
}

/* A post's typed text, trimmed, or a refusal naming what is wrong with it. */
function checkedPost(args: PostDetails): { title: string; channel: string; summary: string } {
  const text = { title: args.title.trim(), channel: args.channel.trim(), summary: args.summary.trim() };
  const problem = postProblem({ ...args, ...text });
  return problem === null ? text : refuse(problem);
}

/* The optional details of a post, left out of the row when the poster gave none. */
function optionalDetails(args: { recordedOn: string | null; minutes: number | null }, summary: string) {
  return {
    ...(args.recordedOn === null ? {} : { recorded_on: args.recordedOn }),
    ...(args.minutes === null ? {} : { minutes: args.minutes }),
    ...(summary.length === 0 ? {} : { summary }),
  };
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
    const { title, channel, summary } = checkedPost(args);
    const now = Date.now();
    if (!(await limiter.limit(ctx, 'videoPost', { key: userId })).ok) {
      refuse('That is enough videos for one day. Post more tomorrow.');
    }
    const user = await ctx.db.get('users', userId);
    const videoId = await ctx.db.insert('videos', {
      source: link.source,
      source_id: link.sourceId,
      title,
      channel,
      category: args.category,
      language: args.language,
      ...optionalDetails(args, summary),
      rulesets: oneOf(VIDEO_RULESETS, args.rulesets),
      factions: oneOf(VIDEO_FACTIONS, args.factions),
      posted_by: userId,
      created_at: now,
      /* An admin's own post needs no second look. */
      ...(user?.isAdmin ? { reviewed_at: now } : {}),
      open_flags: 0,
    });
    if (link.source === 'youtube') {
      await ctx.scheduler.runAfter(0, internal.videoThumbnails.copy, { videoId });
    }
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

type Suggested = { kind: (typeof VIDEO_SUGGESTION_KINDS)[number]; value: string };

/* The language the video is already listed in. */
function isOwnLanguage(video: Doc<'videos'>, { kind, value }: Suggested): boolean {
  return kind === 'language' && video.language === value;
}

/* A Ruleset or faction the video already carries. */
function isSettled(video: Doc<'videos'>, { kind, value }: Suggested): boolean {
  const carried: Record<Suggested['kind'], readonly string[]> = {
    language: [],
    ruleset: video.rulesets,
    faction: video.factions,
  };
  return carried[kind].includes(value);
}

function isSameSuggestion(row: Doc<'video_suggestions'>, { kind, value }: Suggested): boolean {
  return row.kind === kind && row.value === value;
}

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
    const open = await ctx.db
      .query('video_suggestions')
      .withIndex('by_video_created', (q) => q.eq('video_id', video._id))
      .take(OPEN_SUGGESTIONS_PER_VIDEO);
    const openLanguages = open.filter((row) => row.kind === 'language');
    const spend = async () => {
      if (!(await limiter.limit(ctx, 'videoSuggestion', { key: userId })).ok) {
        refuse('That is enough suggestions for one day.');
      }
    };
    if (isOwnLanguage(video, args)) {
      /* Naming the language the video already has takes a wrong suggestion back. */
      if (openLanguages.length > 0) {
        await spend();
      }
      await Promise.all(openLanguages.map((row) => ctx.db.delete(row._id)));
      return null;
    }
    if (isSettled(video, args) || open.some((row) => isSameSuggestion(row, args))) {
      return null;
    }
    if (open.length >= OPEN_SUGGESTIONS_PER_VIDEO) {
      refuse('This video has enough suggestions waiting for an admin.');
    }
    await spend();
    /* A language suggestion replaces an earlier open one: a video is spoken in one language. */
    await Promise.all((args.kind === 'language' ? openLanguages : []).map((row) => ctx.db.delete(row._id)));
    await ctx.db.insert('video_suggestions', {
      video_id: video._id,
      kind: args.kind,
      value: args.value,
      suggested_by: userId,
      created_at: Date.now(),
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

/* Every flag on a video, however many: a flag left behind would keep its author from ever flagging the video again. */
async function clearFlags(ctx: MutationCtx, videoId: Id<'videos'>) {
  for await (const row of ctx.db
    .query('video_flags')
    .withIndex('by_video_flagged_by', (q) => q.eq('video_id', videoId))) {
    await ctx.db.delete(row._id);
  }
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

/** Whether any video still carries a flag no admin has answered, so a delayed alert knows whether it is still news. */
export const anyFlagged = internalQuery({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) =>
    (await ctx.db
      .query('videos')
      .withIndex('by_open_flags', (q) => q.gt('open_flags', 0))
      .first()) !== null,
});

/** The gate before the backend asks YouTube about a link: a signed-in, unbanned account within its lookup budget. */
export const admitLookup = internalMutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);
    return (await limiter.limit(ctx, 'videoLookup', { key: userId })).ok;
  },
});

/** The YouTube id whose picture a video still lacks, or null when there is nothing to copy. */
export const thumbnailSource = internalQuery({
  args: { videoId: v.id('videos') },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args) => {
    const video = await ctx.db.get('videos', args.videoId);
    return video && video.source === 'youtube' && video.thumbnail_url === undefined ? video.source_id : null;
  },
});
