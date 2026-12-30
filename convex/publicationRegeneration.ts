import { v } from 'convex/values';

import { FACTION_SHEET_ASSET_TYPE, RULEBOOK_FIRST_PAGE_ASSET_TYPE } from '../src/shared/asset-publishing/publication';
import { isPublicationAssetType } from '../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../src/shared/asset-publishing/publicationTargets';
import { INITIAL_CARDBACK_PRESETS } from '../src/shared/assets/cardbackPresets';
import { isAssetType } from '../src/shared/assets/types';
import type { AssetType } from '../src/shared/assets/types';
import { BoardAsset } from '../src/shared/boards/schema';
import { internal } from './_generated/api';
import type { Doc } from './_generated/dataModel';
import { internalMutation } from './functions';
import { enqueueBoardSkins } from './lib/boardSkins';
import { publishCardbackPresets } from './lib/cardbackPresets';
import { enqueueRulesetCustomSkins, RULESETS_PER_TRANSACTION } from './lib/customBoardSkins';
import {
  enqueueAssetPublication,
  enqueueFactionLeaderPublications,
  enqueueFactionSheetPublication,
  enqueueFactionTokenPublication,
  enqueueFactionFacePublications,
  isFactionFaceAssetType,
  publicationScanBatchSize,
} from './lib/publication';
import type { FactionFaceAssetType } from './lib/publication';
import { enqueueRulebookFirstPagePublication } from './lib/rulebookPublication';
import type { MutationCtx } from './types';

const REGENERATION_BATCH_SIZE = 50;

type ScanPage = { enqueued: number; scanned: number; isDone: boolean; continueCursor: string };

function scanResult(
  page: { page: readonly unknown[]; isDone: boolean; continueCursor: string },
  enqueued: number
): ScanPage {
  return {
    enqueued,
    scanned: page.page.length,
    isDone: page.isDone,
    continueCursor: page.continueCursor,
  };
}

/** One page of live factions whose publications `enqueue` counts; a Leader page holds one faction, since each member is a job. */
async function scanFactions(
  ctx: MutationCtx,
  cursor: string | null,
  numItems: number,
  enqueue: (ctx: MutationCtx, faction: Doc<'factions'>) => Promise<number>
) {
  const page = await ctx.db
    .query('factions')
    .withIndex('by_deleted', (q) => q.eq('is_deleted', false))
    .paginate({ cursor, numItems });
  let enqueued = 0;
  for (const faction of page.page) {
    enqueued += await enqueue(ctx, faction);
  }
  return scanResult(page, enqueued);
}

async function scanAssets(
  ctx: MutationCtx,
  assetType: AssetType,
  cursor: string | null,
  enqueue: (ctx: MutationCtx, asset: Doc<'assets'>) => Promise<unknown> = enqueueAssetPublication
) {
  const page = await ctx.db
    .query('assets')
    .withIndex('by_type_deleted', (q) => q.eq('type', assetType).eq('is_deleted', false))
    .paginate({ cursor, numItems: publicationScanBatchSize(assetType, REGENERATION_BATCH_SIZE) });
  let enqueued = 0;
  for (const asset of page.page) {
    /*
     * One row its type's schema no longer accepts must not take the scan down with it, as with the rulebook scan below.
     * The enqueue parses before it writes, except that a token's front face is queued before its back is parsed, and that front job is valid on its own.
     */
    try {
      await enqueue(ctx, asset);
      enqueued += 1;
    } catch (error) {
      console.warn(
        JSON.stringify({
          event: 'publication_regeneration_asset_skipped',
          assetType,
          assetId: asset._id,
          reason: error instanceof Error ? error.message : String(error),
        })
      );
    }
  }
  return scanResult(page, enqueued);
}

async function scanRulebookFirstPages(ctx: MutationCtx, cursor: string | null) {
  const page = await ctx.db
    .query('rulebooks')
    .withIndex('by_is_deleted', (q) => q.eq('is_deleted', false))
    .paginate({ cursor, numItems: REGENERATION_BATCH_SIZE });
  let enqueued = 0;
  for (const rulebook of page.page) {
    const edition = await ctx.db
      .query('rulebook_editions')
      .withIndex('by_rulebook_and_edition_number', (q) =>
        q.eq('rulebook_id', rulebook._id).eq('edition_number', rulebook.current_edition_number)
      )
      .unique();
    if (edition) {
      const result = await enqueueRulebookFirstPagePublication(ctx, edition);
      if (result.enqueued) {
        enqueued += 1;
      } else {
        /*
         * One unrenderable Edition must not take the scan down with it.
         * The batch is one transaction and the cursor continuation is scheduled after this loop, so a throw here would
         * roll back every enqueue in the page and silently end the backfill for every row after it.
         */
        console.warn(
          JSON.stringify({
            event: 'rulebook_first_page_skipped',
            rulebookId: rulebook._id,
            editionId: edition._id,
            reason: result.skipped,
          })
        );
      }
    }
  }
  return scanResult(page, enqueued);
}

