import { z } from 'zod';

import { publishedHref, publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import { LEADERS } from '../../src/shared/assetIds';
import { readBoundedJson, runWithDeadline } from './http';
import { pngDimensions, sameDimensions } from './image-inspection';
import { mediaFetcher } from './media-legacy';
import type { LegacyMediaEnv } from './media-legacy';
import { canStore, PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import { PUBLISHER_CACHE_TOKEN_METADATA_KEY } from './r2';
import { handleTtsRequest } from './tts';
import { cancelBody, readTarget, refusal, serveRead, TTS_HEADERS } from './tts-media';

/*
 * The cut and hinge coordinates refer to the 1600 × 801 shield print. Fold each wing around
 * its sloping hinge, then tilt the whole screen until all four corners touch the tabletop.
 */
export function shieldObj(): string {
  const outline = [
    [530, 58],
    [342, 45],
    [316, 159],
    [118, 225],
    [30, 665],
    [472, 752],
    [1128, 752],
    [1570, 665],
    [1482, 225],
    [1284, 159],
    [1258, 45],
    [1070, 58],
  ];
  const triangles = [
    [0, 1, 2],
    [0, 2, 5],
    [5, 2, 3],
    [5, 3, 4],
    [0, 5, 6],
    [0, 6, 11],
    [11, 9, 10],
    [11, 6, 9],
    [6, 8, 9],
    [6, 7, 8],
  ];
  const hinge = Math.atan2(58, 694);
  const fold = Math.PI / 4;
  const folded = outline.map(([u, v]) => {
    const x = u - 800;
    const y = 752 - v;
    const offset = Math.max(0, (Math.abs(x) - 328) * Math.cos(hinge) + y * Math.sin(hinge));
    const shift = offset * (1 - Math.cos(fold));
    return [x - Math.sign(x) * shift * Math.cos(hinge), y - shift * Math.sin(hinge), -offset * Math.sin(fold)];
  });
  const lean = Math.atan2(folded[4][1], -folded[4][2]);
  const unit = 0.006;
  const lines: string[] = [];
  for (const [x, y, z] of folded) {
    const up = y * Math.cos(lean) + z * Math.sin(lean);
    const back = z * Math.cos(lean) - y * Math.sin(lean);
    lines.push(`v ${(x * unit).toFixed(6)} ${(up * unit).toFixed(6)} ${(back * unit).toFixed(6)}`);
  }
  for (const [u, v] of outline) {
    lines.push(`vt ${u / 1600} ${1 - v / 801}`);
  }
  /**
   * Only the outside faces the board (+Z).
   * TTS culls these faces from the owner's seat.
   */
  for (const triangle of triangles) {
    const corners = triangle.map((i) => `${i + 1}/${i + 1}`);
    lines.push('f ' + corners.join(' '));
  }
  return lines.join('\n') + '\n';
}

/** Leave the panels clear for picking up and passing pieces through the locked screen. */
export function shieldFootObj(): string {
  const lines: string[] = [];
  for (const y of [0, 0.02]) {
    lines.push(`v -0.375 ${y} -0.04`, `v -0.375 ${y} 0.04`, `v 0.375 ${y} 0.04`, `v 0.375 ${y} -0.04`);
  }
  lines.push('f 1 3 2', 'f 1 4 3', 'f 5 6 7', 'f 5 7 8');
  for (let i = 1; i <= 4; i++) {
    const next = (i % 4) + 1;
    lines.push(`f ${i} ${next} ${i + 4}`, `f ${i + 4} ${next} ${next + 4}`);
  }
  return lines.join('\n') + '\n';
}

type ShieldEnv = LegacyMediaEnv &
  Parameters<typeof handleTtsRequest>[1] & {
    IMAGES: Pick<ImagesBinding, 'input' | 'text'>;
  };
type ReadToken = (request: Request) => Promise<Response | null>;
type ShieldContext = Pick<ExecutionContext, 'waitUntil'>;
type ShieldSources = { readToken: ReadToken; ctx: ShieldContext };
type ShieldServices = ShieldSources & { env: ShieldEnv; cache: PublicCache };
type ShieldArt = { id: string; revision: string; url: URL };
type Artwork = {
  base: ReadableStream<Uint8Array>;
  portrait: ReadableStream<Uint8Array>;
  crest: ReadableStream<Uint8Array>;
  name: string;
};

const revisionPattern = /^[0-9a-f]{64}$/;
const MAX_SHIELD_BYTES = 8 * 1024 * 1024;

const shieldData = z.object({
  shieldRevision: z.string().regex(revisionPattern).nullable(),
  token: z.string().nullable(),
  data: z.object({ name: z.string(), hero: z.object({ image: LEADERS }).optional() }),
});

function shieldPng(png: Uint8Array) {
  const size = pngDimensions(png);
  if (png.byteLength > MAX_SHIELD_BYTES || !sameDimensions(size, { widthPx: 1600, heightPx: 801 })) {
    return refusal(503);
  }
  return new Response(png, { headers: { ...TTS_HEADERS, 'Content-Type': 'image/png' } });
}

const artworkTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
function publicImage(response: Response | null): response is Response & { body: ReadableStream<Uint8Array> } {
  if (!response?.body) {
    return false;
  }
  return canStore(response) && artworkTypes.has(response.headers.get('Content-Type') ?? '');
}

function currentCrest(
  response: Response | null,
  etag: string
): response is Response & { body: ReadableStream<Uint8Array> } {
  return publicImage(response) && response.headers.get('ETag') === etag;
}

async function savedTexture(saved: R2ObjectBody) {
  if (saved.size > MAX_SHIELD_BYTES || saved.httpMetadata?.contentType !== 'image/png') {
    await saved.body.cancel();
    return refusal(503);
  }
  return shieldPng(await new Response(saved.body).bytes());
}

type ShieldRequest = (path: string) => Request;

/**
 * The publisher overwrites the crest in place.
 * Check its publication before reading the JPEG.
 */
async function crestTag(bucket: ShieldEnv['ASSET_BUCKET'], id: string, token: string) {
  const source = await bucket.head(publishedR2Key('faction-token', id));
  const publication = source?.customMetadata?.[PUBLISHER_CACHE_TOKEN_METADATA_KEY];
  if (!publication || token !== publishedHref('faction-token', id, publication)) {
    return null;
  }
  return source.httpEtag;
}

async function shieldArtwork(services: ShieldServices, art: ShieldArt, signal: AbortSignal) {
  const { env, cache } = services;
  const { url, id, revision } = art;
  const request = (path: string) => new Request(new URL(path, url.origin), { signal });
  const faction = await handleTtsRequest(request('/api/tts/v1/factions/' + id + '.json'), env, cache);
  if (!faction.ok) {
    return refusal(faction.status);
  }
  const { shieldRevision, token, data } = shieldData.parse(await readBoundedJson(faction, 4_000_000, signal));
  if (shieldRevision !== revision) {
    return refusal(404);
  }
  if (!token || !data.hero) {
    return refusal(404);
  }
  const etag = await crestTag(env.ASSET_BUCKET, id, token);
  if (!etag) {
    return refusal(503);
  }
  return await fetchArtwork(services, request, { name: data.name, portrait: data.hero.image, token, etag });
}

function portraitLayers(base: Response, portrait: Response, crest: Artwork['crest'], name: string) {
  if (!publicImage(base) || !publicImage(portrait)) {
    return null;
  }
  return { base: base.body, portrait: portrait.body, crest, name };
}

async function fetchArtwork(
  { env, cache, readToken, ctx }: ShieldServices,
  request: ShieldRequest,
  art: { name: string; portrait: string; token: string; etag: string }
): Promise<Artwork | Response> {
  /* Keep the artwork cache writes alive if a concurrent publication changed the crest. */
  const media = mediaFetcher(env, { ctx, cache: cache.storage });
  const [base, portrait, crest] = await Promise.all([
    media.fetch(request('/image/shield/shield-base.png')),
    media.fetch(request(art.portrait)),
    readToken(request(art.token)),
  ]);
  if (currentCrest(crest, art.etag)) {
    const artwork = portraitLayers(base, portrait, crest.body, art.name);
    if (artwork) {
      return artwork;
    }
  }
  await Promise.all([base, portrait, crest].map(cancelBody));
  return refusal(503);
}

function shieldLabel(images: ShieldEnv['IMAGES'], title: string) {
  const name = title.toUpperCase().replace(/\s+/g, ' ').slice(0, 100);
  return images
    .text(name, {
      font: { url: 'https://dune.zone/font/desdemona-black-regular.woff' },
      color: '#EFD887',
      size: Math.min(64, Math.floor(845 / name.length)),
    })
    .transform({ width: 527, height: 74, fit: 'scale-down' });
}

async function printShield(images: ShieldEnv['IMAGES'], art: Artwork) {
  const [canvas, frame] = art.base.tee();
  const [left, right] = art.crest.tee();
  const square = (stream: ReadableStream<Uint8Array>, size: number) =>
    images.input(stream).transform({ width: size, height: size, fit: 'cover' });
  const label = shieldLabel(images, art.name);
  const image = await images
    .input(canvas)
    .draw(square(left, 238), { left: 174, top: 339 })
    .draw(square(right, 238), { left: 1187, top: 339 })
    .draw(square(art.portrait, 292), { left: 652, top: 202 })
    .draw(frame, { left: 0, top: 0 })
    .draw(label, { top: 600 })
    .output({ format: 'image/png' });
  return await new Response(image.image()).bytes();
}

async function texture(services: ShieldServices, art: ShieldArt, signal: AbortSignal) {
  const { env } = services;
  /* A saved game may load on another edge after the name, portrait or crest has changed. */
  const key = `tts/v1/shields/${art.id}/${art.revision}.png`;
  const saved = await env.ASSET_BUCKET.get(key);
  if (saved) {
    return await savedTexture(saved);
  }
  const artwork = await shieldArtwork(services, art, signal);
  if (artwork instanceof Response) {
    return artwork;
  }
  const png = await printShield(env.IMAGES, artwork);
  const response = shieldPng(png);
  if (response.ok) {
    await env.ASSET_BUCKET.put(key, png, {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: 'image/png' },
    });
  }
  return response;
}

const models = new Map([
  ['/api/tts/v1/shield-foot.obj', shieldFootObj],
  ['/api/tts/v1/shield.obj', shieldObj],
]);

function shieldRoute(url: URL) {
  const model = models.get(url.pathname);
  if (model) {
    url.search = '';
    return model;
  }
  const match = /^\/api\/tts\/v1\/shields\/([a-z0-9]{32})\.png$/.exec(url.pathname);
  if (!match) {
    return null;
  }
  const id = match[1]!;
  const revisions = url.searchParams.getAll('v');
  const revision = revisions[0]!;
  if (revisions.length !== 1 || !revisionPattern.test(revision)) {
    return refusal(400);
  }
  url.search = '?v=' + revision;
  return { id, revision, url };
}

async function loadShield(route: ShieldArt | (() => string), services: ShieldServices) {
  if (typeof route === 'function') {
    return new Response(route(), { headers: { ...TTS_HEADERS, 'Content-Type': 'model/obj' } });
  }
  try {
    return await runWithDeadline(Date.now() + 15_000, (signal) => texture(services, route, signal));
  } catch {
    console.error(JSON.stringify({ event: 'tts_shield_failed' }));
    return refusal(503);
  }
}

export async function handleTtsShield(
  request: Request,
  env: ShieldEnv,
  cache: PublicCache,
  sources: ShieldSources
): Promise<Response> {
  const url = new URL(request.url);
  const route = readTarget(request, shieldRoute(url));
  if (route instanceof Response) {
    return route;
  }
  const response = await publicCachedResponse(
    cache,
    url,
    'tts',
    () => loadShield(route, { env, cache, ...sources }),
    () => PUBLIC_CACHE_SECONDS.png
  );
  return serveRead(request, response);
}
