import { Buffer } from 'node:buffer';

import { z } from 'zod';

import type { ComponentAssetType } from '../../src/shared/asset-publishing/componentGeometry';
import { resolveComponentDeliveryResponseSchema } from '../../src/shared/asset-publishing/componentPublication';
import type { ComponentDeliveryResolution } from '../../src/shared/asset-publishing/componentPublication';
import { readComponentEnvelope } from './component-r2';
import type { PublicAssetBucket, PublicAssetCache } from './delivery';
import { deliveryReporter } from './delivery-diagnostics';
import { PublisherHttpError } from './http';
import { leaderFileKey } from './table-publication';

type ComponentDeliveryClient = {
  resolveComponentDelivery(assetId: string, assetType?: ComponentAssetType): Promise<ComponentDeliveryResolution>;
};

type ComponentDeliveryDependencies = {
  preferTableFile?: boolean;
  bucket: PublicAssetBucket;
  client: ComponentDeliveryClient;
  cache?: PublicAssetCache;
};

async function componentResolution(
  request: Request,
  url: URL,
  assetId: string,
  assetType: ComponentAssetType,
  { client, cache }: ComponentDeliveryDependencies
): Promise<ComponentDeliveryResolution> {
  /* Only a published Leader stays available after its source is removed. */
  if (!cache || assetType !== 'faction-leader') {
    return client.resolveComponentDelivery(assetId, assetType);
  }
  const key = new Request(new URL(`/__public-cache/leader-resolution/${encodeURIComponent(assetId)}`, url));
  const refresh = /(?:^|,)\s*(?:no-cache|max-age=0)\s*(?:,|$)/i.test(request.headers.get('Cache-Control') ?? '');
  if (!refresh) {
    const stored = await cache.match(key).catch(() => undefined);
    const hit = resolveComponentDeliveryResponseSchema.safeParse(await stored?.json().catch(() => undefined));
    const hintedRevision = url.searchParams.get('v');
    if (hit.success && hit.data.status === 'found' && (!hintedRevision || hintedRevision === hit.data.revision)) {
      return hit.data;
    }
  }
  const resolution = await client.resolveComponentDelivery(assetId, assetType);
  if (resolution.status === 'found') {
    await cache
      .put(key, Response.json(resolution, { headers: { 'Cache-Control': 'public, max-age=60' } }))
      .catch(() => undefined);
  }
  return resolution;
}

function unavailable(status: number, message: string) {
  return new Response(message, { status, headers: { 'Cache-Control': 'no-store' } });
}

function matchesRevision(request: Request, etag: string) {
  const conditional = request.headers.get('If-None-Match');
  return conditional?.split(',').some((value) => value.trim() === '*' || value.trim().replace(/^W\//, '') === etag);
}

async function leaderFileResponse(
  request: Request,
  { preferTableFile, bucket }: ComponentDeliveryDependencies,
  { assetType, assetId, revision }: { assetType: ComponentAssetType; assetId: string; revision: string }
) {
  if (!preferTableFile || assetType !== 'faction-leader') {
    return null;
  }
  const file = await bucket.head(leaderFileKey(assetId, revision));
  if (!file?.customMetadata?.tableFile) {
    return null;
  }
  const etag = `"${revision}"`;
  return new Response(null, {
    status: matchesRevision(request, etag) ? 304 : 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'public, max-age=3600',
      ETag: etag,
      'X-Table-File': file.customMetadata.tableFile,
    },
  });
}

/** Resolve source availability before conditional delivery. Retained or cached bytes cannot revive a source Convex reports missing; a published Leader stays found after its source is gone. */
export async function handleComponentRequest(
  request: Request,
  assetId: string,
  dependencies: ComponentDeliveryDependencies,
  assetType: ComponentAssetType = 'faction-leader'
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', {
      status: 405,
      headers: { Allow: 'GET, HEAD', 'Cache-Control': 'no-store' },
    });
  }
  const url = new URL(request.url);
  const requestedRevision = url.searchParams.get('componentRevision');
  const parsedRevision = z.uuid().nullable().safeParse(requestedRevision);
  if (!parsedRevision.success) {
    return unavailable(400, 'Invalid Component Revision');
  }
  const report = deliveryReporter(request, assetType, assetId);
  let operation: 'resolve_component' | 'read_component_envelope' = 'resolve_component';
  let startedAt = Date.now();
  try {
    const resolution = await componentResolution(request, url, assetId, assetType, dependencies);
    if (resolution.status === 'missing') {
      return unavailable(404, 'Not Found');
    }
    /*
     * No image exists yet, so there is nothing to retry soon: a 503 here told crawlers the server was failing and slowed their crawl of the whole site.
     * Not cached, so the image appears as soon as it publishes; the page's own retries pick it up.
     */
    if (resolution.status === 'pending') {
      return unavailable(404, 'Not Published Yet');
    }
    const revision = parsedRevision.data ?? resolution.revision;
    operation = 'read_component_envelope';
    startedAt = Date.now();
    const file = await leaderFileResponse(request, dependencies, { assetType, assetId, revision });
    if (file) {
      return file;
    }
    const envelope = await readComponentEnvelope(dependencies.bucket, assetId, revision, assetType);
    if (!envelope) {
      report({ operation, startedAt, result: 'unavailable', reason: 'missing_envelope' });
      return unavailable(503, 'Component Temporarily Unavailable');
    }
    const etag = `"${envelope.revision}"`;
    const headers = new Headers({
      'Content-Type': envelope.image.contentType,
      /* Like published assets: kept for an hour, then revalidated against the revision ETag. */
      'Cache-Control': 'public, max-age=3600',
      ETag: etag,
      'Last-Modified': new Date(resolution.publishedAt).toUTCString(),
      'X-Content-Type-Options': 'nosniff',
      'Access-Control-Allow-Origin': '*',
    });
    if (matchesRevision(request, etag)) {
      return new Response(null, { status: 304, headers });
    }
    const bytes = Buffer.from(envelope.image.base64, 'base64');
    headers.set('Content-Length', String(bytes.byteLength));
    return new Response(request.method === 'HEAD' ? null : bytes, { status: 200, headers });
  } catch (error) {
    report({
      operation,
      startedAt,
      result: 'unavailable',
      reason: 'exception',
      httpStatus: error instanceof PublisherHttpError ? error.status : undefined,
      error,
    });
    return unavailable(503, 'Component Temporarily Unavailable');
  }
}
