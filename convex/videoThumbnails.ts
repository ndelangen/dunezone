import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';

/* YouTube's own pictures of a video, sharpest first: the larger ones are missing for some videos, the last never is. */
const SIZES = ['maxresdefault', 'sddefault', 'hqdefault', 'mqdefault'];

/**
 * Copies a posted YouTube video's picture to our own storage, so the videos pages never ask YouTube for anything before a reader presses play.
 * The image Worker fetches, encodes and stores it, and its callback writes the address onto the video;
 * until then, and if every size fails, the pages draw a plain frame.
 * A failure is logged and dropped: the video itself is already posted.
 */
export const copy = internalAction({
  args: { videoId: v.id('videos') },
  returns: v.null(),
  handler: async (ctx, args) => {
    let baseUrl: string;
    try {
      baseUrl = ingestBaseUrl();
    } catch {
      /* A deployment without image storage shows plain frames. */
      return null;
    }
    for (const size of SIZES) {
      /*
       * Asked again before every size.
       * A video removed meanwhile needs no picture, and one whose picture did arrive, though the answer was lost on the way back, keeps it.
       */
      const sourceId: string | null = await ctx.runQuery(internal.videos.thumbnailSource, { videoId: args.videoId });
      if (sourceId === null) {
        return null;
      }
      const source = `https://i.ytimg.com/vi/${sourceId}/${size}.jpg`;
      const { token } = await ctx.runMutation(internal.ingestTokens.mint, {
        capability: { kind: 'video_thumbnail', video_id: args.videoId },
        source_url: source,
      });
      try {
        await ingestWithToken(baseUrl, source, token);
        return null;
      } catch {
        console.warn(JSON.stringify({ event: 'video-thumbnail-size-failed', size }));
      }
    }
    return null;
  },
});
