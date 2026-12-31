import { v } from 'convex/values';

import {
  FEEDBACK_ISSUE_PATH,
  feedbackIssueAnswerSchema,
  feedbackIssueRequestSchema,
} from '../src/shared/play/feedbackIssue';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { internalMutation, mutation } from './functions';
import { playCredential, playCredentialDigest } from './lib/playAuthorization';
import { feedbackKindValidator } from './lib/playFeedbackKind';
import { playServiceOrigin } from './lib/playService';

const MINUTE = 60_000;

/* How long to wait before each further try: a release or a GitHub outage is over well within the last one. */
const RETRY_DELAYS_MS = [2 * MINUTE, 15 * MINUTE, 120 * MINUTE, 720 * MINUTE];

/* The Worker reads the message, asks GitHub for a token, looks for an earlier issue and opens one, each with its own shorter limit. */
const REQUEST_TIMEOUT_MS = 90_000;

/* Asks the Worker for the issue once: its address, or null when none was confirmed. */
async function requestIssue(feedbackId: string, claim: string): Promise<string | null> {
  try {
    const response = await fetch(`${playServiceOrigin()}${FEEDBACK_ISSUE_PATH}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feedbackId, claim }),
      redirect: 'error',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) {
      await response.body?.cancel();
      console.warn(JSON.stringify({ event: 'feedback-issue-not-opened', status: response.status }));
      return null;
    }
    return feedbackIssueAnswerSchema.parse(await response.json()).issueUrl;
  } catch (error) {
    const name = error instanceof Error ? error.name : 'unknown';
    console.warn(JSON.stringify({ event: 'feedback-issue-failed', error: name }));
    return null;
  }
}

/**
 * Opens the public GitHub issue for one feedback message.
 * Only the game Worker holds the GitHub App's key, so this asks the Worker, which reads the message back with a one-time claim;
 * no shared secret is involved.
 * A try without a confirmed issue is repeated a bounded number of times.
 * The Worker looks for an earlier issue first, so a lost answer does not become a second issue.
 */
export const open = internalAction({
  args: { feedbackId: v.id('play_feedback'), attempt: v.optional(v.number()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const claim = playCredential();
    const wanted = await ctx.runMutation(internal.playFeedbackIssues.prepare, {
      feedbackId: args.feedbackId,
      claimDigest: await playCredentialDigest(claim),
      attempt: args.attempt ?? 0,
    });
    const issueUrl = wanted ? await requestIssue(args.feedbackId, claim) : null;
    if (issueUrl) {
      await ctx.runMutation(internal.playFeedbackIssues.settle, { feedbackId: args.feedbackId, issueUrl });
    }
    return null;
  },
});

/**
 * Stores the claim the Worker will present, and books the next try before this one starts, so a try that dies halfway is still followed by another.
 * False when the message is gone or already has its issue, which also ends the tries.
 */
export const prepare = internalMutation({
  args: { feedbackId: v.id('play_feedback'), claimDigest: v.string(), attempt: v.number() },
  returns: v.boolean(),
  handler: async (ctx, args) => {
    const feedback = await ctx.db.get('play_feedback', args.feedbackId);
    if (!feedback || feedback.issue_url) {
      return false;
    }
    await ctx.db.patch('play_feedback', feedback._id, { issue_claim: args.claimDigest });
    const delay = RETRY_DELAYS_MS[args.attempt];
    if (delay !== undefined) {
      await ctx.scheduler.runAfter(delay, internal.playFeedbackIssues.open, {
        feedbackId: feedback._id,
        attempt: args.attempt + 1,
      });
    }
    return true;
  },
});

/**
 * Hands the game Worker one message to publish, without saying who sent it.
 * The claim works once, so nobody can replay the request to the Worker into another issue.
 */
export const take = mutation({
  args: { feedbackId: v.string(), claim: v.string() },
  returns: v.union(v.object({ kind: feedbackKindValidator, text: v.string(), sentAt: v.number() }), v.null()),
  handler: async (ctx, args) => {
    const request = feedbackIssueRequestSchema.safeParse(args);
    const id = request.success ? ctx.db.normalizeId('play_feedback', request.data.feedbackId) : null;
    const feedback = id ? await ctx.db.get('play_feedback', id) : null;
    if (!feedback?.issue_claim || feedback.issue_claim !== (await playCredentialDigest(args.claim))) {
      return null;
    }
    await ctx.db.patch('play_feedback', feedback._id, { issue_claim: undefined });
    return { kind: feedback.kind, text: feedback.text, sentAt: feedback.created_at };
  },
});

/** Remembers the issue, so the admin's list links to it and no further try opens another. */
export const settle = internalMutation({
  args: { feedbackId: v.id('play_feedback'), issueUrl: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (await ctx.db.get('play_feedback', args.feedbackId)) {
      await ctx.db.patch('play_feedback', args.feedbackId, { issue_url: args.issueUrl, issue_claim: undefined });
    }
    return null;
  },
});
