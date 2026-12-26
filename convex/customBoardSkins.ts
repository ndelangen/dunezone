import { v } from 'convex/values';

import { internal } from './_generated/api';
import { internalMutation } from './functions';
import { enqueueRulesetCustomSkins, RULESETS_PER_TRANSACTION } from './lib/customBoardSkins';

/** One page of the rulesets linking a saved board or skin, each queuing its board and skin pairs (see lib/customBoardSkins). */
export const enqueueLinked = internalMutation({
  args: { assetId: v.id('assets'), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, { assetId, cursor }) => {
    const page = await ctx.db
      .query('ruleset_asset_slots')
      .withIndex('by_asset', (q) => q.eq('asset_id', assetId))
      .paginate({ cursor, numItems: RULESETS_PER_TRANSACTION });
    for (const row of page.page) {
      if (row.slot === 'board' || row.slot === 'boardSkins') {
        await enqueueRulesetCustomSkins(ctx, row.ruleset_id);
      }
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.customBoardSkins.enqueueLinked, {
        assetId,
        cursor: page.continueCursor,
      });
    }
    return null;
  },
});
