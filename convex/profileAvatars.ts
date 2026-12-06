import { v } from 'convex/values';

import { userAvatarSourceUrlSchema } from '../src/shared/user-images/contract';
import { internal } from './_generated/api';
import { internalAction } from './_generated/server';
import { ingestBaseUrl, ingestWithToken } from './lib/userImageIngest';

/**
 * The avatar rehost pipeline, the ledger path's second capability.
 *
 * Unlike covers, avatars rehost asynchronously: the mutation that accepts an external URL writes it as a pending `avatar` (`{ source_url }`), and `rehost` runs after commit with no author waiting on it.
 * The stored result lands through the ledger's consuming mutation whenever the Worker finishes, and the page keeps rendering the external URL until that flip replaces the pending avatar with the stored one.
 * Everything here is internal: authorization happened in the mutation that scheduled the work, and from mint onward the token's capability is the authorization.
 */

/**
 * Rehosts one avatar source through the token path.
 * Scheduled by the profile mutations and by the `profile_avatar_source_v1` migration.
 * A source that fails the floor is logged and dropped rather than thrown: seeded provider URLs are historical data, and the row keeps its pending avatar, rendering the external URL exactly as it did before this pipeline existed.
 */
export const rehost = internalAction({
  args: { profile_id: v.id('profiles'), source_url: v.string() },
  returns: v.null(),
  handler: async (ctx, args) => {
    const parsedSource = userAvatarSourceUrlSchema.safeParse(args.source_url);
    if (!parsedSource.success) {
      console.warn(
        JSON.stringify({
          event: 'profile_avatar_rehost_refused',
          profile_id: args.profile_id,
          reason: parsedSource.error.issues[0]?.message ?? 'Invalid avatar image URL',
        })
      );
      return null;
    }
    const baseUrl = ingestBaseUrl();
    const minted: { token: string } = await ctx.runMutation(internal.ingestTokens.mint, {
      capability: { kind: 'profile_avatar', profile_id: args.profile_id },
      source_url: parsedSource.data,
    });
    await ingestWithToken(baseUrl, parsedSource.data, minted.token);
    return null;
  },
});
