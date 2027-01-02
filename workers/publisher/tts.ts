import { z } from 'zod';

import type { Point } from '../../src/shared/boards/schema';
import { CAPTURE_TYPES } from '../../src/shared/play/captureTypes';
import { mapBoardPaths } from '../../src/shared/play/ttsBoardPaths';
import type { BoardPaths } from '../../src/shared/play/ttsBoardPaths';
import { readBoundedJson, runWithDeadline } from './http';
import { sha256Hex } from './media-upload';
import { publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import type { SkinSources } from './tts-custom-skin';
import { ttsAsset, ttsCatalogue, ttsFaction, ttsRulebooks, ttsRuleset } from './tts-data';
import type { TtsQuery } from './tts-data';
import { MAX_TTS_FILE_PAGES, withTtsFiles } from './tts-files';
import type { TtsFileSources } from './tts-files';
import { cancelBody, readTarget, refusal, serveRead, TTS_HEADERS } from './tts-media';

const LIST_SECONDS = 15 * 60;
const PIECE_SECONDS = 60 * 60;
const GEOMETRY_SECONDS = 86_400;
const GEOMETRY_HEADER = 'X-TTS-Geometry';
const MAX_GEOMETRY_BYTES = 8 * 1024 * 1024;

type GeometryBucket = Pick<R2Bucket, 'head' | 'get' | 'put'>;
type GeometryStore = { url: URL; cache: PublicCache; bucket: GeometryBucket };
type TtsEnv = Pick<Env, 'CONVEX_CLOUD_BASE_URL'> & { ASSET_BUCKET: GeometryBucket };
type TtsSources = TtsFileSources & SkinSources;

const captures: readonly string[] = CAPTURE_TYPES;
type Read = { seconds: number; load: (query: TtsQuery) => Promise<unknown> };

/* Each route names one public projection. The client can never supply a query name or a request body. */
function route(path: string): Read | null {
  if (path === '/api/tts/v1/catalogue.json') {
    return { seconds: LIST_SECONDS, load: ttsCatalogue };
  }
  const books = /^\/api\/tts\/v1\/rulebooks\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(path)?.[1];
  if (books) {
    return { seconds: LIST_SECONDS, load: (query) => ttsRulebooks(query, books) };
  }
  const item = /^\/api\/tts\/v1\/(rulesets|factions)\/([a-z0-9]{32})\.json$/.exec(path);
  if (item) {
    const id = item[2]!;
    return item[1] === 'rulesets'
      ? { seconds: LIST_SECONDS, load: (query) => ttsRuleset(query, id) }
      : { seconds: PIECE_SECONDS, load: (query) => ttsFaction(query, id) };
  }
  return assetRoute(path);
}

function assetRoute(path: string): Read | null {
  const asset = /^\/api\/tts\/v1\/assets\/([a-z-]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.json$/.exec(path);
  if (asset && captures.includes(asset[1]!)) {
    return { seconds: PIECE_SECONDS, load: (query) => ttsAsset(query, asset[1]!, asset[2]!) };
  }
  return null;
}

/* A missing piece still needs an explicit null value in a successful response. */
const publicQueryResult = z.object({
  status: z.literal('success'),
  value: z.unknown().nonoptional(),
});

function readPublic(origin: string, signal: AbortSignal, fetcher: typeof fetch): TtsQuery {
  return async (path, args) => {
    const response = await fetcher(new URL('/api/query', origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, args, format: 'json' }),
      signal,
    });
    if (!response.ok) {
      await cancelBody(response);
      throw new Error('Public query failed');
    }
    const result = await readBoundedJson(response, 4_000_000, signal);
    return publicQueryResult.parse(result).value;
  };
}

async function saveGeometry(bucket: GeometryBucket, key: string, hash: string, generated: Uint8Array) {
  if (generated.byteLength > MAX_GEOMETRY_BYTES) {
    throw new Error('The board geometry exceeds the size limit.');
  }
  if (!(await bucket.head(key))) {
    await bucket.put(key, generated, {
      onlyIf: { etagDoesNotMatch: '*' },
      sha256: hash,
      httpMetadata: { contentType: 'application/json' },
    });
  }
  return new Response(generated);
}

