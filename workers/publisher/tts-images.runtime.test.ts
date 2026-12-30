import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { bundleRuntimeWorker } from './runtime-bundle.test-helper';

const origin = 'https://dune.zone';
const tts = origin + '/api/tts/v1/images/';
const published = origin + '/published/';
const id = 'a'.repeat(32);
const card = `cards/${id}/card`;
const token = `faction-tokens/${id}/token`;

function picture(width: number, height: number) {
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#41301b"/>
    <circle cx="50%" cy="50%" r="35%" fill="#1584b3"/>
  </svg>`;
  return sharp(Buffer.from(drawing)).removeAlpha();
}

async function checkJpeg(bytes: Buffer, width: number, height: number) {
  expect(await sharp(bytes).metadata()).toMatchObject({
    format: 'jpeg',
    isProgressive: true,
    chromaSubsampling: '4:4:4',
    width,
    height,
  });
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  expect(info.channels).toBe(3);
  const center = 3 * (Math.floor(height / 2) * width + Math.floor(width / 2));
  for (const [offset, color] of [
    [0, [65, 48, 27]],
    [center, [21, 132, 179]],
  ] as const) {
    for (const [channel, value] of color.entries()) {
      expect(Math.abs(data[offset + channel]! - value)).toBeLessThanOrEqual(3);
    }
  }
}

async function checkSharedPublications(mf: Miniflare) {
  for (const [path, width, height] of [
    [card, 900, 1263],
    [`spice-cards/${id}/card`, 900, 1263],
    [token, 600, 600],
  ] as const) {
    const address = published + path + '.jpg?v=one';
    const capture = await picture(width, height).png().toBuffer();
    expect((await mf.dispatchFetch(address, { method: 'POST', body: capture })).status).toBe(201);
    const web = await mf.dispatchFetch(address);
    expect(web.status).toBe(200);
    expect(web.headers.get('Content-Type')).toBe('image/jpeg');
    const source = Buffer.from(await web.arrayBuffer());
    await checkJpeg(source, width, height);

    const tableAddress = tts + path + '.jpg?v=one';
    const piece = await mf.dispatchFetch(tableAddress);
    expect(piece.status).toBe(200);
    expect(piece.headers.get('Content-Type')).toBe('image/jpeg');
    expect(piece.headers.get('X-Public-Cache')).toBe('miss');
    expect(Buffer.from(await piece.arrayBuffer()).equals(source)).toBe(true);
    const cached = await mf.dispatchFetch(tableAddress, { method: 'HEAD' });
    expect(cached.headers.get('X-Public-Cache')).toBe('hit');
    expect(cached.headers.get('Content-Length')).toBe(String(source.length));
    const revalidated = await mf.dispatchFetch(tts + path + '.jpg?v=two');
    expect(revalidated.headers.get('X-Public-Cache')).toBe('hit');
    expect(Buffer.from(await revalidated.arrayBuffer()).equals(source)).toBe(true);
  }
}

async function checkTokenPreviews(mf: Miniflare) {
  for (const plan of [false, true]) {
    const suffix = '.png?v=one' + (plan ? '&shape=plan' : '');
    const response = await mf.dispatchFetch(tts + token + suffix);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('X-Public-Cache')).toBe('miss');
    const { data, info } = await sharp(await response.arrayBuffer())
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info).toMatchObject({ width: 600, height: 600, channels: 4 });
    expect(data[3]).toBe(plan ? 0 : 255);
    expect(data[4 * (300 * 600 + 300) + 3]).toBe(255);
  }
}

async function checkHistoricalRepairs(mf: Miniflare) {
  /* Brown field and blue square, encoded with cjpeg -sample 2x2,2x2,1x1 -progressive -quality 91. */
  const unequal = await readFile(path.join(import.meta.dirname, 'fixtures/unequal-chroma.jpg'));
  const baseline = await picture(600, 600).jpeg({ progressive: false }).toBuffer();
  for (const [letter, old] of [
    ['b', baseline],
    ['c', unequal],
  ] as const) {
    const key = `faction-tokens/${letter.repeat(32)}/token.jpg`;
    await (await mf.getR2Bucket('ASSET_BUCKET')).put(key, old);
    const repaired = await mf.dispatchFetch(tts + key);
    expect(repaired.status).toBe(200);
    const replacement = Buffer.from(await repaired.arrayBuffer());
    await checkJpeg(replacement, 600, 600);
    expect(replacement.equals(old)).toBe(false);
    const cached = await mf.dispatchFetch(tts + key);
    expect(cached.headers.get('X-Public-Cache')).toBe('hit');
    expect(Buffer.from(await cached.arrayBuffer()).equals(replacement)).toBe(true);
    const historical = await mf.dispatchFetch(published + key);
    expect(Buffer.from(await historical.arrayBuffer()).equals(old)).toBe(true);
  }
}

test('the website and TTS serve the same published card and token and preserve older textures', async () => {
  const { directory, modules } = await bundleRuntimeWorker(
    `import { matchPublishedPath } from '../../src/shared/asset-publishing/publicationTargets';
     import { handlePublicAssetRequest } from './delivery';
     import { imagesJpegEncoder } from './image-encode';
     import { putPublishedAsset } from './r2';
     import { handleTtsImage } from './tts-images';
     export default { async fetch(request, env, ctx) {
       const original = req => handlePublicAssetRequest(req, env, ctx);
       const target = matchPublishedPath(new URL(request.url).pathname);
       if (target && request.method === 'POST') {
         const jpeg = await imagesJpegEncoder(env.IMAGES)(await request.bytes(), target.assetType);
         await putPublishedAsset(env.ASSET_BUCKET, target, 'a'.repeat(64), 'one', jpeg);
         return new Response(null, {status: 201});
       }
       if (target) return original(request);
       return handleTtsImage(request, { original, IMAGES: env.IMAGES },
         { storage: caches.default, release: 'table' });
     }};`,
    'tts-images-'
  );
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      modules,
      modulesRoot: directory,
      compatibilityDate: '2026-07-17',
      compatibilityFlags: ['nodejs_compat'],
      images: { binding: 'IMAGES' },
      r2Buckets: ['ASSET_BUCKET'],
    })
  );
  try {
    await checkSharedPublications(mf);
    const bucket = await mf.getR2Bucket('ASSET_BUCKET');
    expect((await bucket.list()).objects.map(({ key }) => key)).toEqual([
      card + '.jpg',
      token + '.jpg',
      `spice-cards/${id}/card.jpg`,
    ]);
    await checkTokenPreviews(mf);
    await checkHistoricalRepairs(mf);
    /* Previews and repairs live in the cache. Only the two historical fixtures add objects. */
    expect((await bucket.list()).objects).toHaveLength(5);
  } finally {
    await mf.dispose();
    await rm(directory, { recursive: true, force: true });
  }
}, 15_000);
