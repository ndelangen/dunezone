import { v } from 'convex/values';

import { VIDEO_CATEGORIES, VIDEO_SOURCES, byLatestRecording } from '../../src/shared/videos/videos';
import type { Doc } from '../_generated/dataModel';
import { videoFactionTagValidator, videoRulesetTagValidator } from './videoTags';
import type { VideoTagReader } from './videoTags';

/* A video as every page lists it: where it plays, what it is about, and whether an admin has looked. */

export const videoCategoryCardValidator = v.union(...VIDEO_CATEGORIES.map((category) => v.literal(category)));
const sourceValidator = v.union(...VIDEO_SOURCES.map((source) => v.literal(source)));

export const videoCardValidator = v.object({
  id: v.id('videos'),
  source: sourceValidator,
  sourceId: v.string(),
  title: v.string(),
  channel: v.string(),
  category: videoCategoryCardValidator,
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

/** A video as the pages list it. */
export async function videoCard(tags: VideoTagReader, video: Doc<'videos'>) {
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
export const byRowRecording = (first: Doc<'videos'>, second: Doc<'videos'>) =>
  byLatestRecording(dated(first), dated(second));
const dated = (video: Doc<'videos'>) => ({ recordedOn: video.recorded_on ?? null, addedAt: video.created_at });
