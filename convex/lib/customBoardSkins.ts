import type { Triggers } from 'convex-helpers/server/triggers';

import { parseBoardData } from '../../src/shared/assets/validation';
import { CustomSkinAsset, customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import type { CustomSkin } from '../../src/shared/boards/skins/customSkin';
import { CUSTOM_SKIN_BAKE_REVISION } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { SkinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { BoardSkinCapture } from '../../src/shared/play/capture';
import { RULESET_ASSET_SLOTS } from '../../src/shared/rulesets/assetSlots';
import { internal } from '../_generated/api';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { profileSummaryReader } from './profileSummary';
import { enqueueMissingPublication, publicationCaptureLive, rendererAtLeast } from './publication';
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

function parsedSkin(asset: Doc<'assets'> | null): CustomSkin | null {
  if (!asset || asset.is_deleted || asset.type !== 'skin') {
    return null;
  }
  const parsed = CustomSkinAsset.safeParse(asset.data);
  return parsed.success ? parsed.data : null;
}

/** The ruleset's live, valid board skins with their rows, in slot order. The slot holds at most BOARD_SKINS_LIMIT rows. */
async function rulesetSkins(ctx: ReadCtx, rulesetId: Id<'rulesets'>) {
  const rows = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_ruleset_slot', (q) => q.eq('ruleset_id', rulesetId).eq('slot', 'boardSkins'))
    .take(BOARD_SKINS_LIMIT);
  const skins = [];
  for (const row of rows) {
    const asset = await ctx.db.get('assets', row.asset_id);
    const skin = parsedSkin(asset);
    if (asset && skin) {
      skins.push({ asset, ...skin });
    }
  }
  return skins;
}

/**
 * The custom skins a game on this ruleset offers at its table, as the game keeps them (boardCaptureSchema): each one's name, its creator and the address of each terrain's image.
 * A skin is offered whether or not its image for the board is published, since the table paints one that is not.
 */
export async function offeredBoardSkins(ctx: QueryCtx, rulesetId: Id<'rulesets'>): Promise<BoardSkinCapture[]> {
  const creator = profileSummaryReader(ctx);
  const offered = [];
  const url = (texture: { url: string }) => ({ url: texture.url });
  for (const { asset, name, textures } of await rulesetSkins(ctx, rulesetId)) {
    offered.push({
      id: asset._id,
      name,
      creator: (await creator(asset.owner_id))?.username ?? null,
      textures: {
        sand: url(textures.sand),
        rock: url(textures.rock),
        stronghold: url(textures.stronghold),
        ...(textures.polar ? { polar: url(textures.polar) } : {}),
      },
    });
  }
  return offered;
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
    /* Another ruleset, or another skin of this one with the same images, may already be painting it. */
    const added = await enqueueMissingPublication(ctx, {
      assetType: 'board-custom-skin',
      assetId: customSkinImageId(fingerprint, customSkinLookHash(textures)),
      assetData: { outline, textures },
      now,
    });
    queued += added ? 1 : 0;
  }
  return queued;
}

/**
 * Rulesets per transaction whenever many rulesets queue their pairs: a saved board or skin queuing every ruleset linking it, and the activation scan.
 * One ruleset may queue a job per skin (BOARD_SKINS_LIMIT), each carrying its board's outline, and an outline can come close to a board's size, so one ruleset is already several board-sized writes and a page holds just that one to stay well inside a transaction's write limits.
 */
export const RULESETS_PER_TRANSACTION = 1;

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
 * Whether a game on this ruleset must wait for a custom skin image: one that a linked skin paired with the ruleset's board needs is still being painted.
 * The board's fingerprint comes off its readiness row, so the board itself is not read, and the captures are read from their small listings, never the jobs' board-sized payloads;
 * a row without a fingerprint (until the board's next write) does not wait.
 * Only a waiting or running capture holds a game back, since only that ends: its job goes when the image is published, and one that failed for good stays as an error.
 * A pair with no image and no capture does not wait, and the table paints such a skin itself.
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
    if (await publicationCaptureLive(ctx, 'board-custom-skin', imageId)) {
      return true;
    }
  }
  return false;
}

/** Linking a board or a skin to a ruleset, by whatever path writes the slot, queues the ruleset's pairs. */
export function registerCustomBoardSkinTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('ruleset_asset_slots', async (ctx, change) => {
    const slot = change.newDoc;
    /* A row that only moved within its slot pairs nothing new. */
    const linked = slot && (slot.asset_id !== change.oldDoc?.asset_id || slot.slot !== change.oldDoc.slot);
    if (linked && (slot.slot === 'board' || slot.slot === 'boardSkins')) {
      await enqueueRulesetCustomSkins(ctx, slot.ruleset_id);
    }
  });
}
