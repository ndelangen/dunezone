import { z } from 'zod';

import { publishedImageTarget } from '../../src/shared/asset-publishing/publishedThumbnail';
import {
  matchUserImagePath,
  USER_IMAGE_THUMB_EDGE_PX,
  userImagePublicPath,
} from '../../src/shared/user-images/contract';
import { jpegProfile, pngDimensions } from './image-inspection';
import { canStore, PUBLIC_CACHE_SECONDS, publicCacheKey } from './public-cache';
import type { PublicCache } from './public-cache';
import { cancelBody, readTarget, refusal, sameDimensions, serveRead, TTS_HEADERS } from './tts-media';
import { planImageSize, roundedPlanCard } from './tts-png';

type TtsImages = {
  IMAGES: Pick<ImagesBinding, 'input'>;
  original: (request: Request) => Promise<Response | null>;
};

const IMAGE_PATH = /^\/api\/tts\/v1\/images\/([^/]+\/[^/]+\/[^/]+)\.png$/;
const COVER_PATH = /^\/api\/tts\/v1\/covers\/([^/]+)\.png$/;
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
async function rememberCrestHint(cache: PublicCache, key: Request, kept: Response, { slot, revision }: ImageRevision) {
  if (kept.headers.has(slot)) {
    return;
  }
  const seconds = Math.floor((Number(kept.headers.get(EXPIRES)) - Date.now()) / 1000);
  if (!(seconds > 0 && seconds <= PUBLIC_CACHE_SECONDS.artwork)) {
    return;
  }
  const copy = new Response(kept.clone().body, kept);
  copy.headers.set(slot, revision);
  copy.headers.set('Cache-Control', `public, max-age=${seconds}`);
  await cache.storage.put(key, copy).catch(() => undefined);
}

function coverTarget(hash: string) {
  const path = userImagePublicPath(`${hash}.jpg`);
  return matchUserImagePath(path) ? { path, assetType: 'cover' as const } : null;
}

function imageTarget(pathname: string) {
  const cover = COVER_PATH.exec(pathname);
  if (cover) {
    return coverTarget(cover[1]!);
  }
  const publication = IMAGE_PATH.exec(pathname);
  if (!publication) {
    return null;
  }
  const path = `/published/${publication[1]}.jpg`;
  const target = publishedImageTarget(path);
  return target ? { path, assetType: target.assetType, assetId: target.assetId } : null;
}

function deliver(request: Request, png: Response, state: 'hit' | 'miss' | 'error') {
  const headers = new Headers(png.headers);
  headers.delete(SOURCE_ETAG);
  headers.delete(REVISION);
  headers.delete(PREVIEW);
  headers.delete(EXPIRES);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Public-Cache', state);
  return serveRead(request, new Response(png.body, { headers }));
}

