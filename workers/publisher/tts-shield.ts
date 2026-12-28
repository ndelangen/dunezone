import { z } from 'zod';

import { publishedHref, publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import { LEADERS } from '../../src/shared/assetIds';
import { readBoundedJson, runWithDeadline } from './http';
import { pngDimensions } from './image-inspection';
import { mediaFetcher } from './media-legacy';
import type { LegacyMediaEnv } from './media-legacy';
import { PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import { PUBLISHER_CACHE_TOKEN_METADATA_KEY } from './r2';
import { handleTtsRequest } from './tts';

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
  // Only the outside faces the board (+Z). TTS culls these faces from the owner's seat.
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
const headers = { 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };
const revisionPattern = /^[0-9a-f]{64}$/;
const MAX_SHIELD_BYTES = 8 * 1024 * 1024;

const shieldData = z.object({
  shieldRevision: z.string().regex(revisionPattern).nullable(),
  token: z.string().nullable(),
  data: z.object({ name: z.string(), hero: z.object({ image: LEADERS }).optional() }),
});

function failure(status: number) {
  return new Response(null, { status, headers: { ...headers, 'Cache-Control': 'no-store' } });
}

function shieldPng(png: Uint8Array) {
  const size = pngDimensions(png);
  if (png.byteLength > MAX_SHIELD_BYTES || size.widthPx !== 1600 || size.heightPx !== 801) {
    return failure(503);
  }
  return new Response(png, { headers: { ...headers, 'Content-Type': 'image/png' } });
}

function publicImage(response: Response | null): response is Response & { body: ReadableStream<Uint8Array> } {
  return (
    !!response?.body &&
    response.status === 200 &&
    /^image\/(png|jpeg|webp)$/.test(response.headers.get('Content-Type') ?? '') &&
    !response.headers.has('Set-Cookie') &&
    !response.headers.has('Vary') &&
    !/\b(private|no-store|no-cache)\b/i.test(response.headers.get('Cache-Control') ?? '')
  );
}

/* The holes in the print crop the portraits. Fetch the leader from the media catalogue
 * and the crest from this faction's publication, as the sheet renderer does. */
async function texture(
  url: URL,
  id: string,
  revision: string,
  env: ShieldEnv,
  cache: PublicCache,
  readToken: ReadToken,
  ctx: ShieldContext,
  signal: AbortSignal
) {
  /* A saved game may load on another edge after the name, portrait or crest has changed. */
  const key = `tts/v1/shields/${id}/${revision}.png`;
  const saved = await env.ASSET_BUCKET.get(key);
  if (saved) {
    if (saved.size > MAX_SHIELD_BYTES || saved.httpMetadata?.contentType !== 'image/png') {
      await saved.body.cancel();
      return failure(503);
    }
    return shieldPng(await new Response(saved.body).bytes());
  }
  const request = (path: string) => new Request(new URL(path, url.origin), { signal });
  const faction = await handleTtsRequest(request('/api/tts/v1/factions/' + id + '.json'), env, cache);
  if (!faction.ok) {
    return failure(faction.status);
  }
  const { shieldRevision, token, data } = shieldData.parse(await readBoundedJson(faction, 4_000_000, signal));
  if (shieldRevision !== revision || !token || !data.hero) {
    return failure(404);
  }
  /* The publisher overwrites the token in place. Check its publication and make sure
   * the public response still has the same ETag if a publish races this request. */
  const source = await env.ASSET_BUCKET.head(publishedR2Key('faction-token', id));
  const publication = source?.customMetadata?.[PUBLISHER_CACHE_TOKEN_METADATA_KEY];
  if (!source || !publication || token !== publishedHref('faction-token', id, publication)) {
    return failure(503);
  }
  // A crest may change while we read it. Keep the two artwork cache writes
  // alive even when this request refuses the mismatched crest and returns early.
  const media = mediaFetcher(env, { ctx, cache: cache.storage });
  const [base, portrait, crest] = await Promise.all([
    media.fetch(request('/image/shield/shield-base.png')),
    media.fetch(request(data.hero.image)),
    readToken(request(token)),
  ]);
  if (
    !publicImage(base) ||
    !publicImage(portrait) ||
    !publicImage(crest) ||
    crest.headers.get('ETag') !== source.httpEtag
  ) {
    await Promise.all([base.body?.cancel(), portrait.body?.cancel(), crest?.body?.cancel()]);
    return failure(503);
  }
  const [canvas, frame] = base.body.tee();
  const [left, right] = crest.body.tee();
  const square = (stream: ReadableStream<Uint8Array>, size: number) =>
    env.IMAGES.input(stream).transform({ width: size, height: size, fit: 'cover' });
  const name = data.name.toUpperCase().replace(/\s+/g, ' ').slice(0, 100);
  const label = env.IMAGES.text(name, {
    font: { url: 'https://dune.zone/font/desdemona-black-regular.woff' },
    color: '#EFD887',
    size: Math.min(64, Math.floor(845 / name.length)),
  }).transform({ width: 527, height: 74, fit: 'scale-down' });
  const image = await env.IMAGES.input(canvas)
    .draw(square(left, 238), { left: 174, top: 339 })
    .draw(square(right, 238), { left: 1187, top: 339 })
    .draw(square(portrait.body, 292), { left: 652, top: 202 })
    .draw(frame, { left: 0, top: 0 })
    .draw(label, { top: 600 })
    .output({ format: 'image/png' });
  const png = await new Response(image.image()).bytes();
  const response = shieldPng(png);
  if (response.ok) {
    await env.ASSET_BUCKET.put(key, png, {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: 'image/png' },
    });
  }
  return response;
}

export async function handleTtsShield(
  request: Request,
  env: ShieldEnv,
  cache: PublicCache,
  readToken: ReadToken,
  ctx: ShieldContext
): Promise<Response> {
  const url = new URL(request.url);
  const foot = url.pathname === '/api/tts/v1/shield-foot.obj';
  const model = foot || url.pathname === '/api/tts/v1/shield.obj';
  const id = /^\/api\/tts\/v1\/shields\/([a-z0-9]{32})\.png$/.exec(url.pathname)?.[1];
  if (!model && !id) {
    return failure(404);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    const response = failure(405);
    response.headers.set('Allow', 'GET, HEAD');
    return response;
  }
  const revisions = url.searchParams.getAll('v');
  const revision = revisions[0] ?? '';
  if (id && (revisions.length !== 1 || !revisionPattern.test(revision))) {
    return failure(400);
  }
  url.search = model ? '' : '?v=' + revision;
  const response = await publicCachedResponse(
    cache,
    url,
    'tts',
    async () => {
      if (!id) {
        return new Response(foot ? shieldFootObj() : shieldObj(), {
          headers: { ...headers, 'Content-Type': 'model/obj' },
        });
      }
      try {
        return await runWithDeadline(Date.now() + 15_000, (signal) =>
          texture(url, id, revision, env, cache, readToken, ctx, signal)
        );
      } catch {
        console.error(JSON.stringify({ event: 'tts_shield_failed' }));
        return failure(503);
      }
    },
    () => PUBLIC_CACHE_SECONDS.png
  );
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