/** Activation is the backfill: every live ruleset gets the images its board and skin pairs lack, one ruleset per transaction since each may queue a board-sized job per skin. */
async function scanRulesetCustomSkins(ctx: MutationCtx, cursor: string | null) {
  const page = await ctx.db
    .query('rulesets')
    .withIndex('by_deleted_name', (q) => q.eq('is_deleted', false))
    .paginate({ cursor, numItems: RULESETS_PER_TRANSACTION });
  let enqueued = 0;
  for (const ruleset of page.page) {
    enqueued += await enqueueRulesetCustomSkins(ctx, ruleset._id);
  }
  return scanResult(page, enqueued);
}

/** Every renderer outside the Asset and faction face registries needs its own scan. */
type SeparateScanType = Exclude<PublicationAssetType, AssetType | FactionFaceAssetType>;
const separateScans: Record<SeparateScanType, (ctx: MutationCtx, cursor: string | null) => Promise<ScanPage>> = {
  'cardback-preset': async (ctx) => {
    await publishCardbackPresets(ctx);
    return {
      scanned: INITIAL_CARDBACK_PRESETS.length,
      enqueued: INITIAL_CARDBACK_PRESETS.length,
      isDone: true,
      continueCursor: '',
    };
  },
  'faction-token': (ctx, cursor) =>
    scanFactions(ctx, cursor, REGENERATION_BATCH_SIZE, async (ctx, faction) => {
      await enqueueFactionTokenPublication(ctx, faction);
      return 1;
    }),
  'faction-leader': (ctx, cursor) => scanFactions(ctx, cursor, 1, enqueueFactionLeaderPublications),
  [FACTION_SHEET_ASSET_TYPE]: (ctx, cursor) =>
    scanFactions(ctx, cursor, REGENERATION_BATCH_SIZE, async (ctx, faction) => {
      await enqueueFactionSheetPublication(ctx, faction);
      return 1;
    }),
  [RULEBOOK_FIRST_PAGE_ASSET_TYPE]: scanRulebookFirstPages,
  'board-skin': (ctx, cursor) =>
    scanAssets(ctx, 'board', cursor, (ctx, asset) => enqueueBoardSkins(ctx, BoardAsset.parse(asset.data).board)),
  'board-custom-skin': scanRulesetCustomSkins,
};

/** The first activation also backfills rows saved before their renderer existed. */
function scanPage(ctx: MutationCtx, assetType: string, cursor: string | null): Promise<ScanPage> {
  if (!isPublicationAssetType(assetType)) {
    throw new Error(`Unsupported Publication asset type: ${assetType}`);
  }
  if (isAssetType(assetType)) {
    return scanAssets(ctx, assetType, cursor);
  }
  if (isFactionFaceAssetType(assetType)) {
    /* Each supporting leader gets a Traitor card, so one faction can fill a page. */
    const batchSize = assetType === 'faction-traitor' ? 1 : REGENERATION_BATCH_SIZE;
    return scanFactions(ctx, cursor, batchSize, (ctx, faction) =>
      enqueueFactionFacePublications(ctx, assetType, faction)
    );
  }
  return separateScans[assetType](ctx, cursor);
}

export const scan = internalMutation({
  args: {
    assetType: v.string(),
    cursor: v.union(v.string(), v.null()),
    scanned: v.number(),
    enqueued: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    if (args.cursor === null) {
      console.log(
        JSON.stringify({
          event: 'publication_regeneration_scan',
          assetType: args.assetType,
          result: 'started',
        })
      );
    }

    const page = await scanPage(ctx, args.assetType, args.cursor);

    const scanned = args.scanned + page.scanned;
    const enqueued = args.enqueued + page.enqueued;
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.publicationRegeneration.scan, {
        assetType: args.assetType,
        cursor: page.continueCursor,
        scanned,
        enqueued,
      });
    } else {
      console.log(
        JSON.stringify({
          event: 'publication_regeneration_scan',
          assetType: args.assetType,
          result: 'completed',
          scanned,
          enqueued,
        })
      );
    }
    return null;
  },
});