/* Bound the stream even if a source omits Content-Length. */
async function planBytes(source: Response, limit: number) {
  if (!source.body || Number(source.headers.get('Content-Length')) > limit) {
    await cancelBody(source);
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

type ImageTarget = NonNullable<ReturnType<typeof imageTarget>>;
type ImageRevision = { slot: string; revision: string; pinned: boolean; crest: boolean };
type ImageSpec = ImageRevision & { original: URL; cover: boolean; shape?: PlanShape };

function isCrest(target: ImageTarget) {
  return target.assetType === 'faction-token' && !target.assetId.endsWith('.back');
}

function planShape(target: ImageTarget): PlanShape | null {
  if (isCrest(target) || ['faction-leader', 'faction-troop'].includes(target.assetType)) {
    return 'disc';
  }
  return target.path.endsWith('/card.jpg') ? 'card' : null;
}

/* A publication token may contain characters that need encoding in a cache header. */
function publicationHint(hint: string, crest: boolean) {
  const pattern = crest ? /^[\w.%~-]{1,256}$/ : /^[a-zA-Z0-9._~:-]{1,256}$/;
  const encoded = crest ? encodeURIComponent(hint) : hint;
  return pattern.test(encoded) ? encoded : '';
}

function imageRevision(params: URLSearchParams, target: ImageTarget): ImageRevision | Response {
  const hint = target.assetType === 'cover' ? '' : (params.get('v') ?? '');
  const pinned = target.assetType === 'faction-leader' && hint !== '';
  if (pinned && !z.uuid().safeParse(hint).success) {
    return refusal(400);
  }
  const crest = isCrest(target);
  const revision = publicationHint(hint, crest);
  return { revision, slot: crest ? crestHint(revision) : REVISION, crest, pinned };
}

function sourceUrl(url: URL, path: string, version: ImageRevision, shape?: PlanShape) {
  const { pinned } = version;
  const original = new URL(path, url.origin);
  /* A pin selects the exact image even during the leader lookup's 60-second cache lifetime. */
  if (pinned) {
    original.searchParams.set('componentRevision', version.revision);
  }
  url.search = pinned ? '?pinned' : '';
  if (shape) {
    url.searchParams.set('shape', 'plan');
  }
  return original;
}

function imageSpec(url: URL, target: ImageTarget): ImageSpec | Response {
  const wantsPlan = url.searchParams.get('shape') === 'plan';
  const shape = wantsPlan ? planShape(target) : undefined;
  if (shape === null) {
    return refusal(404);
  }
  const version = imageRevision(url.searchParams, target);
  if (version instanceof Response) {
    return version;
  }
  const cover = target.assetType === 'cover';
  const original = sourceUrl(url, target.path, version, shape);
  return { ...version, original, cover, shape };
}

function publicJpeg(source: Response) {
  return source.headers.get('Content-Type') === 'image/jpeg' && canStore(source);
}

async function publicJpegTag(source: Response) {
  const etag = source.headers.get('ETag');
  if (!etag || !publicJpeg(source)) {
    await cancelBody(source);
    throw new Error('Expected a public JPEG with an ETag.');
  }
  return etag;
}

function thumbnailEdge(edge: number) {
  return edge >= 1 && edge <= USER_IMAGE_THUMB_EDGE_PX;
}

async function readPlanJpeg(source: Response, shape: PlanShape) {
  const limit = planImageSize(shape === 'disc');

  const jpeg = await planBytes(source, limit.maxBytes);
  const original = jpegProfile(jpeg);
  return sameDimensions(original, limit) ? { jpeg, original } : null;
}

async function readJpeg(source: Response, { shape, cover }: ImageSpec) {
  if (shape) {
    return await readPlanJpeg(source, shape);
  }
  const jpeg = await source.bytes();
  const original = jpegProfile(jpeg);
  /* Full-size user images share the thumbnail namespace. */
  if (cover && ![original.widthPx, original.heightPx].every(thumbnailEdge)) {
    return null;
  }
  return { jpeg, original };
}

async function renderPng(images: TtsImages['IMAGES'], jpeg: Uint8Array, shape?: PlanShape) {
  /* Setting quality for PNG allows palette reduction. */
  const result = await images.input(new Response(jpeg).body!).output({ format: 'image/png' });
  const output = new Response(result.image());
  if (!shape) {
    return await output.bytes();
  }
  const { widthPx, heightPx } = planImageSize(shape === 'disc');
  return roundedPlanCard(await planBytes(output, widthPx * heightPx * 5), shape === 'disc');
}

async function transcode(images: TtsImages['IMAGES'], source: Response, spec: ImageSpec) {
  const etag = await publicJpegTag(source);
  const input = await readJpeg(source, spec);
  if (!input) {
    return null;
  }
  const bytes = await renderPng(images, input.jpeg, spec.shape);
  if (!sameDimensions(pngDimensions(bytes), input.original)) {
    throw new Error('The PNG dimensions differ from the source.');
  }
  return pngResponse(bytes, spec, etag);
}

function pngResponse(bytes: Uint8Array, spec: ImageSpec, etag: string) {
  const headers = new Headers({
    ...TTS_HEADERS,
    'Content-Type': 'image/png',
    'Content-Length': String(bytes.byteLength),
    'Cache-Control': `public, max-age=${spec.cover ? PUBLIC_CACHE_SECONDS.png : PUBLIC_CACHE_SECONDS.artwork}`,
    [SOURCE_ETAG]: etag,
  });
  if (spec.revision) {
    headers.set(spec.slot, spec.revision);
  }
  if (spec.crest) {
    headers.set(EXPIRES, String(Date.now() + PUBLIC_CACHE_SECONDS.artwork * 1000));
  }
  return new Response(bytes, { headers });
}

function sourceRequest(spec: ImageSpec, kept: Response | undefined) {
  const etag = kept?.headers.get(SOURCE_ETAG);
  const headers = !spec.pinned && etag ? { 'If-None-Match': etag } : undefined;
  return new Request(spec.original, { headers });
}

function usableSource(source: Response | null, spec: ImageSpec): source is Response & { status: 200 } {
  if (source?.status !== 200) {
    return false;
  }
  return !spec.pinned || source.headers.get('ETag') === `"${spec.revision}"`;
}

type ImageCache = { cache: PublicCache; key: Request };

function sameSource(kept: Response, source: Response) {
  const etag = kept.headers.get(SOURCE_ETAG);
  return Boolean(etag) && etag === source.headers.get('ETag');
}

async function revalidated(source: Response, kept: Response, spec: ImageSpec, { cache, key }: ImageCache) {
  if (spec.crest && sameSource(kept, source)) {
    await rememberCrestHint(cache, key, kept, spec);
  }
  return { png: kept, state: 'hit' as const };
}

async function unavailableSource(source: Response | null) {
  if (!source) {
    return refusal(404);
  }
  await cancelBody(source);
  return refusal(source.status === 404 ? 404 : 503);
}

async function publishImage(
  source: Response | null,
  spec: ImageSpec,
  images: TtsImages['IMAGES'],
  { cache, key }: ImageCache
) {
  if (!usableSource(source, spec)) {
    return await unavailableSource(source);
  }
  const png = await transcode(images, source, spec);
  if (!png) {
    return refusal(404);
  }
  const state = await cache.storage.put(key, png.clone()).then(
    () => 'miss' as const,
    () => 'error' as const
  );
  return { png, state };
}

function currentRevision(kept: Response, spec: ImageSpec) {
  return !spec.revision || kept.headers.get(spec.slot) === spec.revision;
}

function unchanged(source: Response | null, spec: ImageSpec): source is Response & { status: 304 } {
  return !spec.pinned && source?.status === 304;
}

async function checkOriginal(env: TtsImages, spec: ImageSpec, entry: ImageCache, kept: Response | undefined) {
  try {
    const source = await env.original(sourceRequest(spec, kept));
    if (kept && unchanged(source, spec)) {
      return await revalidated(source, kept, spec, entry);
    }
    await cancelBody(kept);
    return await publishImage(source, spec, env.IMAGES, entry);
  } catch (error) {
    await cancelBody(kept).catch(() => undefined);
    throw error;
  }
}

async function refreshImage(env: TtsImages, spec: ImageSpec, entry: ImageCache) {
  const { cache, key } = entry;
  const kept = await cache.storage.match(key).catch(() => undefined);
  if (kept && currentRevision(kept, spec)) {
    return { png: kept, state: 'hit' as const };
  }
  return await checkOriginal(env, spec, entry, kept);
}

/*
 * Some TTS clients reject progressive JPEGs.
 * The ordinary publication handler owns source access, including the component lookup for leaders.
 * Most revisions are hints, so a change asks that handler to revalidate the JPEG against its ETag.
 * Leaders can pin a specific revision. All pins for one leader share a slot separate from its current portrait.
 */
export async function handleTtsImage(request: Request, env: TtsImages, cache: PublicCache): Promise<Response> {
  const url = new URL(request.url);
  const target = readTarget(request, imageTarget(url.pathname));
  if (target instanceof Response) {
    return target;
  }
  const spec = imageSpec(url, target);
  if (spec instanceof Response) {
    return spec;
  }
  const key = await publicCacheKey(url, cache, 'tts');
  try {
    const result = await refreshImage(env, spec, { cache, key });
    return result instanceof Response ? result : await deliver(request, result.png, result.state);
  } catch {
    console.error(JSON.stringify({ event: 'tts_image_failed' }));
    return refusal(503);
  }
}
