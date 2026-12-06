import { ConvexError, v } from 'convex/values';

import { userImageSourceUrlSchema } from '../src/shared/user-images/contract';
import { internal } from './_generated/api';
import { action, internalQuery } from './_generated/server';
import { requireRulesetUpdate } from './lib/collaborativeAccess';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';

/**
 * The cover rehost pipeline.
 *
 * `rehost` is the only way a cover enters the system: it mints a single-use ledger token, then sends the author's URL to the Worker's ingest endpoint, which fetches it once, re-encodes it as a progressive JPEG and stores it in the user-image bucket.
 * The stored result comes back through the Worker's consuming mutation on `ingestTokens`, not through the HTTP response, which is only a completion signal for the waiting save.
 * The document then carries our delivery URL, so readers never contact the host the author chose.
 * The stored `cover` is the only cover channel;
 * the legacy `image_cover` string is retired and unset by the `ruleset_image_cover_unset_v1` migration.
 */

/** The pre-fetch gate, so an unauthorized caller is refused before the Worker spends a fetch on their URL. */
export const assertEditable = internalQuery({
  args: { id: v.id('rulesets') },
  returns: v.null(),
  handler: async (ctx, args) => {
    await requireRulesetUpdate(ctx, args.id);
    return null;
  },
});

/**
 * Rehosts one cover for the signed-in author.
 * Validation, access, config, mint and fetch run in that order, so the cheap refusals come first, no token is minted for a save that cannot proceed, and the URL is fetched at most once.
 * Access is checked once, at mint time;
 * from there the token's capability is the authorization, and the Worker's consuming mutation performs the write.
 * The await is deliberate: the save-and-wait UX is unchanged, and the response is the author's success or failure signal even though it carries no data.
 */
export const rehost = action({
  args: { id: v.id('rulesets'), source_url: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const parsedSource = userImageSourceUrlSchema.safeParse(args.source_url);
    if (!parsedSource.success) {
      throw new ConvexError(parsedSource.error.issues[0]?.message ?? 'Invalid cover image URL');
    }
    await ctx.runQuery(internal.rulesetCovers.assertEditable, { id: args.id });
    const baseUrl = ingestBaseUrl();
    const minted: { token: string } = await ctx.runMutation(internal.ingestTokens.mint, {
      capability: { kind: 'ruleset_cover', ruleset_id: args.id },
      source_url: parsedSource.data,
    });
    await ingestWithToken(baseUrl, parsedSource.data, minted.token);
    return null;
  },
});
