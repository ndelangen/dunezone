import type { Triggers } from 'convex-helpers/server/triggers';

import { publicationFaceAssetId } from '../../src/shared/asset-publishing/publicationTargets';
import { assertBoardBoundaries, parseBoardData } from '../../src/shared/assets/validation';
import { BoardAsset } from '../../src/shared/boards/schema';
import type { Board } from '../../src/shared/boards/schema';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { assetDisplayName } from './assetInput';
import { boardSkinsActive, boardSkinsPublished } from './boardSkins';
import { canonicalJson } from './canonicalJson';

/**
 * Eligibility and the listing fields are derived at the asset write, in the same transaction as the board.
 * Rerunning it on an unchanged board writes nothing.
 */
export async function syncBoardReadiness(ctx: MutationCtx, id: Id<'assets'>, asset: Doc<'assets'> | null) {
  const previous = await ctx.db
    .query('board_readiness')
    .withIndex('by_asset', (q) => q.eq('asset_id', id))
    .unique();
  if (asset?.type !== 'board') {
    if (previous) {
      await ctx.db.delete(previous._id);
    }
    return;
  }
  /* The publication trigger keeps the token; an asset write carries it over rather than reading the publication and its geometry. */
  const parsed = parsedBoard(asset);
  const fields = {
    ...boardReadinessFields(asset, parsed !== null),
    publication_token: previous?.publication_token,
    ...(parsed ? await boardSkinFields(ctx, parsed.board, previous) : {}),
  };
  if (!previous) {
    await ctx.db.insert('board_readiness', fields);
    return;
  }
  const { _id, _creationTime, ...stored } = previous;
  if (canonicalJson(stored) !== canonicalJson(fields)) {
    await ctx.db.replace(_id, fields);
  }
}

function boardReadinessFields(asset: Doc<'assets'>, usable: boolean) {
  return {
    asset_id: asset._id,
    usable,
    name: assetDisplayName(asset),
    slug: asset.slug,
    owner_id: asset.owner_id,
    group_id: asset.group_id,
    created_at: asset.created_at,
    updated_at: asset.updated_at,
    is_deleted: asset.is_deleted,
    asset_creation_time: asset._creationTime,
  };
}

function parsedBoard(asset: Doc<'assets'>) {
  if (asset.is_deleted) {
    return null;
  }
  try {
    return parseBoardData(asset.data);
  } catch {
    /* Invalid legacy definitions remain unavailable until the author repairs them. */
    return null;
  }
}

/**
 * A usable row carries the fingerprint of the nodes, edges and territory keys checked at save.
 * Play can reuse that result for the same outline without reconstructing the polygons on both cold requests (#3236).
 * Always parse the live fields, including names and artwork outside the outline.
 */
export function parseSavedBoard(data: unknown, readiness: Doc<'board_readiness'> | null) {
  const parsed = BoardAsset.parse(data);
  const fingerprint = readiness?.usable ? readiness.skin_fingerprint : undefined;
  if (!fingerprint || fingerprint !== skinFingerprint(skinOutline(parsed.board))) {
    assertBoardBoundaries(parsed.board);
  }
  return parsed;
}

/**
 * The board's skin fingerprint, and whether it waits for its skin images.
 * A new board waits, and so does one whose outline changed, until every image its fingerprint names is published.
 * A board whose row predates fingerprints does not start waiting at its first write: the table draws a missing skin itself, so only a change after that point holds games back.
 * Before the publisher draws skins (boardSkinsActive) nothing is queued, so nothing waits.
 */
async function boardSkinFields(ctx: MutationCtx, board: Board, previous: Doc<'board_readiness'> | null) {
  const fingerprint = skinFingerprint(skinOutline(board));
  const changed =
    !previous ||
    previous.skins_pending === true ||
    (previous.skin_fingerprint !== undefined && previous.skin_fingerprint !== fingerprint);
  const pending = changed && (await boardSkinsActive(ctx)) && !(await boardSkinsPublished(ctx, fingerprint));
  return { skin_fingerprint: fingerprint, skins_pending: pending ? (true as const) : undefined };
}

export function registerBoardReadinessTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('assets', async (ctx, change) => {
    if (change.oldDoc?.type === 'board' || change.newDoc?.type === 'board') {
      await syncBoardReadiness(ctx, change.id, change.newDoc);
    }
  });
  /* A publication changes the board's token, which the saved Arrakis board's revision names; only the token is written, so the board itself is not read. */
  triggers.register('publication_assets', async (ctx, change) => {
    const publication = change.newDoc ?? change.oldDoc;
    if (publication?.asset_type === 'board') {
      await syncBoardPublicationToken(ctx, publication.asset_id, change.newDoc?.cache_token);
    }
    if (change.newDoc?.asset_type === 'board-skin') {
      await releaseBoardsWaitingOnSkins(ctx, change.newDoc.asset_id);
    }
  });
}

/** Writes a board's publication token onto its readiness row, when the row exists and holds another. */
export async function syncBoardPublicationToken(ctx: MutationCtx, assetId: string, token: string | undefined) {
  const id = ctx.db.normalizeId('assets', assetId);
  const row = id
    ? await ctx.db
        .query('board_readiness')
        .withIndex('by_asset', (q) => q.eq('asset_id', id))
        .unique()
    : null;
  if (row && row.publication_token !== token) {
    await ctx.db.patch(row._id, { publication_token: token });
  }
}

/** How many boards sharing one outline a published skin image releases in one write; equal outlines past this wait for their next save. */
const SKIN_RELEASE_LIMIT = 64;

/** A skin image landed: boards with its fingerprint that now have every image stop waiting. */
async function releaseBoardsWaitingOnSkins(ctx: MutationCtx, publicationId: string) {
  const fingerprint = publicationFaceAssetId(publicationId);
  const waiting = await ctx.db
    .query('board_readiness')
    .withIndex('by_skin_fingerprint_pending', (q) => q.eq('skin_fingerprint', fingerprint).eq('skins_pending', true))
    .take(SKIN_RELEASE_LIMIT);
  if (waiting.length && (await boardSkinsPublished(ctx, fingerprint))) {
    for (const row of waiting) {
      await ctx.db.patch(row._id, { skins_pending: undefined });
    }
  }
}
