import { crc32, deflateSync } from 'node:zlib';

import { PNG } from 'pdf-lib/es/utils/png';

import { publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { SKINS, SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { jpegProfile, pngDimensions } from './image-inspection';
import { PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';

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

/* A greyscale PNG avoids expanding four million samples into another full RGB buffer. */
function diffusePng(rgb: Uint8Array) {
  const data = deflateSync(shadeRows(rgb), { level: 2 });
  const result = new Uint8Array(8 + 3 * 12 + 13 + data.byteLength);
  const view = new DataView(result.buffer);
  result.set([137, 80, 78, 71, 13, 10, 26, 10]);
  let offset = 8;
  function chunk(type: string, bytes: Uint8Array) {
    view.setUint32(offset, bytes.length);
    result.set(new TextEncoder().encode(type), offset + 4);
    result.set(bytes, offset + 8);
    const end = offset + 8 + bytes.length;
    view.setUint32(end, crc32(result.subarray(offset + 4, end)));
    offset = end + 4;
  }
  const header = new Uint8Array(13);
  const fields = new DataView(header.buffer);
  fields.setUint32(0, size);
  fields.setUint32(4, size);
  header[8] = 8;
  chunk('IHDR', header);
  chunk('IDAT', data);
  chunk('IEND', new Uint8Array());
  return result;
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
        const png = diffusePng(PNG.load(bytes).rgbChannel);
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
