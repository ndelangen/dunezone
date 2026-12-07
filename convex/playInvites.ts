import { zodToConvex } from 'convex-helpers/server/zod4';
import { v } from 'convex/values';

import { playDirectorySummarySchema } from '../src/shared/play/directory';
import { PLAY_GAME_ADDRESS, playInvitePreviewSchema } from '../src/shared/play/invitePreview';
import type { Id } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import { publicQuery } from './functions';
import { canonicalAccount } from './lib/accountIdentity';
import { isActiveProfile } from './lib/accountLifecycle';
import { isRealGame } from './lib/playAuthorization';

/* Ruleset and profile names have no length limit of their own; the preview's contract holds them to its limit, on a whole character. */
function clipped(value: string, limit = 160): string {
  const cut = value.slice(0, limit);
  return /[\uD800-\uDBFF]$/.test(cut) ? cut.slice(0, -1) : cut;
}

/* Only games still gathering players or under way invite anyone; a finished or discarded game previews as the lobby. */
const INVITING_STAGES = new Set(['drafting', 'swapping', 'setup', 'play']);

async function hostName(ctx: QueryCtx, creatorId: Id<'users'> | undefined) {
  const account = creatorId ? await canonicalAccount(ctx, creatorId) : null;
  const profile = account
    ? await ctx.db
        .query('profiles')
        .withIndex('by_user_id', (q) => q.eq('user_id', account._id))
        .unique()
    : null;
  return profile && isActiveProfile(profile) && profile.username ? clipped(profile.username) : null;
}

/** The ready, real, unbanned game at an address, with its published summary, while it still invites anyone. */
async function invitingGame(ctx: QueryCtx, address: string) {
  const slug = address.toLowerCase();
  if (!PLAY_GAME_ADDRESS.test(slug)) {
    return null;
  }
  const game = await ctx.db
    .query('play_games')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique();
  const admits = game && game.state === 'ready' && !game.ban_operation_id && isRealGame(game);
  const summary = admits ? playDirectorySummarySchema.safeParse(game.directory) : null;
  return summary?.success && INVITING_STAGES.has(summary.data.stage) ? { game: game!, summary: summary.data } : null;
}

/**
 * What a game's invite link shows in a link preview, for anyone holding the address (src/shared/play/invitePreview.ts).
 * The same for every caller, so the publisher worker reads it without a session and Convex caches one answer per game.
 */
export const preview = publicQuery({
  args: { address: v.string() },
  returns: zodToConvex(playInvitePreviewSchema),
  handler: async (ctx, { address }) => {
    const inviting = await invitingGame(ctx, address);
    if (!inviting) {
      return null;
    }
    const { game, summary } = inviting;
    const ruleset = game.ruleset_id ? await ctx.db.get('rulesets', game.ruleset_id) : null;
    return {
      name: clipped(game.name),
      rulesetName: ruleset ? clipped(ruleset.name) : null,
      host: await hostName(ctx, game.creator_actor_id ?? game.creator_id),
      seatCount: summary.seatCount,
      seats: summary.seats.slice(0, summary.seatCount).map(({ faction }) => ({ faction })),
    };
  },
});
