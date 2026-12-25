import { HOUR, RateLimiter } from '@convex-dev/rate-limiter';
import { zodToConvex } from 'convex-helpers/server/zod4';
import { ConvexError, v } from 'convex/values';

import { boardSkinTextureSchema } from '../src/shared/boards/skinTexture';
import type { BoardSkinTexture } from '../src/shared/boards/skinTexture';
import { boardSkinTextureSourceUrlSchema } from '../src/shared/user-images/contract';
import { components, internal } from './_generated/api';
import { action, internalQuery } from './_generated/server';
import { internalMutation } from './functions';
import { requireAuthUserId } from './lib/policy';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';

/*
 * Any signed-in person may stage a texture, since a new skin has no record to check edit access against.
 * Each rehost spends a Worker fetch and encode, so the budget is per account: enough to fill a skin's four slots a few times over.
 */
const limiter = new RateLimiter(components.rateLimiter, {
  boardSkinTextureRehost: { kind: 'token bucket', rate: 30, period: HOUR, capacity: 12 },
});

/** The pre-fetch gate: the signed-in creator the token is minted for, refused past their rehost budget. */
export const admitCreator = internalMutation({
  args: {},
  returns: v.id('users'),
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);
    const { ok } = await limiter.limit(ctx, 'boardSkinTextureRehost', { key: userId });
    if (!ok) {
      throw new ConvexError('Too many texture images at once; try again in a few minutes');
    }
    return userId;
  },
});

export const stagedTexture = internalQuery({
  args: { token: v.string() },
  returns: v.union(zodToConvex(boardSkinTextureSchema), v.null()),
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query('user_image_ingest_tokens')
      .withIndex('by_token_id', (q) => q.eq('token_id', args.token))
      .unique();
    return row?.consumed ? (row.board_skin_texture ?? null) : null;
  },
});

/** Rehosting stages one texture and hands it back; the skin's own save owns where it is written. */
export const rehost = action({
  args: { sourceUrl: v.string() },
  returns: zodToConvex(boardSkinTextureSchema),
  handler: async (ctx, args): Promise<BoardSkinTexture> => {
    const source = boardSkinTextureSourceUrlSchema.safeParse(args.sourceUrl);
    if (!source.success) {
      throw new ConvexError(source.error.issues[0]?.message ?? 'Invalid texture image URL');
    }
    const baseUrl = ingestBaseUrl();
    const userId = await ctx.runMutation(internal.boardSkinTextures.admitCreator, {});
    const { token } = await ctx.runMutation(internal.ingestTokens.mint, {
      capability: { kind: 'board_skin_texture', user_id: userId },
      source_url: source.data,
    });
    await ingestWithToken(baseUrl, source.data, token);
    const texture: BoardSkinTexture | null = await ctx.runQuery(internal.boardSkinTextures.stagedTexture, { token });
    if (!texture) {
      throw new ConvexError('The texture image could not be stored');
    }
    return texture;
  },
});
