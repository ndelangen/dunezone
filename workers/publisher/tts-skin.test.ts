import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import { SKINS, SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { handlePublicAssetRequest } from './delivery';
import { jpegBytes, memoryCache, memoryR2Bucket } from './test-helpers';
import { handleTtsSkin } from './tts-skin';

const root = 'https://dune.zone/api/tts/v1/skins/';
const size = SKIN_IMAGE_SIZE;
const hash = 'a'.repeat(64);
const id = `${hash}.fancy`;
const jpeg = jpegBytes({ widthPx: size, heightPx: size, progressive: true });

function setup() {
  const edge = memoryCache();
  const storage = { ...edge, delete: vi.fn() };
  const bucket = memoryR2Bucket();
  const cache = memoryCache();
  const original = vi.fn((request: Request) =>
    handlePublicAssetRequest(request, { ASSET_BUCKET: bucket as unknown as R2Bucket }, cache.serving.ctx!, { cache })
  );
  const output = vi.fn(async () => ({ image: () => new Response(new Uint8Array(3)).body! }));
  const input = vi.fn(() => ({ output }));
  const IMAGES = { input } as unknown as Pick<ImagesBinding, 'input'>;
  const read = (path: string, method = 'GET') =>
    handleTtsSkin(
      new Request(root + path, {
        method,
        headers: { Cookie: 'private', Authorization: 'private', Range: 'bytes=1-2' },
      }),
      { IMAGES },
      { storage, release: 'version' },
      original
    );
  return { read, bucket, original, storage, output };
}

test('one public image lights all territories and keeps the skin coordinates', async () => {
  const { read, original, storage, output, bucket } = setup();
  await bucket.put(`board-skins/${id}/skin.jpg`, jpeg);
  const rgb = new Uint8Array(size * size * 3).fill(128);
  rgb.set([64, 128, 128, 128, 128, 128, 128, 64, 192, 128, 192, 64]);
  rgb.set([0, 128, 128], rgb.length - 3);
  const input = await sharp(rgb, { raw: { width: size, height: size, channels: 3 } })
    .png()
    .toBuffer();
  output.mockResolvedValueOnce({ image: () => new Response(input).body! });
  const head = await read(`${id}.png?resize=42`, 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(head.headers.get('Content-Type')).toBe('image/png');
  const source = original.mock.calls[0]![0];
  expect(source.url).toBe(`https://dune.zone/published/board-skins/${id}/skin.jpg`);
  expect(source.method).toBe('GET');
  expect([...source.headers]).toEqual([]);
  const hit = await read(`${id}.png`);
  expect(original).toHaveBeenCalledTimes(1);
  expect(output).toHaveBeenCalledExactlyOnceWith({ format: 'image/png' });
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect([...storage.stored.values()][0]!.headers.get('Cache-Control')).toBe('public, max-age=86400');
  const png = await hit.bytes();
  expect(Number(head.headers.get('Content-Length'))).toBe(png.length);
  const { data, info } = await sharp(png).greyscale().raw().toBuffer({ resolveWithObject: true });
  expect(info).toMatchObject({ width: size, height: size, channels: 1 });
  const [shaded, level, sunny, opposite] = data;
  expect(shaded).toBeLessThan(level!);
  expect(level).toBeGreaterThan(235);
  expect(sunny).toBeGreaterThan(level!);
  expect(opposite).toBeLessThan(level!);
  expect(data.at(-1)).toBe(0);
});

test('only the built-in skins and complete fingerprints reach the public asset handler', async () => {
  const { read, original, storage } = setup();
  for (const name of ['bad.gf9.png', `${hash}.custom.png`, `${id}.jpg`, `${hash}.fancy%2Fskin.png`]) {
    expect((await read(name)).status).toBe(404);
  }
  expect((await read(`${id}.png`, 'POST')).status).toBe(405);
  expect(original).not.toHaveBeenCalled();
  for (const skin of SKINS) {
    expect((await read(`${hash}.${skin}.png`)).status).toBe(404);
  }
  expect(original).toHaveBeenCalledTimes(SKINS.length);
  expect(storage.stored.size).toBe(0);
});

test('a private, resized or incomplete skin never enters the public cache', async () => {
  const { read, original, storage, output, bucket } = setup();
  await bucket.put(`board-skins/${id}/skin.jpg`, jpeg);
  const smaller = jpegBytes({ widthPx: size / 2, heightPx: size / 2, progressive: false });
  original.mockResolvedValueOnce(
    new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private' } })
  );
  original.mockResolvedValueOnce(new Response(smaller, { headers: { 'Content-Type': 'image/jpeg' } }));
  for (let attempt = 0; attempt < 3; attempt++) {
    const failed = await read(`${id}.png`);
    expect(failed.status).toBe(503);
    expect(failed.headers.get('Cache-Control')).toBe('no-store');
    expect(failed.body).toBeNull();
  }
  expect(output).toHaveBeenCalledTimes(1);
  expect(storage.stored.size).toBe(0);
});
