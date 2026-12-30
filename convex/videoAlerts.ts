import { v } from 'convex/values';

import { internalAction } from './_generated/server';

/* The route on the game Worker that emails the admin inbox; see `handleVideoAlert` in workers/game/alerts.ts. */
const VIDEO_ALERT_PATH = '/__videos/alerts/flagged';

/**
 * Tells the admin by email that a video was flagged.
 * The Worker holds the inbox and sends the email;
 * this only knocks with the shared secret, and says nothing about the video or who flagged it.
 * Without `VIDEO_ALERT_SECRET` or a site address the alert is off and the review page is the only place a flag shows.
 * A failed knock is logged and dropped: the flag itself is already saved.
 */
export const flagged = internalAction({
  args: {},
  returns: v.null(),
  handler: async () => {
    const secret = process.env.VIDEO_ALERT_SECRET;
    const site = process.env.SITE_URL;
    if (!secret || !site) {
      return null;
    }
    try {
      const response = await fetch(new URL(VIDEO_ALERT_PATH, site), {
        method: 'POST',
        headers: { 'cf-webhook-auth': secret },
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
      await response.body?.cancel();
      if (!response.ok) {
        console.warn(JSON.stringify({ event: 'video-alert-refused', status: response.status }));
      }
    } catch (error) {
      console.warn(
        JSON.stringify({ event: 'video-alert-failed', error: error instanceof Error ? error.name : 'unknown' })
      );
    }
    return null;
  },
});
