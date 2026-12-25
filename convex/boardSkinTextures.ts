import { DAY, HOUR, RateLimiter } from '@convex-dev/rate-limiter';
import { zodToConvex } from 'convex-helpers/server/zod4';
import { paginationOptsValidator } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import type { CustomSkin } from '../src/shared/boards/skins/customSkin';
import { boardSkinTextureSchema } from '../src/shared/boards/skinTexture';
import type { BoardSkinTexture } from '../src/shared/boards/skinTexture';
import { boardSkinTextureSourceUrlSchema, matchUserImagePath } from '../src/shared/user-images/contract';
import { components, internal } from './_generated/api';
import { action, internalQuery } from './_generated/server';
import { internalMutation } from './functions';
import { requireAuthUserId } from './lib/policy';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';
import type { QueryCtx } from './types';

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

/** How long a staged texture waits for a skin to adopt it before it counts as abandoned: far past any editing session. */
export const UNADOPTED_TEXTURE_AGE_MS = 7 * DAY;

/* Every skin is read to learn which images are adopted; past this many the sweep refuses rather than judge from a partial list. */
const ADOPTION_SCAN_LIMIT = 2000;

/** The stored image keys some skin uses, soft-deleted skins included, since undeleting one brings its textures back. */
async function adoptedTextureKeys(ctx: QueryCtx): Promise<Set<string>> {
  const skins = await ctx.db
    .query('assets')
    .withIndex('by_type_deleted', (q) => q.eq('type', 'skin'))
    .take(ADOPTION_SCAN_LIMIT + 1);
  if (skins.length > ADOPTION_SCAN_LIMIT) {
    throw new Error('Too many board skins to tell which staged textures are adopted');
  }
  const keys = new Set<string>();
  for (const skin of skins) {
    for (const texture of Object.values((skin.data as CustomSkin).textures)) {
      const key = texture && matchUserImagePath(new URL(texture.url).pathname);
      if (key) {
        keys.add(key);
      }
    }
  }
  return keys;
}

/**
 * One page of staged textures no skin adopted, older than UNADOPTED_TEXTURE_AGE_MS: the ledger tombstones whose bucket objects nothing points at.
 * This is the reclaim rule only.
 * Nothing deletes a user image from the bucket yet, and the tombstone is the one record of what to delete, so the pass that removes the objects is the pass that may remove these rows.
 * Keys are content hashes, so that pass must still confirm no other document holds the same key before it deletes the object.
 * `now` comes from the caller because a query must not read the clock.
 */
export const unadoptedTextures = internalQuery({
  args: { now: v.number(), paginationOpts: paginationOptsValidator },
  returns: v.object({
    page: v.array(v.object({ token_id: v.string(), r2_keys: v.array(v.string()) })),
    continueCursor: v.string(),
    isDone: v.boolean(),
  }),
  handler: async (ctx, args) => {
    const adopted = await adoptedTextureKeys(ctx);
    const result = await ctx.db
      .query('user_image_ingest_tokens')
      .withIndex('by_creation_time', (q) => q.lt('_creationTime', args.now - UNADOPTED_TEXTURE_AGE_MS))
      .paginate(args.paginationOpts);
    return {
      page: result.page.flatMap((row) =>
        row.capability.kind === 'board_skin_texture' &&
        row.consumed &&
        row.r2_keys?.length &&
        !row.r2_keys.some((key) => adopted.has(key))
          ? [{ token_id: row.token_id, r2_keys: row.r2_keys }]
          : []
      ),
      continueCursor: result.continueCursor,
      isDone: result.isDone,
    };
  },
});
