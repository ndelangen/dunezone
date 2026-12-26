import { parseBoardData } from '../../src/shared/assets/validation';
import type { BoardCapture } from '../../src/shared/play/capture';
import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { customSkinsPending } from './customBoardSkins';

/** One saved definition supplies both eligibility and the game capture. */
export async function rulesetBoard(ctx: QueryCtx, rulesetId: Id<'rulesets'>): Promise<BoardCapture | null> {
  const slot = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'board'))
    .first();
  const asset = slot ? await ctx.db.get('assets', slot.asset_id) : null;
  if (!asset || asset.is_deleted || asset.type !== 'board') {
    return null;
  }
  try {
    const parsed = parseBoardData(asset.data);
    return { asset: { id: asset._id, slug: asset.slug, name: parsed.name }, definition: parsed.board };
  } catch {
    /* Invalid legacy data cannot become a new game's board. */
    return null;
  }
}

/**
 * Whether the ruleset's board slot holds a usable board, and whether a game on it still waits for skin images, read from its small readiness row rather than the definition: the board's own skins after it changed, or a custom skin the ruleset offers that has no image for this board yet.
 */
export async function rulesetBoardState(ctx: QueryCtx, rulesetId: Id<'rulesets'>) {
  const slot = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'board'))
    .first();
  const row = slot
    ? await ctx.db
        .query('board_readiness')
        .withIndex('by_asset', (q) => q.eq('asset_id', slot.asset_id))
        .unique()
    : null;
  const usable = row?.usable ?? false;
  const skinsPending =
    row?.skins_pending === true || (usable && (await customSkinsPending(ctx, rulesetId, row?.skin_fingerprint)));
  return { usable, skinsPending };
}
