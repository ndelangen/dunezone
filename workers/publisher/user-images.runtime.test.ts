import { rm } from 'node:fs/promises';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { USER_IMAGE_INGEST_PATH } from '../../src/shared/user-images/contract';
import { bundleRuntimeWorker } from './runtime-bundle.test-helper';

const sourceUrl = 'https://covers.example/source.png';
const ledger = 'https://ledger.test';

async function checkCoverRenditions(mf: Miniflare) {
  const bucket = await mf.getR2Bucket('USER_IMAGE_BUCKET');
  const { objects } = await bucket.list();
  const renditions = await Promise.all(
    objects.map(async ({ key }) => {
      const object = await bucket.get(key);
      const bytes = Buffer.from(await object!.arrayBuffer());
      return { bytes, metadata: await sharp(bytes).metadata() };
    })
  );
  expect(renditions.map(({ metadata }) => metadata.width).sort((a, b) => a - b)).toEqual([320, 960]);
  const thumb = renditions.find(({ metadata }) => metadata.width === 320)!;
  expect(thumb.metadata).toMatchObject({
    format: 'jpeg',
    height: 32,
    isProgressive: true,
    chromaSubsampling: '4:4:4',
    hasAlpha: false,
  });
  const pixels = await sharp(thumb.bytes).raw().toBuffer();
  for (const [x, rgb] of [
    [48, [255, 255, 255]],
    [160, [255, 127, 127]],
    [272, [255, 0, 0]],
  ] as const) {
    for (const [channel, expected] of rgb.entries()) {
      expect(Math.abs(pixels[(16 * 320 + x) * 3 + channel]! - expected)).toBeLessThanOrEqual(3);
    }
  }
}

test('ruleset cover thumbnails keep their colours and flatten transparency onto white', async () => {
  const source = await sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="96">
    <rect x="320" width="320" height="96" fill="red" fill-opacity="0.5"/>
    <rect x="640" width="320" height="96" fill="red"/>
  </svg>`)
  )
    .png()
    .toBuffer();
  const { directory, modules } = await bundleRuntimeWorker(
    `import { handleUserImageIngest } from './user-images';
     export default { fetch(request, env) { return handleUserImageIngest(request, env); } };`,
    'cover-ingest-'
  );
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules,
      modulesRoot: directory,
      compatibilityDate: '2026-07-17',
      compatibilityFlags: ['nodejs_compat'],
      bindings: { CONVEX_CLOUD_BASE_URL: ledger },
      r2Buckets: ['USER_IMAGE_BUCKET'],
      images: { binding: 'IMAGES' },
      outboundService: (request: Request) => {
        if (request.url === sourceUrl) {
          return new Response(source, { headers: { 'Content-Type': 'image/png' } });
        }
        if (request.url === ledger + '/api/query') {
          return Response.json({ status: 'success', value: { valid: true, kind: 'ruleset_cover' } });
        }
        if (request.url === ledger + '/api/mutation') {
          return Response.json({ status: 'success', value: { ok: true } });
        }
        throw new Error('Unexpected image ingest request: ' + request.url);
      },
    })
  );
  try {
    const response = await mf.dispatchFetch('https://dune.zone' + USER_IMAGE_INGEST_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ source_url: sourceUrl, token: 'a'.repeat(64) }),
    });
    expect(response.status).toBe(200);
    await checkCoverRenditions(mf);
  } finally {
    await mf.dispose();
    await rm(directory, { force: true, recursive: true });
  }
}, 15_000);
