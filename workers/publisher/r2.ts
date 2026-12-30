import { publicationCacheTokenSchema } from '../../src/shared/asset-publishing/publication';
import {
  isPublicationAssetType,
  PUBLICATION_TARGETS,
  publishedR2Key,
} from '../../src/shared/asset-publishing/publicationTargets';
import type { AssignedPublicationJob } from './convex';

export const PUBLISHER_CACHE_TOKEN_METADATA_KEY = 'publisherCacheToken';

export type AssetBucket = {
  put(key: string, value: Uint8Array, options: R2PutOptions): Promise<R2Object | null>;
};

export async function putPublishedAsset(
  bucket: AssetBucket,
  job: Pick<AssignedPublicationJob, 'assetId' | 'assetType'>,
  payloadHash: string,
  cacheToken: string,
  bytes: Uint8Array,
  table?: { file: string; onlyIf: R2Conditional }
): Promise<{ key: string; etag: string }> {
  if (!isPublicationAssetType(job.assetType)) {
    throw new Error(`Unsupported Publication asset type: ${job.assetType as string}`);
  }
  if (!/^[0-9a-f]{64}$/.test(payloadHash)) {
    throw new Error('Payload hash is invalid');
  }
  if (!publicationCacheTokenSchema.safeParse(cacheToken).success) {
    throw new Error('Publisher cache token is invalid');
  }
  const key = publishedR2Key(job.assetType, job.assetId);
  const written = await bucket.put(key, bytes, {
    ...(table ? { onlyIf: table.onlyIf } : {}),
    httpMetadata: { contentType: PUBLICATION_TARGETS[job.assetType].contentType },
    customMetadata: {
      assetId: job.assetId,
      assetType: job.assetType,
      payloadHash,
      ...(table ? { tableFile: table.file } : {}),
      [PUBLISHER_CACHE_TOKEN_METADATA_KEY]: cacheToken,
    },
  });
  if (!written) {
    throw new Error('Published asset was not written');
  }
  return { key, etag: written.etag };
}
