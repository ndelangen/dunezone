import { assertBoardBoundaries } from '../../src/shared/assets/validation';
import { BoardAsset } from '../../src/shared/boards/schema';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { BoardCapture } from '../../src/shared/play/capture';
import type { Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { customSkinsPending } from './customBoardSkins';

async function boardSlot(ctx: QueryCtx, rulesetId: Id<'rulesets'>) {
  const slot = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'board'))
    .first();
  const readiness = slot
    ? await ctx.db
        .query('board_readiness')
        .withIndex('by_asset', (q) => q.eq('asset_id', slot.asset_id))
        .unique()
    : null;
  return { assetId: slot?.asset_id, readiness };
}

/** One saved definition supplies both eligibility and the game capture. */
async function captureBoard(
  ctx: QueryCtx,
  { assetId, readiness }: Awaited<ReturnType<typeof boardSlot>>
): Promise<BoardCapture | null> {
  const asset = assetId ? await ctx.db.get('assets', assetId) : null;
  if (!asset || asset.is_deleted || asset.type !== 'board') {
    return null;
  }
  try {
    const { name, board } = BoardAsset.parse(asset.data);
    /*
     * The save trigger records the outline only after validating the boundaries.
     * Its fingerprint covers the nodes, edges and territory keys, so a match saves both cold calls a polygon reconstruction (#3236).
     * Fields outside the outline, including territory names, still go through BoardAsset above.
     */
    const verified = readiness?.usable && readiness.skin_fingerprint;
    if (!verified || verified !== skinFingerprint(skinOutline(board))) {
      assertBoardBoundaries(board);
    }
    return { asset: { id: asset._id, slug: asset.slug, name }, definition: board };
  } catch {
    /* Invalid legacy data cannot become a new game's board. */
    return null;
  }
}

export async function rulesetBoard(ctx: QueryCtx, rulesetId: Id<'rulesets'>) {
  return await captureBoard(ctx, await boardSlot(ctx, rulesetId));
}

/** Listings read the summary alone. Creation also checks the live board against it. */
export async function rulesetBoardState(ctx: QueryCtx, rulesetId: Id<'rulesets'>, check: 'listing' | 'creation') {
  const slot = await boardSlot(ctx, rulesetId);
  const row = slot.readiness;
  const usable = check === 'listing' ? (row?.usable ?? false) : (await captureBoard(ctx, slot)) !== null;
  const skinsPending =
    row?.skins_pending === true ||
    (row?.usable === true && (await customSkinsPending(ctx, rulesetId, row.skin_fingerprint)));
  return { usable, skinsPending };
}
