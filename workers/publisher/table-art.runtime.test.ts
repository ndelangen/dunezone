import { createHash } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test } from 'vite-plus/test';

import { SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { bundleRuntimeWorker } from './runtime-bundle.test-helper';

const origin = 'https://dune.zone';
const id = 'a'.repeat(32);
const key = `faction-tokens/${id}/token.jpg`;
const published = '/published/' + key;
const proxy = '/api/tts/v1/images/' + key;
const plan = proxy.replace('.jpg', '.png') + '?v=one&shape=plan';
const thumbnail = published + '?w=160';

async function files(mf: Miniflare, paths: string[]) {
  const response = await mf.dispatchFetch(origin, { method: 'POST', body: JSON.stringify(paths) });
  return (await response.json()) as Record<string, string>;
}

async function verify(mf: Miniflare, file: string, legacy: string, extension: string) {
  const reference = Buffer.from(await (await mf.dispatchFetch(origin + legacy)).arrayBuffer());
  const digest = createHash('sha256').update(reference).digest('hex');
  expect(file).toBe(`/published/files/${digest}.${extension}`);
  const stored = await mf.dispatchFetch(origin + file);
  expect(stored.status).toBe(200);
  expect(Buffer.from(await stored.arrayBuffer()).equals(reference)).toBe(true);
  return reference;
}

async function checkPrints(mf: Miniflare) {
  const bucket = await mf.getR2Bucket('ASSET_BUCKET');
  const historical = await readFile(path.join(import.meta.dirname, 'fixtures/unequal-chroma.jpg'));
  await bucket.put(key, historical);
  const paths = [published, proxy, plan, thumbnail];
  const result = await files(mf, paths);
  expect(result[published]).toBe(result[proxy]);
  const jpeg = await verify(mf, result[published]!, proxy, 'jpg');
  expect(jpeg.equals(historical)).toBe(false);
  expect(await sharp(jpeg).metadata()).toMatchObject({ isProgressive: true, chromaSubsampling: '4:4:4' });
  const rounded = await verify(mf, result[plan]!, plan, 'png');
  expect(await sharp(rounded).metadata()).toMatchObject({ format: 'png', hasAlpha: true });
  const resized = await verify(mf, result[thumbnail]!, thumbnail, 'webp');
  expect(await sharp(resized).metadata()).toMatchObject({ format: 'webp', width: 160 });
  expect(await files(mf, paths)).toEqual(result);
  expect(Buffer.from(await (await bucket.get(key))!.arrayBuffer()).equals(historical)).toBe(true);
  await bucket.delete(key);
  expect(await files(mf, paths)).toEqual({});
}

async function checkSkins(mf: Miniflare) {
  const bucket = await mf.getR2Bucket('ASSET_BUCKET');
  const hash = 'b'.repeat(64);
  const skin = `board-skins/${hash}.gf9/skin.jpg`;
  const custom = `custom-board-skins/${hash}/skin.jpg`;
  const data = await sharp({
    create: { width: SKIN_IMAGE_SIZE, height: SKIN_IMAGE_SIZE, channels: 3, background: '#79857d' },
  })
    .jpeg()
    .toBuffer();
  await bucket.put(skin, data);
  await bucket.put(custom, data);
  const play = '/published/' + skin;
  const shade = `/api/tts/v1/skins/${hash}.gf9.png`;
  const color = '/api/tts/v1/images/' + custom.replace('.jpg', '.png');
  const result = await files(mf, [shade, color, play]);
  await verify(mf, result[play]!, play, 'jpg');
  await verify(mf, result[shade]!, shade, 'png');
  await verify(mf, result[color]!, color, 'png');
  expect(result[shade]).not.toBe(result[color]);
}

test('the hash names the bytes after JPEG repair, resizing, rounding or board shading', async () => {
  const { directory, modules } = await bundleRuntimeWorker(
    `import { handlePublicAssetRequest } from './delivery';
     import { handlePublishedThumbnailRequest } from './published-thumbnail';
     import { resolveTableArt } from './table-art';
     import { handleTableFile } from './table-files';
     import { handleTtsImage } from './tts-images';
     import { handleTtsSkin } from './tts-skin';
     export default { async fetch(request, env, ctx) {
       const cache = { storage: caches.default, release: 'r1' };
       const url = new URL(request.url);
       const published = req => handlePublicAssetRequest(req, env, ctx);
       const original = async req =>
         await handlePublishedThumbnailRequest(req, ctx, published, { images: env.IMAGES }) ?? published(req);
       const sources = { original, IMAGES: env.IMAGES, ASSET_BUCKET: env.ASSET_BUCKET };
       if (request.method === 'POST') {
         return Response.json(await resolveTableArt(await request.json(), sources, cache, url.origin));
       }
       if (url.pathname.startsWith('/published/files/')) return handleTableFile(request, env.ASSET_BUCKET);
       if (url.pathname.startsWith('/api/tts/v1/skins/')) return handleTtsSkin(request, env, cache, published);
       if (url.pathname.startsWith('/api/tts/')) return handleTtsImage(request, sources, cache);
       return original(request);
     }};`,
    'table-art-'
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
    await checkPrints(mf);
    await checkSkins(mf);
    const bucket = await mf.getR2Bucket('ASSET_BUCKET');
    expect((await bucket.list({ prefix: 'table-files/' })).objects).toHaveLength(6);
  } finally {
    await mf.dispose();
    await rm(directory, { recursive: true, force: true });
  }
}, 30_000);
