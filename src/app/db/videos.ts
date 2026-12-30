import type { VideoCategory, VideoSuggestionKind } from '@shared/videos/videos';
import type { FunctionReturnType } from 'convex/server';

import { toLiveQueryResult, useLiveMutation, useLiveQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';
import type { Id } from '../../../convex/_generated/dataModel';

/** A video as every page draws it: where it plays, what it is about, and whether an admin has looked. */
export type Video = NonNullable<FunctionReturnType<typeof api.videos.watch>>['video'];
export type VideoPage = NonNullable<FunctionReturnType<typeof api.videos.watch>>;
export type VideoPoster = VideoPage['postedBy'];
export type VideoReviewQueue = FunctionReturnType<typeof api.videos.reviewQueue>;

/** The videos page: the newest video and a shelf per category. */
export function useVideoShelves() {
  return toLiveQueryResult(useLiveQuery(api.videos.shelves, {}));
}

/** One category whole, newest first. */
export function useVideoCategory(category: VideoCategory) {
  return toLiveQueryResult(useLiveQuery(api.videos.category, { category }));
}

/** One video's page, or null when no video has that id. */
export function useVideoPage(sourceId: string) {
  return toLiveQueryResult(useLiveQuery(api.videos.watch, { sourceId }));
}

/** Whether the viewer has an open flag on this video; false while it loads and when signed out. */
export function useViewerFlaggedVideo(sourceId: string): boolean {
  return useLiveQuery(api.videos.viewerFlagged, { sourceId }) === true;
}

/** The admin's review page. Mount it only for an admin: the query refuses everyone else. */
export function useVideoReviewQueue() {
  return toLiveQueryResult(useLiveQuery(api.videos.reviewQueue, {}));
}

export type PostVideoInput = {
  link: string;
  title: string;
  channel: string;
  category: VideoCategory;
  language: string;
  recordedOn: string | null;
  minutes: number | null;
  rulesets: string[];
  factions: string[];
  summary: string;
};

export function usePostVideo() {
  return useLiveMutation<PostVideoInput, { sourceId: string; existed: boolean }>(api.videos.post);
}

export function useFlagVideo() {
  return useLiveMutation<{ videoId: Id<'videos'>; reason: string }, null>(api.videos.flag);
}

export function useSuggestVideoDetail() {
  return useLiveMutation<{ videoId: Id<'videos'>; kind: VideoSuggestionKind; value: string }, null>(
    api.videos.suggest
  );
}

export function useKeepVideo() {
  return useLiveMutation<{ videoId: Id<'videos'> }, null>(api.videos.keep);
}

export function useRemoveVideo() {
  return useLiveMutation<{ videoId: Id<'videos'> }, null>(api.videos.remove);
}

export function useAnswerVideoSuggestion() {
  return useLiveMutation<{ suggestionId: Id<'video_suggestions'>; accept: boolean }, null>(
    api.videos.answerSuggestion
  );
}

/** The sentence a refused video action gave, or a plain fallback: the backend refuses in words meant for the person. */
export function videoRefusal(error: unknown): string {
  const data = typeof error === 'object' && error !== null && 'data' in error ? error.data : null;
  return typeof data === 'string' ? data : 'That did not work. Try again in a moment.';
}

type OEmbed = { title?: unknown; author_name?: unknown };

/**
 * Reads a YouTube video's title and channel from YouTube's public oEmbed address, straight from the browser.
 * Null when YouTube does not know the video or cannot be reached; the form then asks for both by hand.
 * Twitch has no such address without an account, so its recordings are always typed in.
 */
export async function lookUpYouTubeVideo(sourceId: string, signal?: AbortSignal) {
  try {
    const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${sourceId}`);
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, { signal });
    if (!response.ok) {
      return null;
    }
    const found = (await response.json()) as OEmbed;
    return typeof found.title === 'string' && typeof found.author_name === 'string'
      ? { title: found.title, channel: found.author_name }
      : null;
  } catch {
    return null;
  }
}
