import { z } from 'zod';

import { PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import { publishedImageTarget } from '../../src/shared/asset-publishing/publishedThumbnail';
import {
  matchUserImagePath,
  USER_IMAGE_JPEG_QUALITY,
  USER_IMAGE_THUMB_EDGE_PX,
  userImagePublicPath,
} from '../../src/shared/user-images/contract';
import { pieceCapture, pieceShape } from './image-encode';
import type { PieceShape } from './image-encode';
import {
  completeJpeg,
  hasMatchingChroma,
  ImageInspectionError,
  jpegProfile,
  pngDimensions,
  sameDimensions,
} from './image-inspection';
import type { PieceEncoding } from './piece-jpeg';
import { canStore, PUBLIC_CACHE_SECONDS, publicCacheKey } from './public-cache';
import type { PublicCache } from './public-cache';
import { cancelBody, readTarget, refusal, serveRead, TTS_HEADERS } from './tts-media';
import { planImageSize, roundedPlanCard } from './tts-png';

export type TtsImages = {
  IMAGES: Pick<ImagesBinding, 'input'>;
  original: (request: Request) => Promise<Response | null>;
};

const IMAGE_PATH = /^\/api\/tts\/v1\/images\/([^/]+\/[^/]+\/[^/]+)\.(?:png|jpg)$/;
const COVER_PATH = /^\/api\/tts\/v1\/covers\/([^/]+)\.(?:png|jpg)$/;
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

/* A matching ETag can fill the other slot once, without renewing the image or rotating hints on every request. */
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

export function ttsImageTarget(pathname: string) {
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

function deliver(request: Request, image: Response, state: 'hit' | 'miss' | 'error') {
  const headers = new Headers(image.headers);
  headers.delete(SOURCE_ETAG);
  headers.delete(REVISION);
  headers.delete(PREVIEW);
  headers.delete(EXPIRES);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Public-Cache', state);
  return serveRead(request, new Response(image.body, { headers }));
}

/* Bound the stream even if a source omits Content-Length. */
export async function boundedBytes(source: Response, limit: number) {
  const declared = Number(source.headers.get('Content-Length'));
  if (!source.body || !Number.isSafeInteger(declared) || declared < 0 || declared > limit) {
    await cancelBody(source);
    throw new Error('Invalid TTS image size.');
  }
  const bytes = new Uint8Array(declared || limit);
  let length = 0;
  for await (const chunk of source.body) {
    if (chunk.length > bytes.length - length) {
      throw new Error('TTS image exceeds the size limit.');
    }
    bytes.set(chunk, length);
    length += chunk.length;
  }
  if (declared && length !== declared) {
    throw new Error('Incomplete table file.');
  }
  return bytes.subarray(0, length);
}

type ImageTarget = NonNullable<ReturnType<typeof ttsImageTarget>>;
type ImageRevision = { slot: string; revision: string; pinned: boolean; crest: boolean };
type PieceCapture = NonNullable<ReturnType<typeof pieceCapture>>;
type Rendering =
  | { format: 'png'; capture?: PieceCapture }
  | { format: 'plan'; shape: PieceShape }
  | { format: 'jpeg'; capture: PieceCapture | null };
export type TableImage = Rendering & { cover: boolean };
type ImageSpec = ImageRevision & { original: URL } & TableImage;

function isCrest(target: ImageTarget) {
  return target.assetType === 'faction-token' && !target.assetId.endsWith('.back');
}

function planShape(target: ImageTarget) {
  if (target.assetType === 'cover') {
    return null;
  }
  const { file } = PUBLICATION_TARGETS[target.assetType];
  if (file === 'cardback.jpg' || (file === 'token.jpg' && !isCrest(target))) {
    return null;
  }
  return pieceShape(target.assetType);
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

function sourceUrl(url: URL, path: string, version: ImageRevision, render: Rendering) {
  const { pinned } = version;
  const hint = url.searchParams.get('v');
  const original = new URL(path, url.origin);
  /* A pin selects the exact image even during the leader lookup's 60-second cache lifetime. */
  if (pinned) {
    original.searchParams.set('componentRevision', version.revision);
  } else if (version.revision && hint) {
    /* Delivery checks pending promotions against the original token. Crest cache headers encode it. */
    original.searchParams.set('v', hint);
  }
  url.search = pinned ? '?pinned' : '';
  if (render.format === 'plan') {
    url.searchParams.set('shape', 'plan');
  }
  return original;
}

export function tableImageRendering(url: URL, target: ImageTarget): Rendering | null {
  const wantsPlan = url.searchParams.get('shape') === 'plan';
  const jpeg = url.pathname.endsWith('.jpg');
  if (!jpeg && !wantsPlan) {
    return { format: 'png' };
  }
  if (jpeg && wantsPlan) {
    return null;
  }
  if (wantsPlan) {
    const shape = planShape(target);
    return shape && { format: 'plan', shape };
  }
  if (target.assetType === 'cover') {
    return { format: 'jpeg', capture: null };
  }
  const capture = pieceCapture(target.assetType);
  return capture && { format: 'jpeg', capture };
}

function imageSpec(url: URL, target: ImageTarget): ImageSpec | Response {
  const render = tableImageRendering(url, target);
  if (!render) {
    return refusal(404);
  }
  const version = imageRevision(url.searchParams, target);
  if (version instanceof Response) {
    return version;
  }
  const cover = target.assetType === 'cover';
  const original = sourceUrl(url, target.path, version, render);
  return { ...version, original, cover, ...render };
}

export function publicJpeg(source: Response) {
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

function pieceLimit(spec: Rendering) {
  if (spec.format === 'plan') {
    return planImageSize(spec.shape === 'disc');
  }
  return spec.capture;
}

async function readJpeg(source: Response, spec: TableImage) {
  const limit = pieceLimit(spec);
  const maxBytes = limit?.maxBytes ?? (spec.cover ? USER_IMAGE_THUMB_EDGE_PX ** 2 * 5 : undefined);
  const jpeg = maxBytes ? await boundedBytes(source, maxBytes) : await source.bytes();
  const original = jpegProfile(jpeg);
  if (limit && !sameDimensions(original, limit)) {
    return null;
  }
  /* Full-size user images share the thumbnail namespace. */
  if (spec.cover && ![original.widthPx, original.heightPx].every(thumbnailEdge)) {
    return null;
  }
  return { jpeg, original };
}

async function renderPng(images: TtsImages['IMAGES'], jpeg: Uint8Array, shape?: PieceShape) {
  /* Setting quality for PNG allows palette reduction. */
  const result = await images.input(new Response(jpeg).body!).output({ format: 'image/png' });
  const output = new Response(result.image());
  if (!shape) {
    return await output.bytes();
  }
  const { widthPx, heightPx } = planImageSize(shape === 'disc');
  return roundedPlanCard(await boundedBytes(output, widthPx * heightPx * 5), shape === 'disc');
}

/* Some historical publications used different sampling for Cb and Cr. Repair only
 * those files and preserve pinned originals for saved games. */
async function repairJpeg(images: TtsImages['IMAGES'], jpeg: Uint8Array, size: PieceEncoding) {
  const result = await images.input(new Response(jpeg).body!).output({ format: 'image/png' });
  const png = await boundedBytes(new Response(result.image()), size.widthPx * size.heightPx * 5 + 1024);
  const { encodePieceJpeg } = await import('./piece-jpeg');
  return await encodePieceJpeg(png, size);
}

export async function tableImageBytes(images: TtsImages['IMAGES'], source: Response, spec: TableImage) {
  const input = await readJpeg(source, spec);
  if (!input) {
    return null;
  }
  if (spec.format === 'jpeg') {
    if (!completeJpeg(input.jpeg, input.original)) {
      throw new ImageInspectionError('Incomplete JPEG.');
    }
    return input.original.progressive && hasMatchingChroma(input.jpeg)
      ? input.jpeg
      : await repairJpeg(
          images,
          input.jpeg,
          spec.capture ?? { ...input.original, jpegQuality: USER_IMAGE_JPEG_QUALITY }
        );
  }
  const bytes = await renderPng(images, input.jpeg, spec.format === 'plan' ? spec.shape : undefined);
  if (!sameDimensions(pngDimensions(bytes), input.original)) {
    throw new Error('The PNG dimensions differ from the source.');
  }
  return bytes;
}

async function transcode(images: TtsImages['IMAGES'], source: Response, spec: ImageSpec) {
  const etag = await publicJpegTag(source);
  const bytes = await tableImageBytes(images, source, spec);
  return bytes && imageResponse(bytes, spec, etag);
}

function imageResponse(bytes: Uint8Array, spec: ImageSpec, etag: string) {
  const headers = new Headers({
    ...TTS_HEADERS,
    'Content-Type': spec.format === 'jpeg' ? 'image/jpeg' : 'image/png',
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
  return { image: kept, state: 'hit' as const };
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
  const image = await transcode(images, source, spec);
  if (!image) {
    return refusal(404);
  }
  const state = await cache.storage.put(key, image.clone()).then(
    () => 'miss' as const,
    () => 'error' as const
  );
  return { image, state };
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
    return { image: kept, state: 'hit' as const };
  }
  return await checkOriginal(env, spec, entry, kept);
}

/*
 * Older saves and transparent battle previews still use PNG.
 * The ordinary publication handler owns source access, including the component lookup for leaders.
 * Most revisions are hints, so a change asks that handler to revalidate the JPEG against its ETag.
 * Leaders can pin a specific revision. All pins for one leader share a slot separate from its current portrait.
 */
export async function handleTtsImage(request: Request, env: TtsImages, cache: PublicCache): Promise<Response> {
  const url = new URL(request.url);
  const target = readTarget(request, ttsImageTarget(url.pathname));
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
    return result instanceof Response ? result : await deliver(request, result.image, result.state);
  } catch {
    console.error(JSON.stringify({ event: 'tts_image_failed' }));
    return refusal(503);
  }
}
