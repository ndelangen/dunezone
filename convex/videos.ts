import { DAY, HOUR, MINUTE, RateLimiter } from '@convex-dev/rate-limiter';
import { ConvexError, v } from 'convex/values';

import {
  VIDEO_CATEGORIES,
  VIDEO_SOURCES,
  VIDEO_FLAG_REASONS,
  VIDEO_SUGGESTION_KINDS,
  VIDEO_TAGS_MAX,
  byLatestRecording,
  isVideoLanguage,
  parseVideoLink,
  videoPostSchema,
} from '../src/shared/videos/videos';
import type { VideoCategory } from '../src/shared/videos/videos';
import { components, internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { internalQuery } from './_generated/server';
import { adminQuery, internalMutation, mutation, publicQuery, viewerQuery } from './functions';
import { optionalActiveUserId } from './lib/accountLifecycle';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummaryReader } from './lib/profileSummary';
import { STARTER_VIDEOS } from './lib/starterVideos';
import { videoFactionTagValidator, videoRulesetTagValidator, videoTagReader } from './lib/videoTags';
import type { VideoTagReader } from './lib/videoTags';
import type { MutationCtx, QueryCtx } from './types';

/* How many videos one shelf shows before its "All" link, and how many a category page lists. */
const SHELF_SIZE = 8;
/* A category page holds this many; past it the page says it shows only the newest. */
const CATEGORY_PAGE_SIZE = 500;
const MORE_SIZE = 4;
/* How many suggestions may wait on one video, and how many rows one admin action or queue reads at a time. */
const OPEN_SUGGESTIONS_PER_VIDEO = 20;
/* How many flags one mutation clears, well under what Convex lets a mutation write. */
const FLAG_BATCH = 1000;
const QUEUE_SIZE = 100;

/*
 * Per-account budgets, counted as actions taken rather than rows left: a removed video or a replaced suggestion still spent its turn.
 * Looking a link up calls YouTube from the backend, so it has a budget of its own.
 */
const limiter = new RateLimiter(components.rateLimiter, {
  videoPost: { kind: 'fixed window', rate: 10, period: DAY },
  videoSuggestion: { kind: 'fixed window', rate: 40, period: DAY },
  videoLookup: { kind: 'token bucket', rate: 60, period: HOUR, capacity: 20 },
  videoFlag: { kind: 'token bucket', rate: 30, period: DAY, capacity: 10 },
  /* One later try of the flag email at a time, for the whole site: see `videoAlerts.flagged`. */
  videoAlertRetry: { kind: 'token bucket', rate: 1, period: 10 * MINUTE, capacity: 1 },
});

const categoryValidator = v.union(...VIDEO_CATEGORIES.map((category) => v.literal(category)));
const sourceValidator = v.union(...VIDEO_SOURCES.map((source) => v.literal(source)));
const suggestionKindValidator = v.union(...VIDEO_SUGGESTION_KINDS.map((kind) => v.literal(kind)));

