import { v } from 'convex/values';

import { VIDEO_TITLE_MAX } from '../src/shared/videos/videos';
import { internal } from './_generated/api';
import { action } from './_generated/server';

const YOUTUBE_ID = /^[\w-]{11}$/;

/* The title and channel in YouTube's answer, or nothing when it is not shaped like one. */
function named(found: unknown): { title: string; channel: string } | null {
  const { title, author_name: channel } = (found ?? {}) as { title?: unknown; author_name?: unknown };
  return typeof title === 'string' && typeof channel === 'string'
    ? { title: title.slice(0, VIDEO_TITLE_MAX), channel: channel.slice(0, VIDEO_TITLE_MAX) }
    : null;
}

/* Asks YouTube's public oEmbed address about one video. */
async function askYouTube(sourceId: string): Promise<{ title: string; channel: string } | null> {
  const watch = encodeURIComponent(`https://www.youtube.com/watch?v=${sourceId}`);
  const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${watch}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    return null;
  }
  return named(await response.json());
}

/**
 * Reads a YouTube video's title and channel from YouTube's public lookup, for the form that posts a video.
 * Null when YouTube does not know the video or cannot be reached, and for anyone signed out, banned or past their lookup budget;
 * the form then asks for both by hand, as it always does for Twitch, which has no lookup without an account.
 */
export const youtube = action({
  args: { sourceId: v.string() },
  returns: v.union(v.object({ title: v.string(), channel: v.string() }), v.null()),
  handler: async (ctx, args) => {
    if (!YOUTUBE_ID.test(args.sourceId)) {
      return null;
    }
    const admitted: boolean = await ctx.runMutation(internal.videos.admitLookup, {}).catch(() => false);
    if (!admitted) {
      return null;
    }
    return await askYouTube(args.sourceId).catch(() => null);
  },
});
