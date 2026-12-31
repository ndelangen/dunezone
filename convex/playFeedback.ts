import { DAY, RateLimiter } from '@convex-dev/rate-limiter';
import { paginationOptsValidator, paginationResultValidator } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { feedbackTextSchema } from '../src/shared/play/feedback';
import { components, internal } from './_generated/api';
import { adminQuery, mutation } from './functions';
import { feedbackKindValidator } from './lib/playFeedbackKind';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummaryReader } from './lib/profileSummary';

const limiter = new RateLimiter(components.rateLimiter, {
  playFeedback: { kind: 'fixed window', rate: 20, period: DAY },
});

/** Keeps a player's feedback for the developer and opens a public GitHub issue with its words. Only an admin can read who sent it. */
export const send = mutation({
  args: {
    kind: feedbackKindValidator,
    text: v.string(),
    /** Sent by a Panel that told the player the words become public; a page from before that keeps them private. */
    public: v.optional(v.literal(true)),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const text = feedbackTextSchema.safeParse(args.text);
    if (!text.success) {
      throw new ConvexError(text.error.issues[0]?.message ?? 'That feedback cannot be sent.');
    }
    if (!(await limiter.limit(ctx, 'playFeedback', { key: userId })).ok) {
      throw new ConvexError('That is enough feedback for one day. Send the rest tomorrow.');
    }
    const feedbackId = await ctx.db.insert('play_feedback', {
      kind: args.kind,
      text: text.data,
      sent_by: userId,
      created_at: Date.now(),
    });
    if (args.public) {
      await ctx.scheduler.runAfter(0, internal.playFeedbackIssues.open, { feedbackId });
    }
    return null;
  },
});

/** The admin's list, newest first, with who sent each one; a closed account has no name to show. */
export const list = adminQuery({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      id: v.id('play_feedback'),
      kind: feedbackKindValidator,
      text: v.string(),
      sentAt: v.number(),
      issueUrl: v.union(v.string(), v.null()),
      sentBy: v.union(v.object({ slug: v.string(), username: v.union(v.string(), v.null()) }), v.null()),
    })
  ),
  handler: async (ctx, args) => {
    const profile = profileSummaryReader(ctx);
    const rows = await ctx.db
      .query('play_feedback')
      .withIndex('by_created_at')
      .order('desc')
      .paginate(args.paginationOpts);
    const page = await Promise.all(
      rows.page.map(async (row) => {
        const sender = await profile(row.sent_by);
        return {
          id: row._id,
          kind: row.kind,
          text: row.text,
          sentAt: row.created_at,
          issueUrl: row.issue_url ?? null,
          sentBy: sender ? { slug: sender.slug, username: sender.username } : null,
        };
      })
    );
    return { ...rows, page };
  },
});

/** An admin deletes feedback that is dealt with. Its GitHub issue stays as it is. */
export const remove = mutation({
  args: { feedbackId: v.id('play_feedback') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    if (await ctx.db.get('play_feedback', args.feedbackId)) {
      await ctx.db.delete('play_feedback', args.feedbackId);
    }
    return null;
  },
});
