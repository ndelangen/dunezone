import { rm } from 'node:fs/promises';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { jpegProfile } from './image-inspection';
import { bundleRuntimeWorker } from './runtime-bundle.test-helper';

const id = 'a'.repeat(32);
const base = 'https://dune.zone/api/tts/v1/images/';
const card = 'cards/' + id + '/card';
const token = 'faction-tokens/' + id + '/token';

function picture(width: number, height: number) {
  return sharp({ create: { width, height, channels: 3, background: '#41301b' } })
    .jpeg({ progressive: true })
    .toBuffer();
}

test('the Worker serves compact baseline JPEGs and keeps old table and plan PNGs separate', async () => {
  const { directory, modules } = await bundleRuntimeWorker(
    `import { handleTtsImage } from './tts-images';
     export default { fetch(request, env) {
       const original = req => env.FILES.fetch(req);
       return handleTtsImage(request, { original, IMAGES: env.IMAGES },
         { storage: caches.default, release: 'table' });
     }};`,
    'tts-images-'
  );
  const [face, crest] = await Promise.all([picture(900, 1263), picture(600, 600)]);
  const requests: string[] = [];
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules,
      modulesRoot: directory,
      compatibilityDate: '2026-07-17',
      compatibilityFlags: ['nodejs_compat'],
      images: { binding: 'IMAGES' },
      serviceBindings: {
        FILES: (request: Request) => {
          requests.push(request.url);
          const bytes = request.url.endsWith('/token.jpg') ? crest : face;
          return new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', ETag: '"v1"' } });
        },
      },
    })
  );
  try {
    for (const [path, width, height] of [
      [card, 730, 1024],
      [token, 384, 384],
    ] as const) {
      const url = base + path + '.jpg?v=one';
      const response = await mf.dispatchFetch(url);
      expect(response.status).toBe(200);
      expect(response.headers.get('Content-Type')).toBe('image/jpeg');
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(jpegProfile(bytes)).toEqual({
        startOfFrame: 'FFC0',
        progressive: false,
        widthPx: width,
        heightPx: height,
      });
      const { info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
      expect(info).toMatchObject({ width, height, channels: 3 });
      const hit = await mf.dispatchFetch(url, { method: 'HEAD' });
      expect(hit.headers.get('X-Public-Cache')).toBe('hit');
      expect(hit.headers.get('Content-Length')).toBe(String(bytes.length));
    }
    expect(requests).toEqual([card, token].map((path) => 'https://dune.zone/published/' + path + '.jpg'));
    for (const suffix of ['.png?v=one', '.png?v=one&shape=plan']) {
      const response = await mf.dispatchFetch(base + token + suffix);
      expect(response.headers.get('Content-Type')).toBe('image/png');
      expect(response.headers.get('X-Public-Cache')).toBe('miss');
      expect(await sharp(await response.arrayBuffer()).metadata()).toMatchObject({
        width: 600,
        height: 600,
        hasAlpha: suffix.includes('plan'),
      });
    }
  } finally {
    await mf.dispose();
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);
