import { v } from 'convex/values';

import { playExportRequestSchema } from '../src/shared/play/admission';
import { internal } from './_generated/api';
import { internalAction, internalQuery } from './_generated/server';
import { readPlayService } from './lib/playService';

/** The credential a game room trusts Convex with; only the export below reads it. */
export const exportCredentials = internalQuery({
  args: { gameId: v.id('play_games') },
  returns: v.union(v.object({ gameId: v.id('play_games'), secret: v.string() }), v.null()),
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    return game ? { gameId: game._id, secret: game.secret } : null;
  },
});

/**
 * An operator's export of one game, the same scrubbed copy a bug report saves: state, game and audit logs, and conversations.
 * Internal, so only someone holding the deployment's admin access can run it, with `npx convex run playAdmin:exportGame`.
 * It reads the room and changes nothing;
 * the answer is the export's JSON text, or null when the game or its room has none.
 */
export const exportGame = internalAction({
  args: { gameId: v.id('play_games') },
  returns: v.union(v.string(), v.null()),
  handler: async (ctx, args): Promise<string | null> => {
    const credentials = await ctx.runQuery(internal.playAdmin.exportCredentials, args);
    if (!credentials) {
      return null;
    }
    return await readPlayService(credentials.gameId, 'export', playExportRequestSchema.parse(credentials));
  },
});
