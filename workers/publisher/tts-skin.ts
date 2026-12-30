import { PNG } from 'pdf-lib/es/utils/png';

import { publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { SKINS, SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { jpegProfile, pngDimensions } from './image-inspection';
import type { ImageDimensions } from './image-inspection';
import { PUBLIC_CACHE_SECONDS, canStore, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import { encodePngRows } from './tts-png';

const headers = { 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };
const size = SKIN_IMAGE_SIZE;
const skinNames: readonly string[] = SKINS;
const path = /^\/api\/tts\/v1\/skins\/([a-f0-9]{64})\.([a-z0-9]+)\.png$/;

function failure(status: number) {
  const response = new Response(null, { status, headers });
  response.headers.set('Cache-Control', 'no-store');
  if (status === 405) {
    response.headers.set('Allow', 'GET, HEAD');
  }
  return response;
}

/* The skin holds shade in red and a surface normal in green and blue. Apply Play's key and ambient
 * lights once. Every territory shares this single-channel texture, tinted by its own OBJ in TTS. */
function shadeRows(rgb: Uint8Array) {
  if (rgb.length !== size * size * 3) {
    throw new Error('Expected one RGB pixel per skin sample.');
  }
  const rows = new Uint8Array((size + 1) * size);
  const key = 3.1 / Math.hypot(-4, 9, 5);
  const ambient = 1.25;
  const flat = ambient + 9 * key;
  let index = 0;
  let target = 0;
  for (let row = 0; row < size; row++) {
    rows[target++] = 0; /* Unfiltered PNG scanline. */
    for (let column = 0; column < size; column++) {
      const shade = (rgb[index++]! * 2) / 255;
      const x = (rgb[index++]! * 2) / 255 - 1;
      const z = (rgb[index++]! * 2) / 255 - 1;
      const y = Math.sqrt(Math.max(0, 1 - x * x - z * z));
      const light = ambient + key * Math.max(0, -4 * x + 9 * y + 5 * z);
      /* Leave headroom for sunlit slopes when converting linear brightness to the diffuse map. */
      rows[target++] = Math.min(255, Math.round(243 * Math.sqrt((shade * light) / flat)));
    }
  }
  return rows;
}

type SkinEnv = { IMAGES: Pick<ImagesBinding, 'input'> };
type Original = (request: Request) => Promise<Response | null>;

function isSkinSize({ widthPx, heightPx }: ImageDimensions) {
  return widthPx === size && heightPx === size;
}

async function convertSkin(jpeg: Uint8Array, env: SkinEnv) {
  if (!isSkinSize(jpegProfile(jpeg))) {
    return failure(503);
  }
  /* The local Images binding can emit PNG but cannot return raw RGB. */
  const decoded = await env.IMAGES.input(new Response(jpeg).body!).output({ format: 'image/png' });
  const bytes = await new Response(decoded.image()).bytes();
  if (!isSkinSize(pngDimensions(bytes))) {
    return failure(503);
  }
  const png = encodePngRows(shadeRows(PNG.load(bytes).rgbChannel), size, size, 0);
  return new Response(png, {
    headers: { ...headers, 'Content-Type': 'image/png', 'Content-Length': String(png.byteLength) },
  });
}

async function readSkin(published: URL, original: Original, env: SkinEnv) {
  try {
    const source = await original(new Request(published));
    if (!source) {
      return failure(404);
    }
    if (!canStore(source) || source.headers.get('Content-Type') !== 'image/jpeg') {
      await source.body?.cancel();
      return failure(source.status === 404 ? 404 : 503);
    }
    return await convertSkin(await source.bytes(), env);
  } catch {
    console.error(JSON.stringify({ event: 'tts_skin_failed' }));
    return failure(503);
  }
}

export async function handleTtsSkin(request: Request, env: SkinEnv, cache: PublicCache, original: Original) {
  const url = new URL(request.url);
  const match = path.exec(url.pathname);
  if (!match || !skinNames.includes(match[2])) {
    return failure(404);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return failure(405);
  }
  url.search = '';
  const published = new URL(publishedPath('board-skin', `${match[1]}.${match[2]}`), url);
  const response = await publicCachedResponse(
    cache,
    url,
    'tts',
    () => readSkin(published, original, env),
    () => PUBLIC_CACHE_SECONDS.png
  );
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