async function loadGeometry(bucket: GeometryBucket, key: string, hash: string) {
  const stored = await bucket.get(key);
  if (!stored) {
    return refusal(404);
  }
  if (stored.size > MAX_GEOMETRY_BYTES) {
    await stored.body.cancel();
    throw new Error('The saved board geometry exceeds the size limit.');
  }
  const bytes = new Uint8Array(await new Response(stored.body).arrayBuffer());
  if ((await sha256Hex(bytes)) !== hash) {
    throw new Error('The saved board geometry differs from the requested model.');
  }
  return new Response(bytes);
}

/*
 * The manifest comes first and warms one edge entry for all of its territory requests.
 * Only coordinates from a published board can populate R2. A model URL can only read them.
 */
async function geometryResponse({ url, cache, bucket }: GeometryStore, hash: string, generated?: Uint8Array) {
  const key = `tts/v1/geometry/${hash}.json`;
  return await publicCachedResponse(
    cache,
    new URL('/' + key, url),
    'tts',
    () => (generated ? saveGeometry(bucket, key, hash, generated) : loadGeometry(bucket, key, hash)),
    () => GEOMETRY_SECONDS
  );
}

async function boardManifest(store: GeometryStore, slug: string, query: TtsQuery) {
  const result = await (await import('./tts-board')).ttsBoard(query, slug);
  if (!result) {
    return refusal(404);
  }
  const { geometry, ...board } = result;
  const response = await geometryResponse(store, geometry.hash, geometry.bytes);
  await response.body?.cancel();
  /* Only the edge needs the geometry key to export a cached board's models. */
  return Response.json(board, { headers: { ...TTS_HEADERS, [GEOMETRY_HEADER]: geometry.hash } });
}

async function modelResponse(store: GeometryStore, model: RegExpExecArray) {
  const [, hash, index, skin] = model;
  const response = await geometryResponse(store, hash!);
  if (!response.ok) {
    return response;
  }
  const rings = (await response.json()) as Point[][][];
  const shape = rings[Number(index)];
  if (!shape) {
    return refusal(404);
  }
  const { terrainObj } = await import('./tts-terrain');
  return new Response(terrainObj(shape, Boolean(skin)), { headers: { ...TTS_HEADERS, 'Content-Type': 'model/obj' } });
}

type Endpoint = { seconds: number; load: (signal: AbortSignal) => Promise<Response>; filesIncluded?: boolean };

async function catalogueResponse(value: Promise<unknown>) {
  const data = await value;
  return data === null ? refusal(404) : Response.json(data, { headers: TTS_HEADERS });
}

function endpoint(
  url: URL,
  env: TtsEnv,
  cache: PublicCache,
  fetcher: typeof fetch,
  sources?: TtsSources
): Endpoint | null {
  const board = /^\/api\/tts\/v1\/boards\/([a-z0-9-]{1,160})\.json$/.exec(url.pathname);
  const model = /^\/api\/tts\/v1\/boards\/([0-9a-f]{64})\/(0|[1-9]\d{0,2})(-skin)?\.obj$/.exec(url.pathname);
  const store = { url, cache, bucket: env.ASSET_BUCKET };
  if (model) {
    return { seconds: GEOMETRY_SECONDS, load: () => modelResponse(store, model) };
  }
  const query = (signal: AbortSignal) => readPublic(env.CONVEX_CLOUD_BASE_URL, signal, fetcher);
  if (board) {
    return {
      seconds: LIST_SECONDS,
      load: (signal) => boardManifest(store, board[1]!, query(signal)),
    };
  }
  const skin = /^\/api\/tts\/v1\/custom-skins\/([a-z0-9-]{1,160})\/([a-z0-9-]{1,160})\.json$/.exec(url.pathname);
  if (sources && skin && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(skin[2])) {
    return {
      seconds: LIST_SECONDS,
      filesIncluded: true,
      load: async (signal) => {
        const { lookupSkin } = await import('./tts-custom-skin');
        return catalogueResponse(
          lookupSkin({
            boardSlug: skin[1],
            skinSlug: skin[2],
            query: query(signal),
            bucket: store.bucket,
            sources,
            signal,
          })
        );
      },
    };
  }
  const read = route(url.pathname);
  return (
    read && {
      seconds: read.seconds,
      load: (signal) => catalogueResponse(read.load(query(signal))),
    }
  );
}

