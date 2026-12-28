import { z } from 'zod';

import { publishedImageTarget } from '../../src/shared/asset-publishing/publishedThumbnail';
import {
  matchUserImagePath,
  USER_IMAGE_THUMB_EDGE_PX,
  userImagePublicPath,
} from '../../src/shared/user-images/contract';
import { jpegProfile, pngDimensions } from './image-inspection';
import { PUBLIC_CACHE_SECONDS, publicCacheKey } from './public-cache';
import type { PublicCache } from './public-cache';
import { planImageSize, roundedPlanCard } from './tts-png';

type TtsImages = {
  IMAGES: Pick<ImagesBinding, 'input'>;
  original: (request: Request) => Promise<Response | null>;
};

const IMAGE_PATH = /^\/api\/tts\/v1\/images\/([^/]+\/[^/]+\/[^/]+)\.png$/;
const COVER_PATH = /^\/api\/tts\/v1\/covers\/([^/]+)\.png$/;
const HEADERS = { 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };
const SOURCE_ETAG = 'X-TTS-Source-ETag';
const REVISION = 'X-TTS-Revision';
const PREVIEW = 'X-TTS-Preview';
const EXPIRES = 'X-TTS-Expires';

/* Current crests use the publication token. Older drafts and saves can still send a UTC date. */
function crestHint(revision: string) {
  if (revision.startsWith('tts-') && z.iso.date().safeParse(revision.slice(4)).success) {
    return PREVIEW;
  }
  return REVISION;
}

/* A matching ETag can fill the other slot once, without renewing the PNG or rotating hints on every request. */
async function rememberCrestHint(cache: PublicCache, key: Request, kept: Response, slot: string, value: string) {
  if (kept.headers.has(slot)) {
    return;
  }
  const seconds = Math.floor((Number(kept.headers.get(EXPIRES)) - Date.now()) / 1000);
  if (!(seconds > 0 && seconds <= PUBLIC_CACHE_SECONDS.artwork)) {
    return;
  }
  const copy = new Response(kept.clone().body, kept);
  copy.headers.set(slot, value);
  copy.headers.set('Cache-Control', `public, max-age=${seconds}`);
  await cache.storage.put(key, copy).catch(() => undefined);
}

function imageTarget(pathname: string) {
  const hash = COVER_PATH.exec(pathname)?.[1];
  if (hash) {
    const path = userImagePublicPath(`${hash}.jpg`);
    return matchUserImagePath(path) ? { path, assetType: 'cover' as const } : null;
  }
  const publication = IMAGE_PATH.exec(pathname)?.[1];
  if (!publication) {
    return null;
  }
  const path = `/published/${publication}.jpg`;
  const target = publishedImageTarget(path);
  return target ? { path, assetType: target.assetType, assetId: target.assetId } : null;
}

function failure(status: number) {
  const headers = new Headers({ ...HEADERS, 'Cache-Control': 'no-store' });
  if (status === 405) {
    headers.set('Allow', 'GET, HEAD');
  }
  return new Response(null, { status, headers });
}

async function deliver(request: Request, png: Response, state: 'hit' | 'miss' | 'error') {
  const headers = new Headers(png.headers);
  headers.delete(SOURCE_ETAG);
  headers.delete(REVISION);
  headers.delete(PREVIEW);
  headers.delete(EXPIRES);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Public-Cache', state);
  if (request.method === 'HEAD') {
    await png.body?.cancel();
    return new Response(null, { headers });
  }
  return new Response(png.body, { headers });
}

/* Bound the stream even if a source omits Content-Length. */
async function planBytes(source: Response, limit: number) {
  if (!source.body || Number(source.headers.get('Content-Length')) > limit) {
    await source.body?.cancel();
    throw new Error('Invalid battle image size.');
  }
  const bytes = new Uint8Array(limit);
  let length = 0;
  for await (const chunk of source.body) {
    if (chunk.length > limit - length) {
      throw new Error('Battle image exceeds the size limit.');
    }
    bytes.set(chunk, length);
    length += chunk.length;
  }
  return bytes.subarray(0, length);
}

type PlanShape = 'card' | 'disc';

