import { publicationFaceId } from '../../src/shared/asset-publishing/publicationTargets';
import type { Board } from '../../src/shared/boards/schema';
import { SKINS, SKIN_DRAWING_REVISION } from '../../src/shared/boards/skins/skinBasics';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { MutationCtx } from '../_generated/server';
import { enqueueMissingPublication, publicationExists, rendererAtLeast } from './publication';
import type { PublicationReadCtx as ReadCtx } from './publication';

/*
 * A board's skin images (one per skin) are published under its skin fingerprint rather than under the board (see skinOutline).
 * Saving a board queues the images its fingerprint lacks, and a board waits for them before a game may start on it (boardReadiness).
 */

/**
 * Whether the deployed publisher draws the skins this code fingerprints.
 * Convex deploys before the Workers and activation follows them, so until then an image queued here could be drawn by the older drawing under the newer name.
 */
export async function boardSkinsActive(ctx: ReadCtx) {
  return await rendererAtLeast(ctx, 'board-skin', SKIN_DRAWING_REVISION);
}

/** Whether every skin image named by the fingerprint has been published. */
export async function boardSkinsPublished(ctx: ReadCtx, fingerprint: string) {
  for (const skin of SKINS) {
    if (!(await publicationExists(ctx, 'board-skin', publicationFaceId(fingerprint, skin)))) {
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
    /* Equal outlines share their images, so another board may already be drawing them. */
    const added = await enqueueMissingPublication(ctx, {
      assetType: 'board-skin',
      assetId: publicationFaceId(fingerprint, skin),
      assetData: { skin, outline },
      now,
    });
    queued += added ? 1 : 0;
  }
  return queued;
}
