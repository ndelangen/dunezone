import { publicationFaceId } from '../../src/shared/asset-publishing/publicationTargets';
import type { Board } from '../../src/shared/boards/schema';
import { SKINS } from '../../src/shared/boards/skins/skinLayers';
import { SKIN_DRAWING_REVISION, skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { MutationCtx, QueryCtx } from '../_generated/server';
import { enqueuePublicationJob, publicationJobsForAsset, publicationSettings } from './publication';

/*
 * A board's skin images (one per skin) are published under its skin fingerprint rather than under the board (see skinOutline).
 * Saving a board queues the images its fingerprint lacks, and a board waits for them before a game may start on it (boardReadiness).
 */

type ReadCtx = Pick<QueryCtx, 'db'> | Pick<MutationCtx, 'db'>;

/**
 * Whether the deployed publisher draws the skins this code fingerprints.
 * Convex deploys before the Workers and activation follows them, so until then an image queued here could be drawn by the older drawing under the newer name.
 */
export async function boardSkinsActive(ctx: ReadCtx) {
  return ((await publicationSettings(ctx))?.renderer_revisions['board-skin'] ?? 0) >= SKIN_DRAWING_REVISION;
}

async function skinPublished(ctx: ReadCtx, publicationId: string) {
  const row = await ctx.db
    .query('publication_assets')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', 'board-skin').eq('asset_id', publicationId))
    .first();
  return row !== null;
}

/** Whether every skin image named by the fingerprint has been published. */
export async function boardSkinsPublished(ctx: ReadCtx, fingerprint: string) {
  for (const skin of SKINS) {
    if (!(await skinPublished(ctx, publicationFaceId(fingerprint, skin)))) {
      return false;
    }
  }
  return true;
}

/** Queues the skin images this board's fingerprint does not have yet, and answers how many it queued. */
export async function enqueueBoardSkins(ctx: MutationCtx, board: Board, now?: number) {
  if (!(await boardSkinsActive(ctx))) {
    return 0;
  }
  const outline = skinOutline(board);
  const fingerprint = skinFingerprint(outline);
  let queued = 0;
  for (const skin of SKINS) {
    const publicationId = publicationFaceId(fingerprint, skin);
    const jobs = await publicationJobsForAsset(ctx, 'board-skin', publicationId);
    /* Equal outlines share their images, so another board may already be drawing them. */
    const queuedAlready = jobs.some((job) => job.status === 'pending' || job.status === 'in_progress');
    if (!queuedAlready && !(await skinPublished(ctx, publicationId))) {
      await enqueuePublicationJob(ctx, {
        assetType: 'board-skin',
        assetId: publicationId,
        assetData: { skin, outline },
        now,
      });
      queued += 1;
    }
  }
  return queued;
}
