import { z } from 'zod';

import { matchPublishedPath, PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import { publishedThumbnailWidth } from '../../src/shared/asset-publishing/publishedThumbnail';
import { isTableFilePath } from '../../src/shared/tableFiles';
import { matchUserImagePath } from '../../src/shared/user-images/contract';
import { jpegProfile, sameDimensions } from './image-inspection';
import { sha256Hex } from './media-upload';
import { canStore, publicCacheKey, PUBLIC_CACHE_SECONDS } from './public-cache';
import type { PublicCache } from './public-cache';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import { boundedBytes, tableImageBytes, tableImageRendering, ttsImageTarget } from './tts-images';
import type { TableImage, TtsImages } from './tts-images';
import { cancelBody } from './tts-media';
import { handleTtsSkin } from './tts-skin';

export type TableArtEnv = TtsImages & { ASSET_BUCKET: TableFileStore };
type Publication = { source: URL } & (
  | TableImage
  | { format: 'board'; capture: { widthPx: number; heightPx: number; maxBytes: number } }
  | { format: 'webp' | 'pdf' }
);
type Target = Publication | { format: 'shade'; source: URL };
type Job = { target: Target; aliases: string[] };

const SOURCE_TAG = 'X-Table-Source-ETag';
const FILE_PATH = 'X-Table-File';
const MAX_FILES = 128;
const MAX_SHEET_BYTES = 8_000_000;

function imageAt(pathname: string) {
  if (matchUserImagePath(pathname)) {
    return { path: pathname, assetType: 'cover' as const };
  }
  const published = matchPublishedPath(pathname);
  return published ? { path: pathname, ...published } : ttsImageTarget(pathname);
}

/* Only leaders retain public access to an older component revision.
 * All other publication tokens are hints and do not belong in the cache key. */
function sourceAt(url: URL, path: string, leader: boolean) {
  const source = new URL(path, url.origin);
  const pin = url.searchParams.get('componentRevision') ?? (leader ? url.searchParams.get('v') : null);
  if (pin !== null) {
    if (!leader || !z.uuid().safeParse(pin).success) {
      return null;
    }
    source.searchParams.set('componentRevision', pin);
  }
  return source;
}

function imageAtSize(url: URL, source: URL, target: NonNullable<ReturnType<typeof imageAt>>): Target | null {
  const width = publishedThumbnailWidth(url.searchParams.get('w'));
  if (
    !width ||
    url.pathname !== source.pathname ||
    target.assetType === 'cover' ||
    target.assetType === 'faction_sheet'
  ) {
    return null;
  }
  source.searchParams.set('w', String(width));
  return { source, format: 'webp' };
}

function tableTarget(path: string, origin: string): Target | null {
  if (path.length > 512 || !/^\/(?:published|user-images|api\/tts\/v1)\//.test(path)) {
    return null;
  }
  const url = new URL(path, origin);
  const params = url.searchParams;
  if (url.origin !== origin || url.pathname + url.search !== path) {
    return null;
  }
  for (const key of params.keys()) {
    if (!['v', 'componentRevision', 'w', 'shape'].includes(key) || params.getAll(key).length !== 1) {
      return null;
    }
  }
  if (params.has('shape') && (params.get('shape') !== 'plan' || !url.pathname.endsWith('.png'))) {
    return null;
  }
  if (url.pathname.startsWith('/api/tts/v1/skins/') && !url.search) {
    return { source: url, format: 'shade' };
  }
  const target = imageAt(url.pathname);
  if (!target || target.assetType === 'rulebook-first-page') {
    return null;
  }
  const source = sourceAt(url, target.path, target.assetType === 'faction-leader');
  if (!source) {
    return null;
  }
  if (params.has('w')) {
    return imageAtSize(url, source, target);
  }
  if (target.assetType === 'faction_sheet') {
    return { source, format: 'pdf' };
  }
  const cover = target.assetType === 'cover';
  const capture = cover ? null : PUBLICATION_TARGETS[target.assetType].capture;
  const render = tableImageRendering(url, target);
  if (capture?.output === 'image') {
    if (render?.format === 'png') {
      return { source, cover, format: 'png', capture };
    }
    if (['board', 'board-skin', 'board-custom-skin'].includes(target.assetType) && url.pathname === source.pathname) {
      return { source, format: 'board', capture };
    }
  }
  return render && { source, cover, ...render };
}

async function storeSource(target: Publication, response: Response, env: TableArtEnv) {
  const type = response.headers.get('Content-Type');
  const expected = target.format === 'webp' ? 'image/webp' : target.format === 'pdf' ? 'application/pdf' : 'image/jpeg';
  if (type !== expected) {
    await cancelBody(response);
    return null;
  }
  switch (target.format) {
    case 'webp':
    case 'pdf': {
      const bytes = await boundedBytes(response, target.format === 'webp' ? 2_000_000 : MAX_SHEET_BYTES);
      return bytes.length ? storeTableFile(env.ASSET_BUCKET, bytes, target.format) : null;
    }
    case 'board': {
      const bytes = await boundedBytes(response, target.capture.maxBytes);
      if (!sameDimensions(jpegProfile(bytes), target.capture) || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
        return null;
      }
      return storeTableFile(env.ASSET_BUCKET, bytes, 'jpg');
    }
    default: {
      const bytes = await tableImageBytes(env.IMAGES, response, target);
      if (!bytes) {
        return null;
      }
      if (
        target.cover &&
        target.format === 'jpeg' &&
        matchUserImagePath(target.source.pathname) === `${await sha256Hex(bytes)}.jpg`
      ) {
        return target.source.pathname;
      }
      return storeTableFile(env.ASSET_BUCKET, bytes, target.format === 'jpeg' ? 'jpg' : 'png');
    }
  }
}

/* A stock skin is a public, immutable lighting map. The TTS handler alone validates its
 * fingerprint and skin name and computes the greyscale PNG from the public JPEG. */
async function shadedSkin(source: URL, env: TableArtEnv, cache: PublicCache) {
  const response = await handleTtsSkin(new Request(source), env, cache, env.original);
  if (response.status !== 200 || response.headers.get('Content-Type') !== 'image/png') {
    await cancelBody(response);
    return null;
  }
  return storeTableFile(env.ASSET_BUCKET, await boundedBytes(response, 8_000_000), 'png');
}

async function resolvePublication(target: Publication, env: TableArtEnv, etag?: string) {
  const headers = etag ? { 'If-None-Match': etag } : undefined;
  const response = await env.original(new Request(target.source, { headers }));
  const current = response?.headers.get('ETag');
  if (response?.status === 304 && etag && etag === current) {
    return 'unchanged';
  }
  if (!response || !current || !canStore(response)) {
    await cancelBody(response);
    return null;
  }
  const pin = target.source.searchParams.get('componentRevision');
  const width = target.source.searchParams.get('w');
  if (pin && current !== `"${width ? width + '-' : ''}${pin}"`) {
    await cancelBody(response);
    return null;
  }
  const file = await storeSource(target, response, env);
  return { file, current };
}

/* Cache only the pointer. A conditional public read keeps changes and removals visible
 * without downloading or encoding the same card on every visit. */
async function resolveTarget(target: Target, env: TableArtEnv, cache: PublicCache) {
  const key = new URL(target.source);
  key.pathname = '/__table-art/' + target.format + key.pathname;
  const entry = await publicCacheKey(key, cache, 'tts');
  const hit = await cache.storage.match(entry).catch(() => undefined);
  const known = hit?.headers.get(FILE_PATH);
  const etag = hit?.headers.get(SOURCE_TAG);
  await cancelBody(hit);
  const file = known && (isTableFilePath(known) || matchUserImagePath(known)) ? known : null;
  if (file && target.format === 'shade') {
    return file;
  }
  const result =
    target.format === 'shade'
      ? { file: await shadedSkin(target.source, env, cache), current: '' }
      : await resolvePublication(target, env, file && etag ? etag : undefined);
  if (result === 'unchanged') {
    return file;
  }
  if (result?.file) {
    const pointer = new Response(null, {
      headers: {
        [FILE_PATH]: result.file,
        [SOURCE_TAG]: result.current,
        'Cache-Control': `public, max-age=${PUBLIC_CACHE_SECONDS.png}`,
      },
    });
    await cache.storage.put(entry, pointer).catch(() => undefined);
  }
  return result?.file;
}

export async function resolveTableArt(
  paths: readonly string[],
  env: TableArtEnv,
  cache: PublicCache,
  origin: string
): Promise<Record<string, string>> {
  const jobs = new Map<string, Job>();
  for (const path of new Set(paths)) {
    const target = tableTarget(path, origin);
    if (!target) {
      continue;
    }
    const key = target.format + target.source.href;
    const job = jobs.get(key);
    if (job) {
      job.aliases.push(path);
    } else if (jobs.size < MAX_FILES) {
      jobs.set(key, { target, aliases: [path] });
    }
  }
  const result: Record<string, string> = {};
  async function resolve({ target, aliases }: Job) {
    const file = await resolveTarget(target, env, cache).catch(() => null);
    if (file) {
      for (const path of aliases) {
        result[path] = file;
      }
    }
  }
  /* A decoded skin alone holds four million pixels. Process large conversions one
   * at a time and overlap public reads for the small prints that dominate a deck. */
  const small: Job[] = [];
  const large: Job[] = [];
  for (const job of jobs.values()) {
    const { format } = job.target;
    (format === 'jpeg' || format === 'webp' ? small : large).push(job);
  }
  async function drain(queue: Job[]) {
    for (let job = queue.shift(); job; job = queue.shift()) {
      await resolve(job);
    }
  }
  await Promise.all([...Array.from({ length: 5 }, () => drain(small)), drain(large)]);
  return result;
}
