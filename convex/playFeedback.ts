import { DAY, RateLimiter } from '@convex-dev/rate-limiter';
import { paginationOptsValidator, paginationResultValidator } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { FEEDBACK_KINDS, FEEDBACK_MAX_LENGTH } from '../src/shared/play/feedback';
import { components } from './_generated/api';
import { adminQuery, mutation } from './functions';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummaryReader } from './lib/profileSummary';

const limiter = new RateLimiter(components.rateLimiter, {
  playFeedback: { kind: 'fixed window', rate: 20, period: DAY },
});

const kindValidator = v.union(...FEEDBACK_KINDS.map((kind) => v.literal(kind)));

/** Keeps a player's feedback for the developer. Only an admin can read it back. */
export const send = mutation({
  args: { kind: kindValidator, text: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const text = args.text.trim();
    if (text === '') {
      throw new ConvexError('Write your feedback first.');
    }
    if (text.length > FEEDBACK_MAX_LENGTH) {
      throw new ConvexError(`Keep your feedback under ${FEEDBACK_MAX_LENGTH} characters.`);
    }
    if (!(await limiter.limit(ctx, 'playFeedback', { key: userId })).ok) {
      throw new ConvexError('That is enough feedback for one day. Send the rest tomorrow.');
    }
    await ctx.db.insert('play_feedback', { kind: args.kind, text, sent_by: userId, created_at: Date.now() });
    return null;
  },
});

/** The admin's list, newest first, with who sent each one; a closed account has no name to show. */
export const list = adminQuery({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      id: v.id('play_feedback'),
      kind: kindValidator,
      text: v.string(),
      sentAt: v.number(),
      sentBy: v.union(v.object({ slug: v.string(), username: v.union(v.string(), v.null()) }), v.null()),
    })
  ),
  handler: async (ctx, args) => {
    const profile = profileSummaryReader(ctx);
    const rows = await ctx.db
      .query('play_feedback')
      .withIndex('by_created')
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
          sentBy: sender ? { slug: sender.slug, username: sender.username } : null,
        };
      })
    );
    return { ...rows, page };
  },
});

/** An admin deletes feedback that is dealt with. */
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
