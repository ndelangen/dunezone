import type { VideoCategory } from '@shared/videos/videos';
import type { FunctionArgs, FunctionReference, FunctionReturnType } from 'convex/server';

import { db } from '@db/core';
import { toLiveQueryResult, useLiveMutation, useLiveQuery } from '@app/db/core/live';

import { api } from '../../../convex/_generated/api';

/** A video as every page draws it: where it plays, what it is about, and whether an admin has looked. */
export type Video = NonNullable<FunctionReturnType<typeof api.videos.watch>>['video'];
export type VideoPage = NonNullable<FunctionReturnType<typeof api.videos.watch>>;
export type VideoFactionTag = Video['factionTags'][number];
export type VideoPoster = VideoPage['postedBy'];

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

/** A mutation hook typed from the function it calls, so the server owns both shapes. */
export function useVideoMutation<Mutation extends FunctionReference<'mutation'>>(mutation: Mutation) {
  return useLiveMutation<FunctionArgs<Mutation>, FunctionReturnType<Mutation>>(mutation);
}

export const usePostVideo = () => useVideoMutation(api.videos.post);
export const useFlagVideo = () => useVideoMutation(api.videos.flag);
export const useSuggestVideoDetail = () => useVideoMutation(api.videos.suggest);
export const useKeepVideo = () => useVideoMutation(api.videos.keep);
export const useRemoveVideo = () => useVideoMutation(api.videos.remove);
export const useAddStarterVideos = () => useVideoMutation(api.videos.addStarterVideos);
export const useAnswerVideoSuggestion = () => useVideoMutation(api.videos.answerSuggestion);

/** The sentence a refused video action gave, or a plain fallback: the backend refuses in words meant for the person. */
export function videoRefusal(error: unknown): string {
  const data = typeof error === 'object' && error !== null && 'data' in error ? error.data : null;
  return typeof data === 'string' ? data : 'That did not work. Try again in a moment.';
}

/**
 * A YouTube video's title and channel as YouTube reports them, read through the backend because the page may not call YouTube itself.
 * Null when YouTube does not know the video;
 * the form then asks for both by hand.
 */
export async function lookUpYouTubeVideo(sourceId: string) {
  return await db.action(api.videoLookup.youtube, { sourceId });
}
