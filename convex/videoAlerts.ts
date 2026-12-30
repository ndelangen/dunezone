import { v } from 'convex/values';

import { internal } from './_generated/api';
import type { ActionCtx } from './_generated/server';
import { internalAction } from './_generated/server';

/* The route on the game Worker that emails the admin inbox; see `handleVideoAlert` in workers/game/alerts.ts. */
const VIDEO_ALERT_PATH = '/__play/alerts/video-flagged';

/* The Worker emails at most once per ten minutes; a knock inside that quiet interval is tried again after it, a bounded number of times. */
const RETRY_MS = 11 * 60_000;
const MAX_ATTEMPTS = 6;

/* Knocks on the Worker once, and says whether it answered that the email went out. */
async function knock(site: string, secret: string, attempt: number): Promise<boolean> {
  try {
    const response = await fetch(new URL(VIDEO_ALERT_PATH, site), {
      method: 'POST',
      headers: { 'cf-webhook-auth': secret },
      redirect: 'error',
      signal: AbortSignal.timeout(10_000),
    });
    await response.body?.cancel();
    if (response.status !== 202) {
      console.warn(JSON.stringify({ event: 'video-alert-not-sent', status: response.status, attempt }));
    }
    return response.status === 202;
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown';
    console.warn(JSON.stringify({ event: 'video-alert-failed', error: name, attempt }));
    return false;
  }
}

/*
 * Schedules the next try, while tries are left.
 * Flags that arrive together share one later try, so they end in one more email rather than one each.
 */
async function tryLater(ctx: ActionCtx, attempt: number) {
  if (attempt >= MAX_ATTEMPTS) {
    return;
  }
  if (await ctx.runMutation(internal.videos.admitAlertRetry, {})) {
    await ctx.scheduler.runAfter(RETRY_MS, internal.videoAlerts.flagged, { attempt });
  }
}

/**
 * Tells the admin by email that a video was flagged.
 * The Worker holds the inbox and sends the email;
 * this only knocks with the shared secret, and says nothing about the video or who flagged it.
 * Without `VIDEO_ALERT_SECRET` or a site address the alert is off and the review page is the only place a flag shows.
 * A knock the Worker did not turn into an email (it was inside the quiet interval, refused, or unreachable) is tried again later, as long as some video is still flagged, so a flag that arrives just after another one is not left without any email.
 */
export const flagged = internalAction({
  args: { attempt: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const secret = process.env.VIDEO_ALERT_SECRET;
    const site = process.env.SITE_URL;
    const attempt = args.attempt ?? 0;
    if (!secret || !site) {
      return null;
    }
    /* A later try is only worth it while some video is still flagged. */
    const wanted = attempt === 0 || (await ctx.runQuery(internal.videos.anyFlagged, {}));
    if (!wanted) {
      return null;
    }
    const sent = await knock(site, secret, attempt);
    if (!sent) {
      await tryLater(ctx, attempt + 1);
    }
    return null;
  },
});
