import { publishedHref } from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationAssetType } from '../../src/shared/asset-publishing/publicationTargets';
import type { QueryCtx } from '../types';

/**
 * A published file's address with its current capture's cache token, or the bare address while nothing is published yet.
 * The token is new only when a capture is stored, so the address stays the same through edits that leave the picture as it was.
 */
export async function publishedImageHref(
  ctx: QueryCtx,
  assetType: PublicationAssetType,
  assetId: string
): Promise<string> {
  const publication = await ctx.db
    .query('publication_assets')
    .withIndex('by_asset_type_and_asset_id', (q) => q.eq('asset_type', assetType).eq('asset_id', assetId))
    .unique();
  return publishedHref(assetType, assetId, publication?.cache_token);
}