async function loadEndpoint(endpoint: Endpoint, deadline: number) {
  try {
    return await runWithDeadline(deadline, endpoint.load);
  } catch {
    console.error(JSON.stringify({ event: 'tts_catalogue_failed' }));
    return refusal(503, { 'Retry-After': '30' });
  }
}

/* Only a snapshot produced by this route may select the geometry or the file cache key.
 * A new edge can rebuild the same snapshot. If it has changed, Lua keeps the first page
 * and its original URLs instead of shifting the next page into the wrong draft. */
async function filePage(
  base: Response,
  store: GeometryStore,
  sources: TtsFileSources,
  page: number,
  seconds: number,
  deadline: number
) {
  const { url, bucket, cache } = store;
  const bytes = await base.bytes();
  /* A pin covers the page order too. Older edges grouped crests in catalogue order. */
  const digest = await sha256Hex(bytes);
  const snapshot = url.pathname.startsWith('/api/tts/v1/rulesets/')
    ? await sha256Hex(new TextEncoder().encode(`linked-families-v1:${digest}`))
    : digest;
  const pin = url.searchParams.get('snapshot');
  if (page > 1 && pin !== null && pin !== snapshot) {
    return refusal(409);
  }
  const hash = base.headers.get(GEOMETRY_HEADER);
  const geometry = hash ? { hash, read: async () => (await geometryResponse(store, hash)).bytes() } : undefined;
  const key = new URL(url);
  key.search = '?files=' + page + '&snapshot=' + snapshot;
  return publicCachedResponse(
    cache,
    key,
    'tts',
    () =>
      withTtsFiles(JSON.parse(new TextDecoder().decode(bytes)), bucket, sources, {
        page,
        snapshot,
        deadline,
        geometry,
      }),
    () => seconds
  );
}

/* TTS stalls while decoding thousands of point arrays. Compact only the outgoing
 * copy so old saves use the same cached board and territory files. */
async function compactBoard(response: Response) {
  const board = (await response.json()) as BoardPaths;
  mapBoardPaths(board, (path) => (typeof path === 'string' ? path : path.flat().join(',')));
  const headers = new Headers(response.headers);
  for (const key of ['Content-Length', 'Content-Encoding', 'ETag']) {
    headers.delete(key);
  }
  return Response.json(board, { headers });
}

export async function handleTtsRequest(
  request: Request,
  env: TtsEnv,
  cache: PublicCache,
  fetcher: typeof fetch = fetch,
  fileSources?: TtsSources
): Promise<Response> {
  const deadline = Date.now() + 15_000;
  const url = new URL(request.url);
  const target = readTarget(request, endpoint(url, env, cache, fetcher, fileSources));
  if (target instanceof Response) {
    return target;
  }
  /* Every file page and the old starter share one read of the public catalogue. */
  const base = new URL(url);
  base.search = '';
  const response = await publicCachedResponse(
    cache,
    base,
    'tts',
    () => loadEndpoint(target, deadline),
    () => target.seconds
  );
  const page = Number(url.searchParams.get('files'));
  const board = url.pathname.startsWith('/api/tts/v1/boards/');
  const last = board ? 1 : MAX_TTS_FILE_PAGES;
  const include = url.pathname.endsWith('.json') && Number.isInteger(page) && page >= 1 && page <= last;
  if (fileSources && response.ok && include && !target.filesIncluded) {
    const store = { url, cache, bucket: env.ASSET_BUCKET };
    const result = await filePage(response, store, fileSources, page, target.seconds, deadline);
    if (board && result.ok && url.searchParams.get('paths') === 'csv') {
      return serveRead(request, await compactBoard(result));
    }
    return serveRead(request, result);
  }
  response.headers.delete(GEOMETRY_HEADER);
  return serveRead(request, response);
}