const videoCardValidator = v.object({
  id: v.id('videos'),
  source: sourceValidator,
  sourceId: v.string(),
  title: v.string(),
  channel: v.string(),
  category: categoryValidator,
  language: v.string(),
  recordedOn: v.union(v.string(), v.null()),
  minutes: v.union(v.number(), v.null()),
  summary: v.union(v.string(), v.null()),
  thumbnailUrl: v.union(v.string(), v.null()),
  rulesetTags: v.array(videoRulesetTagValidator),
  factionTags: v.array(videoFactionTagValidator),
  /* The tags by name alone, for pages opened before the tags above existed (1 January 2027); they can go in a later release. */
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

async function card(tags: VideoTagReader, video: Doc<'videos'>) {
  const [rulesetTags, factionTags] = await Promise.all([tags.rulesets(video.rulesets), tags.factions(video.factions)]);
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
    rulesetTags,
    factionTags,
    rulesets: rulesetTags.map(({ name }) => name),
    factions: factionTags.map(({ name }) => name),
    addedAt: video.created_at,
    review: reviewOf(video),
  };
}

/* A video row in the order its card would sort by, so a shelf reads the tags of only the videos it shows. */
const byRowRecording = (first: Doc<'videos'>, second: Doc<'videos'>) => byLatestRecording(dated(first), dated(second));
const dated = (video: Doc<'videos'>) => ({ recordedOn: video.recorded_on ?? null, addedAt: video.created_at });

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

/** The videos page: the most recently recorded video, then the latest recordings of every category with how many each holds. */
export const shelves = publicQuery({
  args: {},
  returns: v.object({
    featured: v.union(videoCardValidator, v.null()),
    shelves: v.array(
      v.object({
        category: categoryValidator,
        total: v.number(),
        more: v.boolean(),
        videos: v.array(videoCardValidator),
      })
    ),
  }),
  handler: async (ctx) => {
    const tags = videoTagReader(ctx);
    const lists = await Promise.all(
      VIDEO_CATEGORIES.map(async (category) => {
        const rows = await newestIn(ctx, category, CATEGORY_PAGE_SIZE + 1);
        const more = rows.length > CATEGORY_PAGE_SIZE;
        const shown = rows.slice(0, CATEGORY_PAGE_SIZE).sort(byRowRecording).slice(0, SHELF_SIZE);
        return {
          category,
          total: Math.min(rows.length, CATEGORY_PAGE_SIZE),
          more,
          videos: await Promise.all(shown.map((video) => card(tags, video))),
        };
      })
    );
    const [featured = null] = lists.flatMap(({ videos }) => videos.slice(0, 1)).sort(byLatestRecording);
    return { featured, shelves: lists };
  },
});

/**
 * One category, the latest additions first;
 * the page narrows and orders it itself.
 * `more` says older videos exist past the page's size, so the page can say it is not showing them all.
 */
export const category = publicQuery({
  args: { category: categoryValidator },
  returns: v.object({ videos: v.array(videoCardValidator), more: v.boolean() }),
  handler: async (ctx, args) => {
    const rows = await newestIn(ctx, args.category, CATEGORY_PAGE_SIZE + 1);
    const tags = videoTagReader(ctx);
    const videos = await Promise.all(rows.slice(0, CATEGORY_PAGE_SIZE).map((video) => card(tags, video)));
    return { videos, more: rows.length > CATEGORY_PAGE_SIZE };
  },
});

const posterValidator = v.union(v.object({ slug: v.string(), username: v.union(v.string(), v.null()) }), v.null());

type Suggested = { kind: (typeof VIDEO_SUGGESTION_KINDS)[number]; value: string };

/* A suggestion as the page names it, or null when its Faction or Ruleset is gone. */
async function suggestedTag(tags: VideoTagReader, { kind, value }: Suggested) {
  if (kind === 'language') {
    return { id: value, name: value };
  }
  const [tag = null] = kind === 'ruleset' ? await tags.rulesets([value]) : await tags.factions([value]);
  return tag;
}

/** One video's page: the video, who posted it, what viewers suggested and have not had answered, and more of its kind. */
export const watch = publicQuery({
  args: { sourceId: v.string() },
  returns: v.union(
    v.object({
      video: videoCardValidator,
      postedBy: posterValidator,
      /* `value` is what the page says; `id` is the tag it stands for, which a picker marks as already there. */
      suggested: v.array(v.object({ kind: suggestionKindValidator, value: v.string(), id: v.string() })),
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
    const tags = videoTagReader(ctx);
    const named = await Promise.all(suggestions.map((row) => suggestedTag(tags, row)));
    const others = siblings.filter((row) => row._id !== video._id).slice(0, MORE_SIZE);
    return {
      video: await card(tags, video),
      postedBy: poster ? { slug: poster.slug, username: poster.username } : null,
      suggested: suggestions.flatMap(({ kind }, nth) => {
        const tag = named[nth];
        return tag ? [{ kind, value: tag.name, id: tag.id }] : [];
      }),
      more: await Promise.all(others.map((row) => card(tags, row))),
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
    return flag !== null && flag.round >= (video.flag_round ?? 0);
  },
});

function refuse(message: string): never {
  throw new ConvexError(message);
}

/* The tags a post names, as they are stored: what the site does not know is left out, and no more than one video may carry. */
async function storedTags(ctx: MutationCtx, args: { rulesets: readonly string[]; factions: readonly string[] }) {
  const tags = videoTagReader(ctx);
  const [rulesets, factions] = await Promise.all([
    tags.rulesets(args.rulesets.slice(0, VIDEO_TAGS_MAX)),
    tags.factions(args.factions.slice(0, VIDEO_TAGS_MAX)),
  ]);
  return { rulesets: rulesets.map(({ id }) => id), factions: factions.map(({ id }) => id) };
}

/* A post's typed text, trimmed, or a refusal naming what is wrong with its details. */
function checkedPost(args: unknown): { title: string; channel: string; summary: string } {
  const parsed = videoPostSchema.safeParse(args);
  return parsed.success ? parsed.data : refuse(parsed.error.issues[0]?.message ?? 'Check the details.');
}

/*
 * The video already posted from this link, if any.
 * A video's address here is its source id alone, so an id may belong to one source only.
 */
async function postedAlready(ctx: MutationCtx, link: { source: string; sourceId: string }) {
  const existing = await videoBySourceId(ctx, link.sourceId);
  if (existing && existing.source !== link.source) {
    refuse('Another video already uses this address. Tell an admin.');
  }
  return existing;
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
    const existing = await postedAlready(ctx, link);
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
      ...(await storedTags(ctx, args)),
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
    const round = video.flag_round ?? 0;
    if (mine && mine.round >= round) {
      return null;
    }
    if (!(await limiter.limit(ctx, 'videoFlag', { key: userId })).ok) {
      refuse('You have flagged a lot of videos. Try again later.');
    }
    /* A flag of theirs that an admin already answered, and that still waits to be cleared, makes way for the new one. */
    if (mine) {
      await ctx.db.delete(mine._id);
    }
    await ctx.db.insert('video_flags', {
      video_id: video._id,
      flagged_by: userId,
      reason: args.reason,
      created_at: Date.now(),
      round,
    });
    await ctx.db.patch(video._id, { open_flags: video.open_flags + 1, flag_version: (video.flag_version ?? 0) + 1 });
    if (video.open_flags === 0) {
      await ctx.scheduler.runAfter(0, internal.videoAlerts.flagged, {});
    }
    return null;
  },
});

/* A viewer's turn: one suggested value, or one batch of picks, counts once for each value it adds. */
type Turn = {
  ctx: MutationCtx;
  userId: Id<'users'>;
  video: Doc<'videos'>;
  /* The suggestions already waiting on the video. */
  open: Doc<'video_suggestions'>[];
};

async function spendSuggestion({ ctx, userId }: Turn) {
  if (!(await limiter.limit(ctx, 'videoSuggestion', { key: userId })).ok) {
    refuse('That is enough suggestions for one day.');
  }
}

function requireRoom(waiting: number) {
  if (waiting > OPEN_SUGGESTIONS_PER_VIDEO) {
    refuse('This video has enough suggestions waiting for an admin.');
  }
}

async function addSuggestion({ ctx, userId, video }: Turn, { kind, value }: Suggested) {
  await ctx.db.insert('video_suggestions', {
    video_id: video._id,
    kind,
    value,
    suggested_by: userId,
    created_at: Date.now(),
  });
}

/* A video has one language, so a suggestion replaces the open one, and naming the video's own language only takes the open one back. */
async function suggestLanguage(turn: Turn, language: string) {
  if (!isVideoLanguage(language)) {
    refuse('Pick a value from the list.');
  }
  const replaced = turn.open.filter((row) => row.kind === 'language');
  const own = turn.video.language === language;
  if (own ? replaced.length === 0 : replaced.some((row) => row.value === language)) {
    return;
  }
  /* The one this replaces makes room for it. */
  requireRoom(turn.open.length - replaced.length + 1);
  await spendSuggestion(turn);
  await Promise.all(replaced.map((row) => turn.ctx.db.delete(row._id)));
  if (!own) {
    await addSuggestion(turn, { kind: 'language', value: language });
  }
}

/* Adds the picked factions or Rulesets the video does not carry and nobody has suggested yet. */
async function suggestTags(turn: Turn, kind: 'ruleset' | 'faction', values: readonly string[]) {
  const tags = videoTagReader(turn.ctx);
  const read = kind === 'ruleset' ? tags.rulesets : tags.factions;
  const ids = async (stored: readonly string[]) => (await read(stored)).map(({ id }) => id);
  const carried = kind === 'ruleset' ? turn.video.rulesets : turn.video.factions;
  const waiting = turn.open.filter((row) => row.kind === kind).map((row) => row.value);
  const picked = await ids(values);
  if (picked.length === 0) {
    refuse('Pick a value from the list.');
  }
  const known = await ids([...carried, ...waiting]);
  const added = picked.filter((id) => !known.includes(id));
  requireRoom(added.length === 0 ? 0 : turn.open.length + added.length);
  for (const value of added) {
    await spendSuggestion(turn);
    await addSuggestion(turn, { kind, value });
  }
}

/**
 * Suggests details for a video: they show at once, marked, until an admin accepts or declines each.
 * Factions and Rulesets may come several at a time, and either all of them are saved or none.
 */
export const suggest = mutation({
  args: {
    videoId: v.id('videos'),
    kind: suggestionKindValidator,
    value: v.union(v.string(), v.array(v.string())),
  },
  returns: v.null(),
  handler: async (ctx, { videoId, kind, value }) => {
    const userId = await requireAuthUserId(ctx);
    const values = typeof value === 'string' ? [value] : value;
    if (values.length === 0 || values.length > VIDEO_TAGS_MAX) {
      refuse(`Pick between 1 and ${VIDEO_TAGS_MAX}.`);
    }
    const video = (await ctx.db.get('videos', videoId)) ?? refuse('This video is no longer here.');
    const open = await ctx.db
      .query('video_suggestions')
      .withIndex('by_video_created', (q) => q.eq('video_id', video._id))
      .take(OPEN_SUGGESTIONS_PER_VIDEO);
    const turn = { ctx, userId, video, open };
    await (kind === 'language' ? suggestLanguage(turn, values[0]) : suggestTags(turn, kind, values));
    return null;
  },
});

/*
 * Which reasons a video is flagged for now: one small read per reason, so the answer is whole however many flags there are.
 * A flag an admin already answered, still waiting to be cleared, gives no reason.
 */
async function flagReasons(ctx: QueryCtx, video: Doc<'videos'>): Promise<string[]> {
  const round = video.flag_round ?? 0;
  const found = await Promise.all(
    VIDEO_FLAG_REASONS.map((reason) =>
      ctx.db
        .query('video_flags')
        .withIndex('by_video_reason_round', (q) => q.eq('video_id', video._id).eq('reason', reason).gte('round', round))
        .first()
    )
  );
  return VIDEO_FLAG_REASONS.filter((_, nth) => found[nth] !== null);
}

/* The starter videos that pass the checks a post gets, with their text trimmed as a post's is. */
const VALID_STARTER_VIDEOS = STARTER_VIDEOS.flatMap((video) => {
  const parsed = videoPostSchema.safeParse({ ...video, summary: video.note });
  return parsed.success ? [{ ...video, ...parsed.data }] : [];
});

/*
 * The starter videos not on the site yet: one small read per video, and the list is short.
 * A broken entry is never counted, so it cannot keep the review page asking for it.
 */
async function missingStarterVideos(ctx: QueryCtx | MutationCtx) {
  const found = await Promise.all(VALID_STARTER_VIDEOS.map((video) => videoBySourceId(ctx, video.sourceId)));
  return VALID_STARTER_VIDEOS.filter((_, nth) => found[nth] === null);
}

/* How far apart the starter videos' pictures are copied, so adding them all does not ask for every picture at once. */
const STARTER_PICTURE_GAP_MS = 2000;

/** An admin adds every starter video the site does not have yet, as their own posts, so none waits for review. */
export const addStarterVideos = mutation({
  args: {},
  returns: v.object({ added: v.number() }),
  handler: async (ctx) => {
    const userId = await requireAdminUserId(ctx);
    const now = Date.now();
    const missing = await missingStarterVideos(ctx);
    for (const [nth, video] of missing.entries()) {
      const videoId = await ctx.db.insert('videos', {
        source: video.source,
        source_id: video.sourceId,
        title: video.title,
        channel: video.channel,
        category: video.category,
        language: video.language,
        ...optionalDetails(video, video.summary),
        ...(await storedTags(ctx, video)),
        posted_by: userId,
        /* A millisecond apart, in the list's order, so the newest-first pages keep that order. */
        created_at: now - nth,
        reviewed_at: now,
        open_flags: 0,
      });
      if (video.source === 'youtube') {
        await ctx.scheduler.runAfter(nth * STARTER_PICTURE_GAP_MS, internal.videoThumbnails.copy, { videoId });
      }
    }
    return { added: missing.length };
  },
});

const queueVideoValidator = v.object({ video: videoCardValidator, postedBy: posterValidator, seen: v.number() });

/** The admin's page: flagged videos with their reasons, videos nobody has reviewed, and suggested details. */
export const reviewQueue = adminQuery({
  args: {},
  returns: v.object({
    flagged: v.array(
      v.object({
        video: videoCardValidator,
        postedBy: posterValidator,
        reasons: v.array(v.string()),
        seen: v.number(),
      })
    ),
    fresh: v.array(queueVideoValidator),
    starter: v.number(),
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
    const tags = videoTagReader(ctx);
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
        .withIndex('by_reviewed_flags_created', (q) => q.eq('reviewed_at', undefined).eq('open_flags', 0))
        .order('desc')
        .take(QUEUE_SIZE),
      ctx.db.query('video_suggestions').withIndex('by_created').take(QUEUE_SIZE),
    ]);
    const flagged = await Promise.all(
      flaggedRows.map(async (video) => {
        return {
          video: await card(tags, video),
          postedBy: await poster(video.posted_by),
          reasons: await flagReasons(ctx, video),
          seen: video.flag_version ?? 0,
        };
      })
    );
    const fresh = await Promise.all(
      freshRows.map(async (video) => ({
        video: await card(tags, video),
        postedBy: await poster(video.posted_by),
        seen: video.flag_version ?? 0,
      }))
    );
    const suggestions = await Promise.all(
      suggestionRows.map(async (row) => {
        const video = await ctx.db.get('videos', row.video_id);
        return video
          ? {
              id: row._id,
              kind: row.kind,
              value: (await suggestedTag(tags, row))?.name ?? 'No longer on the site',
              suggestedBy: await poster(row.suggested_by),
              video: await card(tags, video),
            }
          : null;
      })
    );
    const starter = (await missingStarterVideos(ctx)).length;
    return { flagged, fresh, starter, suggestions: suggestions.filter((row) => row !== null) };
  },
});

/*
 * Every flag on a video up to a round: a flag left behind would keep its author from ever flagging the video again.
 * One mutation clears a batch, and a video with more hands the rest to the next run, so no number of flags can make the answer fail.
 * A flag made after the admin's answer belongs to a later round, so the next run leaves it alone.
 */
async function clearFlags(ctx: MutationCtx, videoId: Id<'videos'>, round: number) {
  /* Read through the round, so later flags are never touched, however many there are. */
  const rows = await ctx.db
    .query('video_flags')
    .withIndex('by_video_round', (q) => q.eq('video_id', videoId).lte('round', round))
    .take(FLAG_BATCH);
  for (const row of rows) {
    await ctx.db.delete(row._id);
  }
  if (rows.length === FLAG_BATCH) {
    await ctx.scheduler.runAfter(0, internal.videos.clearOlderFlags, { videoId, round });
  }
}

/** Carries on clearing a video's answered flags where the last batch stopped. */
export const clearOlderFlags = internalMutation({
  args: { videoId: v.id('videos'), round: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await clearFlags(ctx, args.videoId, args.round);
    return null;
  },
});

/**
 * An admin keeps a video: it counts as reviewed and its flags are answered.
 * `seen` is the flag version the admin's page showed, so flags that changed since are never answered unseen.
 */
export const keep = mutation({
  args: { videoId: v.id('videos'), seen: v.number() },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const video = await ctx.db.get('videos', args.videoId);
    if (video) {
      const version = video.flag_version ?? 0;
      if (args.seen !== version) {
        refuse('This video was flagged again since you looked. Check its flags, then answer.');
      }
      const round = video.flag_round ?? 0;
      await clearFlags(ctx, video._id, round);
      await ctx.db.patch(video._id, {
        reviewed_at: video.reviewed_at ?? Date.now(),
        open_flags: 0,
        flag_round: round + 1,
        flag_version: version + 1,
      });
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
    /* The video goes, so no later round can come. */
    await clearFlags(ctx, video._id, Number.MAX_SAFE_INTEGER);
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

/** Says whether a later try of the flag email may be scheduled: one at a time, however many flags asked. */
export const admitAlertRetry = internalMutation({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => (await limiter.limit(ctx, 'videoAlertRetry')).ok,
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