async function transcode(images: TtsImages['IMAGES'], source: Response, cover: boolean, shape?: PlanShape) {
  const etag = source.headers.get('ETag');
  if (
    !etag ||
    source.headers.get('Content-Type') !== 'image/jpeg' ||
    source.headers.has('Set-Cookie') ||
    source.headers.has('Vary') ||
    /\b(private|no-store|no-cache)\b/i.test(source.headers.get('Cache-Control') ?? '')
  ) {
    await source.body?.cancel();
    throw new Error('Expected a public JPEG with an ETag.');
  }
  const limit = shape && planImageSize(shape === 'disc');
  const jpeg = limit ? await planBytes(source, limit.maxBytes) : await source.bytes();
  const original = jpegProfile(jpeg);
  if (limit && (original.widthPx !== limit.widthPx || original.heightPx !== limit.heightPx)) {
    return null;
  }
  /* Full-size user images share the thumbnail namespace. Keep them out of the cover converter. */
  if (cover && [original.widthPx, original.heightPx].some((edge) => edge < 1 || edge > USER_IMAGE_THUMB_EDGE_PX)) {
    return null;
  }
  /* Setting quality for PNG allows palette reduction. */
  const result = await images.input(new Response(jpeg).body!).output({ format: 'image/png' });
  const output = new Response(result.image());
  const bytes = limit
    ? roundedPlanCard(await planBytes(output, limit.widthPx * limit.heightPx * 5), shape === 'disc')
    : await output.bytes();
  const size = pngDimensions(bytes);
  if (size.widthPx !== original.widthPx || size.heightPx !== original.heightPx) {
    throw new Error('The PNG dimensions differ from the source.');
  }
  return new Response(bytes, {
    headers: {
      ...HEADERS,
      'Content-Type': 'image/png',
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': `public, max-age=${cover ? PUBLIC_CACHE_SECONDS.png : PUBLIC_CACHE_SECONDS.artwork}`,
      [SOURCE_ETAG]: etag,
    },
  });
}

/*
 * Some TTS clients reject progressive JPEGs.
 * The ordinary publication handler owns source access, including the component lookup for leaders.
 * Most revisions are hints, so a change asks that handler to revalidate the JPEG against its ETag.
 * Leaders can pin a specific revision. All pins for one leader share a slot separate from its current portrait.
 */
export async function handleTtsImage(request: Request, env: TtsImages, cache: PublicCache): Promise<Response> {
  const url = new URL(request.url);
  const target = imageTarget(url.pathname);
  if (!target) {
    return failure(404);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return failure(405);
  }
  const cover = target.assetType === 'cover';
  const crest = target.assetType === 'faction-token' && !target.assetId.endsWith('.back');
  let shape: PlanShape | undefined;
  if (url.searchParams.get('shape') === 'plan') {
    if (crest || target.assetType === 'faction-leader' || target.assetType === 'faction-troop') {
      shape = 'disc';
    } else if (target.path.endsWith('/card.jpg')) {
      shape = 'card';
    } else {
      return failure(404);
    }
  }
  const hint = cover ? '' : (url.searchParams.get('v') ?? '');
  const pinned = target.assetType === 'faction-leader' && hint !== '';
  if (pinned && !z.uuid().safeParse(hint).success) {
    return failure(400);
  }
  // Query parsing decoded the crest's publication token. Keep its encoded form safe for an internal header.
  const revision = crest
    ? (encodeURIComponent(hint).match(/^[\w.%~-]{1,256}$/)?.[0] ?? '')
    : (hint.match(/^[a-zA-Z0-9._~:-]{1,256}$/)?.[0] ?? '');
  const slot = crest ? crestHint(revision) : REVISION;
  url.search = pinned ? '?pinned' : '';
  if (shape) {
    url.searchParams.set('shape', 'plan');
  }
  const key = await publicCacheKey(url, cache, 'tts');
  const kept = await cache.storage.match(key).catch(() => undefined);
  if (kept && (!revision || kept.headers.get(slot) === revision)) {
    return deliver(request, kept, 'hit');
  }

  /* componentRevision selects the exact image even when the 60-second leader lookup still names its predecessor. */
  const original = new URL(target.path, url.origin);
  if (pinned) {
    original.searchParams.set('componentRevision', revision);
  }
  const etag = kept?.headers.get(SOURCE_ETAG);
  const headers = !pinned && etag ? { 'If-None-Match': etag } : undefined;
  try {
    const source = await env.original(new Request(original, { headers }));
    if (!pinned && kept && source?.status === 304) {
      if (crest && etag && source.headers.get('ETag') === etag) {
        await rememberCrestHint(cache, key, kept, slot, revision);
      }
      return deliver(request, kept, 'hit');
    }
    await kept?.body?.cancel();
    if (!source || source.status !== 200 || (pinned && source.headers.get('ETag') !== `"${revision}"`)) {
      await source?.body?.cancel();
      return failure(!source || source.status === 404 ? 404 : 503);
    }
    const png = await transcode(env.IMAGES, source, cover, shape);
    if (!png) {
      return failure(404);
    }
    if (revision) {
      png.headers.set(slot, revision);
    }
    if (crest) {
      png.headers.set(EXPIRES, String(Date.now() + PUBLIC_CACHE_SECONDS.artwork * 1000));
    }
    const stored = await cache.storage.put(key, png.clone()).then(
      () => true,
      () => false
    );
    return deliver(request, png, stored ? 'miss' : 'error');
  } catch {
    await kept?.body?.cancel().catch(() => undefined);
    console.error(JSON.stringify({ event: 'tts_image_failed' }));
    return failure(503);
  }
}
