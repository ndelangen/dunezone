import type { Triggers } from 'convex-helpers/server/triggers';

import { parseBoardData } from '../../src/shared/assets/validation';
import { CustomSkinAsset, customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import type { CustomSkin } from '../../src/shared/boards/skins/customSkin';
import { CUSTOM_SKIN_BAKE_REVISION } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { SkinOutline } from '../../src/shared/boards/skins/skinOutline';
import { RULESET_ASSET_SLOTS } from '../../src/shared/rulesets/assetSlots';
import { internal } from '../_generated/api';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { enqueuePublicationJob, publicationJobsForAsset, rendererAtLeast } from './publication';
import type { PublicationReadCtx as ReadCtx } from './publication';

/*
 * A custom skin's image is painted over one board, so it is made per board and skin a ruleset pairs: its board slot with each of its boardSkins.
 * The image is published under customSkinImageId(board skin fingerprint, skin look), so rulesets pairing equal outlines with equal looks share it.
 * Only pairs some ruleset links are made: linking a board or a skin queues that ruleset's pairs, and saving a board or a skin queues the pairs of every ruleset linking it.
 * A ruleset waits for its pairs' images before a game may start on it (customSkinsPending).
 */

const BOARD_SKINS_LIMIT = RULESET_ASSET_SLOTS.boardSkins.limit;

/**
 * Whether the deployed publisher paints custom skins this way.
 * Until then nothing is queued and nothing waits, as with the built-in skins (boardSkinsActive).
 */
async function customSkinsActive(ctx: ReadCtx) {
  return await rendererAtLeast(ctx, 'board-custom-skin', CUSTOM_SKIN_BAKE_REVISION);
}

async function imagePublished(ctx: ReadCtx, imageId: string) {
  const row = await ctx.db
    .query('publication_assets')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', 'board-custom-skin').eq('asset_id', imageId))
    .first();
  return row !== null;
}

function parsedSkin(asset: Doc<'assets'> | null): CustomSkin | null {
  if (!asset || asset.is_deleted || asset.type !== 'skin') {
    return null;
  }
  const parsed = CustomSkinAsset.safeParse(asset.data);
  return parsed.success ? parsed.data : null;
}

/** The ruleset's live, valid board skins, in slot order. The slot holds at most BOARD_SKINS_LIMIT rows. */
async function rulesetSkins(ctx: ReadCtx, rulesetId: Id<'rulesets'>) {
  const rows = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'boardSkins'))
    .take(BOARD_SKINS_LIMIT);
  const skins = [];
  for (const row of rows) {
    const skin = parsedSkin(await ctx.db.get('assets', row.asset_id));
    if (skin) {
      skins.push(skin);
    }
  }
  return skins;
}

async function rulesetBoardOutline(ctx: ReadCtx, rulesetId: Id<'rulesets'>): Promise<SkinOutline | null> {
  const slot = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'board'))
    .first();
  const board = slot ? await ctx.db.get('assets', slot.asset_id) : null;
  if (!board || board.is_deleted || board.type !== 'board') {
    return null;
  }
  try {
    return skinOutline(parseBoardData(board.data).board);
  } catch {
    /* A board that does not parse cannot start a game, so it needs no skins. */
    return null;
  }
}

/** Queues the images of a ruleset's board and skin pairs that are neither published nor queued, and answers how many it queued. */
export async function enqueueRulesetCustomSkins(ctx: MutationCtx, rulesetId: Id<'rulesets'>, now?: number) {
  const ruleset = await ctx.db.get('rulesets', rulesetId);
  if (!ruleset || ruleset.is_deleted || !(await customSkinsActive(ctx))) {
    return 0;
  }
  const skins = await rulesetSkins(ctx, rulesetId);
  const outline = skins.length ? await rulesetBoardOutline(ctx, rulesetId) : null;
  if (!outline) {
    return 0;
  }
  const fingerprint = skinFingerprint(outline);
  let queued = 0;
  for (const { textures } of skins) {
    const imageId = customSkinImageId(fingerprint, customSkinLookHash(textures));
    const jobs = await publicationJobsForAsset(ctx, 'board-custom-skin', imageId);
    /* Another ruleset, or another skin of this one with the same images, may already be painting it. */
    const queuedAlready = jobs.some((job) => job.status === 'pending' || job.status === 'in_progress');
    if (!queuedAlready && !(await imagePublished(ctx, imageId))) {
      await enqueuePublicationJob(ctx, {
        assetType: 'board-custom-skin',
        assetId: imageId,
        assetData: { outline, textures },
        now,
      });
      queued += 1;
    }
  }
  return queued;
}

/**
 * Rulesets per transaction when a saved board or skin queues the pairs of every ruleset linking it.
 * Each ruleset reads its board and may queue a board-sized job per skin, so a page stays small.
 */
export const LINKED_RULESETS_PAGE = 4;

/**
 * After a board or skin is saved: queues the pairs of every ruleset linking it, a page per transaction so a board many rulesets use stays inside the limits.
 * Saving with the same outline or images queues nothing, since those pairs are published already.
 */
export async function enqueueCustomSkinsLinkedTo(ctx: MutationCtx, assetId: Id<'assets'>) {
  if (!(await customSkinsActive(ctx))) {
    return;
  }
  await ctx.scheduler.runAfter(0, internal.customBoardSkins.enqueueLinked, { assetId, cursor: null });
}

/**
 * Whether a game on this ruleset must wait for a custom skin image: some linked skin paired with the ruleset's board has none yet.
 * The board's fingerprint comes off its readiness row, so the board itself is not read;
 * a row without one (until the board's next write) does not wait.
 * A pair whose every job failed does not wait either, since nothing would end the wait;
 * the table paints such a skin itself.
 */
export async function customSkinsPending(ctx: ReadCtx, rulesetId: Id<'rulesets'>, fingerprint: string | undefined) {
  if (!fingerprint) {
    return false;
  }
  const skins = await rulesetSkins(ctx, rulesetId);
  if (!skins.length || !(await customSkinsActive(ctx))) {
    return false;
  }
  for (const { textures } of skins) {
    const imageId = customSkinImageId(fingerprint, customSkinLookHash(textures));
    if (await imagePublished(ctx, imageId)) {
      continue;
    }
    const jobs = await publicationJobsForAsset(ctx, 'board-custom-skin', imageId);
    if (!jobs.length || jobs.some((job) => job.status !== 'error')) {
      return true;
    }
  }
  return false;
}

/** Linking a board or a skin to a ruleset, by whatever path writes the slot, queues the ruleset's pairs. */
export function registerCustomBoardSkinTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('ruleset_asset_slots', async (ctx, change) => {
    const slot = change.newDoc;
    if (slot && (slot.slot === 'board' || slot.slot === 'boardSkins')) {
      await enqueueRulesetCustomSkins(ctx, slot.ruleset_id);
    }
  });
}
