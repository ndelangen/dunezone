import { z } from 'zod';

import { matchPublishedPath, PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import type { PublicationCapture } from '../../src/shared/asset-publishing/publicationTargets';
import { publishedThumbnailWidth } from '../../src/shared/asset-publishing/publishedThumbnail';
import { isTableFilePath } from '../../src/shared/tableFiles';
import { matchUserImagePath } from '../../src/shared/user-images/contract';
import { completeJpeg } from './image-inspection';
import { sha256Hex } from './media-upload';
import { canStore, publicCacheKey, PUBLIC_CACHE_SECONDS } from './public-cache';
import type { PublicCache } from './public-cache';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import { boundedBytes, tableImageBytes, tableImageRendering, ttsImageTarget } from './tts-images';
import type { TableImage, TtsImages } from './tts-images';
import { cancelBody } from './tts-media';
import { handleTtsSkin } from './tts-skin';

type Board = { source: URL; format: 'board'; capture: Extract<PublicationCapture, { output: 'image' }> };
type Print = TableImage & { source: URL };
type Publication = Print | Board | { source: URL; format: 'webp' | 'pdf' };
type Target = Publication | { format: 'shade'; source: URL };
type Artwork = NonNullable<ReturnType<typeof imageAt>>;
export type TableArtEnv = Pick<TtsImages, 'IMAGES'> & {
  ASSET_BUCKET: TableFileStore;
  original: (request: Request, preferTableFile?: boolean) => Promise<Response | null>;
};
type Job = { target: Target; aliases: string[] };
type Pointer = { file: string; etag: string };

const TABLE_PATH = z
  .string()
  .max(512)
  .regex(/^\/(?:published|user-images|api\/tts\/v1)\//);
const QUERY_KEYS = new Set(['v', 'componentRevision', 'w', 'shape']);
const BOARD_TYPES = new Set(['board', 'board-skin', 'board-custom-skin']);
const SMALL_FORMATS = new Set(['jpeg', 'webp']);

const SOURCE_TAG = 'X-Table-Source-ETag';
const FILE_PATH = 'X-Table-File';
const MAX_FILES = 128;
const MAX_BYTES = { webp: 2_000_000, pdf: 8_000_000 };
const SOURCE_TYPE = {
  webp: 'image/webp',
  pdf: 'application/pdf',
  board: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/jpeg',
  plan: 'image/jpeg',
};

function uniqueParameters(searchParams: URLSearchParams) {
  const keys = [...searchParams.keys()];
  return new Set(keys).size === keys.length && keys.every((key) => QUERY_KEYS.has(key));
}

function validShape({ pathname, searchParams }: URL) {
  if (!searchParams.has('shape')) {
    return true;
  }
  return searchParams.get('shape') === 'plan' && pathname.endsWith('.png');
}

function tableUrl(path: string, origin: string) {
  if (!TABLE_PATH.safeParse(path).success) {
    return null;
  }
  const url = new URL(path, origin);
  if (url.origin !== origin || url.pathname + url.search !== path) {
    return null;
  }
  return uniqueParameters(url.searchParams) && validShape(url) ? url : null;
}

function imageAt(pathname: string) {
  if (matchUserImagePath(pathname)) {
    return { path: pathname, assetType: 'cover' as const };
  }
  const published = matchPublishedPath(pathname);
  return published ? { path: pathname, ...published } : ttsImageTarget(pathname);
}

/* Only leaders retain public access to an older component revision.
 * Other publication tokens are hints and do not belong in the cache key. */
function sourceAt(url: URL, target: Artwork) {
  const source = new URL(target.path, url.origin);
  if (target.assetType !== 'faction-leader') {
    return url.searchParams.has('componentRevision') ? null : source;
  }
  const pin = url.searchParams.get('componentRevision') ?? url.searchParams.get('v');
  if (pin === null) {
    return source;
  }
  if (!z.uuid().safeParse(pin).success) {
    return null;
  }
  source.searchParams.set('componentRevision', pin);
  return source;
}

function imageAtSize(url: URL, source: URL): Publication | null {
  const width = publishedThumbnailWidth(url.searchParams.get('w'));
  if (!width || url.pathname !== source.pathname) {
    return null;
  }
  source.searchParams.set('w', String(width));
  return { source, format: 'webp' };
}

function publicCapture(target: Artwork) {
  if (target.assetType === 'cover') {
    return null;
  }
  const { capture } = PUBLICATION_TARGETS[target.assetType];
  return capture.output === 'image' ? capture : null;
}

/* Play loads the board's original JPEG. TTS can request PNG colours for a custom skin. */
function imagePublication(url: URL, source: URL, target: Artwork): Publication | null {
  const capture = publicCapture(target);
  if (BOARD_TYPES.has(target.assetType) && url.pathname === source.pathname) {
    return capture && { source, format: 'board', capture };
  }
  const render = tableImageRendering(url, target);
  if (!render) {
    return null;
  }
  if (render.format === 'png' && capture) {
    return { source, cover: false, format: 'png', capture };
  }
  return { source, cover: target.assetType === 'cover', ...render };
}

function publication(url: URL, target: Artwork, source: URL): Publication | null {
  const resize = url.searchParams.has('w');
  if (target.assetType === 'faction_sheet') {
    return resize ? null : { source, format: 'pdf' };
  }
  if (resize) {
    return target.assetType === 'cover' ? null : imageAtSize(url, source);
  }
  return imagePublication(url, source, target);
}

function tableTarget(path: string, origin: string): Target | null {
  const url = tableUrl(path, origin);
  if (!url) {
    return null;
  }
  if (url.pathname.startsWith('/api/tts/v1/skins/') && !url.search) {
    return { source: url, format: 'shade' };
  }
  const target = imageAt(url.pathname);
  if (!target || target.assetType === 'rulebook-first-page') {
    return null;
  }
  const source = sourceAt(url, target);
  return source && publication(url, target, source);
}

async function storeBoard(target: Board, response: Response, bucket: TableFileStore) {
  const bytes = await boundedBytes(response, target.capture.maxBytes);
  if (!completeJpeg(bytes, target.capture)) {
    return null;
  }
  return storeTableFile(bucket, bytes, 'jpg');
}

async function unchangedCover(target: Print, bytes: Uint8Array) {
  if (!target.cover || target.format !== 'jpeg') {
    return false;
  }
  return matchUserImagePath(target.source.pathname) === `${await sha256Hex(bytes)}.jpg`;
}

async function storeImage(target: Print, response: Response, env: TableArtEnv) {
  const bytes = await tableImageBytes(env.IMAGES, response, target);
  if (!bytes) {
    return null;
  }
  const extension = target.format === 'jpeg' ? 'jpg' : 'png';
  if (await unchangedCover(target, bytes)) {
    return target.source.pathname;
  }
  return storeTableFile(env.ASSET_BUCKET, bytes, extension);
}

async function storeSource(target: Publication, response: Response, env: TableArtEnv) {
  switch (target.format) {
    case 'webp':
    case 'pdf': {
      const bytes = await boundedBytes(response, MAX_BYTES[target.format]);
      return bytes.length ? storeTableFile(env.ASSET_BUCKET, bytes, target.format) : null;
    }
    case 'board':
      return storeBoard(target, response, env.ASSET_BUCKET);
    default:
      return storeImage(target, response, env);
  }
}

/* A stock skin is a public, immutable lighting map. The TTS handler alone validates its
 * fingerprint and skin name and computes the greyscale PNG from the public JPEG. */
async function shadedSkin(source: URL, env: TableArtEnv, cache: PublicCache): Promise<Pointer | null> {
  const response = await handleTtsSkin(new Request(source), env, cache, env.original);
  if (response.status !== 200 || response.headers.get('Content-Type') !== 'image/png') {
    await cancelBody(response);
    return null;
  }
  const file = await storeTableFile(env.ASSET_BUCKET, await boundedBytes(response, 8_000_000), 'png');
  return { file, etag: '' };
}

function matchesRevision({ searchParams }: URL, etag: string) {
  const pin = searchParams.get('componentRevision');
  if (!pin) {
    return true;
  }
  const width = searchParams.get('w');
  return etag === `"${width ? width + '-' : ''}${pin}"`;
}

function publicSource(target: Publication, response: Response) {
  if (!canStore(response) || response.headers.get('Content-Type') !== SOURCE_TYPE[target.format]) {
    return null;
  }
  const etag = response.headers.get('ETag');
  return etag && matchesRevision(target.source, etag) ? etag : null;
}

function publicRequest(source: URL, known: Pointer | null) {
  const request = new Request(source);
  if (known?.etag) {
    request.headers.set('If-None-Match', known.etag);
  }
  return request;
}

async function resolvePublication(target: Publication, env: TableArtEnv, known: Pointer | null) {
  const fullImage = target.format === 'jpeg' || target.format === 'board';
  const response = await env.original(publicRequest(target.source, known), fullImage);
  if (!response) {
    return null;
  }
  if (response.status === 304) {
    return response.headers.get('ETag') === known?.etag ? known : null;
  }
  const etag = publicSource(target, response);
  if (!etag) {
    await cancelBody(response);
    return null;
  }
  const published = response.headers.get(FILE_PATH);
  if (fullImage && published && isTableFilePath(published) && published.endsWith('.jpg')) {
    await cancelBody(response);
    return { file: published, etag };
  }
  const file = await storeSource(target, response, env);
  return file ? { file, etag } : null;
}

function cacheEntry(target: Target, cache: PublicCache) {
  const key = new URL(target.source);
  key.pathname = '/__table-art/' + target.format + key.pathname;
  return publicCacheKey(key, cache, 'tts');
}

function validPointer(file: string | null, etag: string | null) {
  if (!file || etag === null) {
    return null;
  }
  return isTableFilePath(file) || matchUserImagePath(file) ? { file, etag } : null;
}

async function cachedPointer(entry: Request, cache: PublicCache): Promise<Pointer | null> {
  const hit = await cache.storage.match(entry).catch(() => undefined);
  if (!hit) {
    return null;
  }
  const file = hit.headers.get(FILE_PATH);
  const etag = hit.headers.get(SOURCE_TAG);
  await cancelBody(hit);
  return validPointer(file, etag);
}

async function rememberPointer(entry: Request, cache: PublicCache, pointer: Pointer) {
  const response = new Response(null, {
    headers: {
      [FILE_PATH]: pointer.file,
      [SOURCE_TAG]: pointer.etag,
      'Cache-Control': `public, max-age=${PUBLIC_CACHE_SECONDS.png}`,
    },
  });
  await cache.storage.put(entry, response).catch(() => undefined);
}

async function currentPointer(target: Target, known: Pointer | null, env: TableArtEnv, cache: PublicCache) {
  if (target.format === 'shade') {
    return known ?? (await shadedSkin(target.source, env, cache));
  }
  return resolvePublication(target, env, known);
}

/* Cache only the pointer. A conditional public read keeps changes and removals visible
 * without downloading or encoding the same card on every visit. */
async function resolveTarget(target: Target, env: TableArtEnv, cache: PublicCache) {
  const entry = await cacheEntry(target, cache);
  const known = await cachedPointer(entry, cache);
  const result = await currentPointer(target, known, env, cache);
  if (result && result !== known) {
    await rememberPointer(entry, cache, result);
  }
  return result?.file;
}

function addJob(jobs: Map<string, Job>, target: Target, path: string) {
  const key = target.format + target.source.href;
  const job = jobs.get(key);
  if (job) {
    job.aliases.push(path);
  } else if (jobs.size < MAX_FILES) {
    jobs.set(key, { target, aliases: [path] });
  }
}

function collectJobs(paths: readonly string[], origin: string) {
  const jobs = new Map<string, Job>();
  for (const path of new Set(paths)) {
    const target = tableTarget(path, origin);
    if (target) {
      addJob(jobs, target, path);
    }
  }
  return jobs.values();
}

async function resolveJob(
  { target, aliases }: Job,
  env: TableArtEnv,
  cache: PublicCache,
  result: Record<string, string>,
  onFile?: (path: string, file: string) => void
) {
  const file = await resolveTarget(target, env, cache).catch(() => null);
  if (!file) {
    return;
  }
  for (const path of aliases) {
    result[path] = file;
    onFile?.(path, file);
  }
}

async function drain(queue: Job[], resolve: (job: Job) => Promise<void>, signal?: AbortSignal) {
  while (!signal?.aborted) {
    const job = queue.shift();
    if (!job) {
      return;
    }
    await resolve(job);
  }
}

export async function resolveTableArt(
  paths: readonly string[],
  env: TableArtEnv,
  cache: PublicCache,
  origin: string,
  signal?: AbortSignal,
  onFile?: (path: string, file: string) => void
): Promise<Record<string, string>> {
  /* A decoded skin alone holds four million pixels. Process large conversions one
   * at a time and overlap public reads for the small prints that dominate a deck. */
  const small: Job[] = [];
  const large: Job[] = [];
  for (const job of collectJobs(paths, origin)) {
    const queue = SMALL_FORMATS.has(job.target.format) ? small : large;
    queue.push(job);
  }
  const result: Record<string, string> = {};
  const resolve = (job: Job) => resolveJob(job, env, cache, result, onFile);
  await Promise.all([...Array.from({ length: 5 }, () => drain(small, resolve, signal)), drain(large, resolve, signal)]);
  return result;
}
