import { PNG } from 'pdf-lib/es/utils/png';

import { publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { SKINS, SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { jpegProfile, pngDimensions } from './image-inspection';
import { PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';
import { encodePngRows } from './tts-png';

const headers = { 'X-Robots-Tag': 'noindex', 'X-Content-Type-Options': 'nosniff' };
const size = SKIN_IMAGE_SIZE;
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
    rows[target++] = 0; // Unfiltered PNG scanline.
    for (let column = 0; column < size; column++) {
      const shade = (rgb[index++]! * 2) / 255;
      const x = (rgb[index++]! * 2) / 255 - 1;
      const z = (rgb[index++]! * 2) / 255 - 1;
      const y = Math.sqrt(Math.max(0, 1 - x * x - z * z));
      const light = ambient + key * Math.max(0, -4 * x + 9 * y + 5 * z);
      // Leave headroom for sunlit slopes when converting linear brightness to the diffuse map.
      rows[target++] = Math.min(255, Math.round(243 * Math.sqrt((shade * light) / flat)));
    }
  }
  return rows;
}

export async function handleTtsSkin(
  request: Request,
  env: { IMAGES: Pick<ImagesBinding, 'input'> },
  cache: PublicCache,
  original: (request: Request) => Promise<Response | null>
) {
  const url = new URL(request.url);
  const match = path.exec(url.pathname);
  if (!match || !SKINS.some((skin) => skin === match[2])) {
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
    async () => {
      try {
        const source = await original(new Request(published));
        if (
          source?.status !== 200 ||
          source.headers.get('Content-Type') !== 'image/jpeg' ||
          source.headers.has('Set-Cookie') ||
          source.headers.has('Vary') ||
          /\b(private|no-store|no-cache)\b/i.test(source.headers.get('Cache-Control') ?? '')
        ) {
          await source?.body?.cancel();
          return failure(!source || source.status === 404 ? 404 : 503);
        }
        const jpeg = await source.bytes();
        const { widthPx, heightPx } = jpegProfile(jpeg);
        if (widthPx !== size || heightPx !== size) {
          return failure(503);
        }
        // The local Images binding can emit PNG but cannot return raw RGB.
        const decoded = await env.IMAGES.input(new Response(jpeg).body!).output({ format: 'image/png' });
        const bytes = await new Response(decoded.image()).bytes();
        const dimensions = pngDimensions(bytes);
        if (dimensions.widthPx !== size || dimensions.heightPx !== size) {
          return failure(503);
        }
        const png = encodePngRows(shadeRows(PNG.load(bytes).rgbChannel), size, size, 0);
        return new Response(png, {
          headers: { ...headers, 'Content-Type': 'image/png', 'Content-Length': String(png.byteLength) },
        });
      } catch {
        console.error(JSON.stringify({ event: 'tts_skin_failed' }));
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
