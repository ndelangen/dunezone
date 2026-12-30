import { createHash } from 'node:crypto';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import { publishedHref, publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import type { AssignedPublicationJob } from './convex';
import { handlePublicAssetRequest } from './delivery';
import { executeItemList } from './executor';
import { handlePublishedThumbnailRequest } from './published-thumbnail';
import { resolveTableArt } from './table-art';
import { recoverTableImages, stageTableImage } from './table-publication';
import { memoryCache, memoryR2Bucket, pngBytes } from './test-helpers';

const origin = 'https://dune.zone';
const id = 'a'.repeat(32);
const job = { assetId: id, assetType: 'card-spice', jobId: 'spice-job', expiresAt: 2e12 } as const;
const token = '10000000-1000-4000-8000-100000000002';
const asset = { ...job, payloadHash: 'a'.repeat(64), cacheToken: token };
const stable = publishedR2Key(job.assetType, id);
const path = publishedHref(job.assetType, id);
const config = {
  publicBaseUrl: origin,
  captureBaseUrl: origin,
  convexExecutorBaseUrl: origin,
  workWindowMs: 240_000,
  browserCaptureTimeoutMs: 45_000,
  browserCleanupGraceMs: 15_000,
  pdfMaxBytes: 8_000_000,
};

function image(width = 900, height = 1263) {
  return sharp({ create: { width, height, background: '#875522', channels: 3 } })
    .jpeg({ progressive: true })
    .toBuffer();
}

function fileOf(bytes: Uint8Array) {
  return '/published/files/' + createHash('sha256').update(bytes).digest('hex') + '.jpg';
}

function storage(uploaded = new Date(0)) {
  const store = memoryR2Bucket();
  const bucket = Object.assign(store, {
    delete: vi.fn(async (key: string) => {
      store.objects.delete(key);
    }),
    list: vi.fn(async ({ prefix }: { prefix: string }) => {
      const keys = [...store.objects.keys()].filter((name) => name.startsWith(prefix));
      const objects = await Promise.all(
        keys.map(async (key) => ({ key, etag: (await store.head(key))?.etag, uploaded }))
      );
      return { objects };
    }),
  });
  return bucket as typeof bucket & R2Bucket;
}

function setup() {
  const bucket = storage();
  const cache = memoryCache();
  const images = { input: vi.fn() };
  const ctx = { waitUntil: vi.fn() };
  const resolveComponentDelivery = vi.fn();
  const original = (request: Request, tableRead?: 'source' | 'file') =>
    handlePublicAssetRequest(request, { ASSET_BUCKET: bucket }, ctx, {
      cache,
      tableRead,
      componentClient: { resolveComponentDelivery },
    });
  const tableRead = (request: Request, file = false) =>
    new URL(request.url).searchParams.has('w')
      ? handlePublishedThumbnailRequest(request, ctx, (source) => original(source, 'source'), { images, cache })
      : original(request, file ? 'file' : 'source');
  const stageImage = stageTableImage(bucket, images);
  const resolve = (paths: string[]) =>
    resolveTableArt(
      paths,
      { IMAGES: images, original: tableRead, ASSET_BUCKET: bucket },
      { storage: { ...cache, delete: vi.fn() }, release: 'test' },
      origin
    );
  return { bucket, stageImage, resolve, resolveComponentDelivery, original };
}

function publish(
  bytes: Uint8Array,
  fixture: ReturnType<typeof setup>,
  complete: () => Promise<'completed' | 'missing'>,
  item: AssignedPublicationJob | AssignedPublicationJob[] = job
) {
  return executeItemList(config, Array.isArray(item) ? item : [item], {
    bucket: fixture.bucket,
    stageImage: fixture.stageImage,
    client: { complete, fail: vi.fn() },
    encodeJpeg: async () => bytes,
    openBrowser: async () => ({
      sessionId: () => 'test',
      close: vi.fn(),
      capture: async () => ({
        output: 'png',
        bytes: pngBytes(900, 1263),
        payloadHash: asset.payloadHash,
      }),
    }),
  });
}

test('accepted art already has its file on the first cold Play and TTS lookup', async () => {
  const fixture = setup();
  const bytes = await image();
  const { bucket, resolve, original } = fixture;
  const file = fileOf(bytes);
  const tts = '/api/tts/v1/images/spice-cards/' + id + '/card.jpg';
  await publish(bytes, fixture, async () => {
    expect(bucket.objects.has(stable)).toBe(false);
    expect(bucket.objects.has(file.replace('/published/files/', 'table-files/'))).toBe(false);
    return 'completed';
  });
  const read = vi.spyOn(bucket, 'get');
  const write = vi.spyOn(bucket, 'put');
  expect(await resolve([path, tts])).toEqual({ [path]: file, [tts]: file });
  expect(read).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
  const ordinary = await original(new Request(origin + path));
  expect(ordinary?.headers.has('X-Table-File')).toBe(false);
  expect(Buffer.from(await ordinary!.bytes())).toEqual(bytes);
  expect(Buffer.from(bucket.objects.get(file.replace('/published/files/', 'table-files/'))!.bytes)).toEqual(bytes);
});

test('a rejected capture leaves the accepted face intact and creates no public download', async () => {
  const fixture = setup();
  const prior = new Uint8Array([0x42]);
  await fixture.bucket.put(stable, prior);
  await expect(publish(await image(), fixture, async () => 'missing')).resolves.toMatchObject({ missing: 1 });
  expect([...fixture.bucket.objects.keys()]).toEqual([stable]);
  expect(fixture.bucket.objects.get(stable)?.bytes).toEqual(prior);
});

test.each([true, false])('a lost acknowledgement promotes only the current revision, accepted %s', async (current) => {
  const fixture = setup();
  const { bucket } = fixture;
  const bytes = await image();
  await expect(
    publish(bytes, fixture, async () => {
      throw new Error('lost reply');
    })
  ).rejects.toThrow('lost reply');
  expect(bucket.objects.has(stable)).toBe(false);
  const isCurrentPublication = vi.fn(async () => current);
  await recoverTableImages(bucket, { isCurrentPublication });
  expect(isCurrentPublication).toHaveBeenCalledWith(job.assetType, id, expect.any(String), expect.any(Number));
  expect(bucket.objects.has(stable)).toBe(current);
  expect(bucket.objects.size).toBe(current ? 2 : 0);
  expect(bucket.delete).toHaveBeenCalledTimes(1);
});

test('retry a storage failure after acceptance without asking Convex to complete the job again', async () => {
  const { bucket, stageImage, resolve } = setup();
  const bytes = await image();
  const staged = await stageImage(asset, bytes);
  vi.spyOn(bucket, 'put').mockRejectedValueOnce(new Error('archive unavailable'));
  await expect(staged!.finish(true)).rejects.toThrow('archive unavailable');
  expect(bucket.objects.has(stable)).toBe(false);
  await recoverTableImages(bucket, { isCurrentPublication: async () => true });
  expect(await resolve([path])).toEqual({ [path]: fileOf(bytes) });
});

test('leader lookup checks access before reading an accepted revision marker', async () => {
  const { stageImage, resolve, resolveComponentDelivery } = setup();
  const bytes = await image(600, 600);
  const leader = { ...asset, assetId: id + '.' + token, assetType: 'faction-leader' as const };
  const link = publishedHref(leader.assetType, leader.assetId) + '?componentRevision=' + token;
  const staged = await stageImage(leader, bytes);
  await staged!.finish(true);
  resolveComponentDelivery
    .mockResolvedValueOnce({ status: 'missing' })
    .mockResolvedValueOnce({ status: 'found', revision: token, publishedAt: 1000 });
  expect(await resolve([link])).toEqual({});
  expect(await resolve([link])).toEqual({ [link]: fileOf(bytes) });
});

test('do not publish rulebook previews or PDFs as public table JPEGs', async () => {
  const { stageImage, bucket } = setup();
  for (const assetType of ['rulebook-first-page', 'faction_sheet'] as const) {
    expect(await stageImage({ ...asset, assetType }, new Uint8Array())).toBeNull();
  }
  expect(bucket.objects.size).toBe(0);
});

test('an announced revision cannot pin the previous file while its promotion is pending', async () => {
  const { bucket, stageImage, resolve, original } = setup();
  const prior = await image();
  await bucket.put(stable, prior);
  const staged = await stageImage(asset, prior);
  const next = await original(new Request(origin + path + '?v=' + token));
  expect(next?.status).toBe(503);
  expect(next?.headers.get('Cache-Control')).toContain('no-store');
  expect(await resolve([path])).toEqual({});
  const replacement = { ...asset, cacheToken: crypto.randomUUID() };
  await expect(stageImage(replacement, prior)).rejects.toThrow('Could not stage');
  await staged!.finish(true);
  await (await stageImage(replacement, prior))!.finish(true);
  expect(bucket.objects.get(stable)?.options.customMetadata?.publisherCacheToken).toBe(replacement.cacheToken);
  expect(await resolve([path])).toEqual({ [path]: fileOf(prior) });
});

test('a truncated board cannot acquire a permanent file URL', async () => {
  const { stageImage, bucket } = setup();
  const board = await image(1948, 1948);
  await expect(stageImage({ ...asset, assetType: 'board' }, board.subarray(0, -2))).rejects.toThrow(
    'complete board JPEG'
  );
  expect(bucket.objects.size).toBe(0);
});

test('derived artwork waits for promotion before reading the previous face', async () => {
  const { bucket, stageImage, resolve } = setup();
  const crest = { ...asset, assetType: 'faction-token' } as const;
  const bytes = await image(600, 600);
  const old = await stageImage(crest, bytes);
  await old!.finish(true);
  const pending = await stageImage({ ...crest, cacheToken: crypto.randomUUID() }, bytes);
  const plan = '/api/tts/v1/images/faction-tokens/' + id + '/token.png?shape=plan';
  const thumbnail = publishedHref(crest.assetType, id) + '?w=160';
  const read = vi.spyOn(bucket, 'get');
  const head = vi.spyOn(bucket, 'head');
  expect(await resolve([plan, thumbnail])).toEqual({});
  expect(head).toHaveBeenCalledTimes(2);
  expect(read).not.toHaveBeenCalled();
  await pending!.finish(false);
  await resolve([plan, thumbnail]);
  expect(read).toHaveBeenCalled();
});

test('one busy face leaves unrelated jobs free to publish', async () => {
  const fixture = setup();
  const bytes = await image();
  const pending = await fixture.stageImage(asset, bytes);
  const next = { ...job, jobId: 'other', assetId: 'b'.repeat(32) };
  const result = await publish(bytes, fixture, async () => 'completed', [job, next]);
  expect(result).toMatchObject({ failed: 1, completed: 1, unprocessed: 0 });
  expect(fixture.bucket.objects.has(publishedR2Key(next.assetType, next.assetId))).toBe(true);
  await pending!.finish(false);
});

test('pickup skips a busy image until a successful recovery clears it', async () => {
  const uploaded = new Date();
  const bucket = storage(uploaded);
  const isCurrentPublication = vi.fn(async () => true);
  await stageTableImage(bucket, { input: vi.fn() })(asset, await image());
  expect(await recoverTableImages(bucket, { isCurrentPublication })).toEqual([stable]);
  expect(isCurrentPublication).not.toHaveBeenCalled();
  uploaded.setTime(0);
  const warning = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    isCurrentPublication.mockRejectedValueOnce(new Error('Network unavailable'));
    expect(await recoverTableImages(bucket, { isCurrentPublication })).toEqual([stable]);
    expect(await recoverTableImages(bucket, { isCurrentPublication })).toEqual([]);
    expect(bucket.objects.has(stable)).toBe(true);
  } finally {
    warning.mockRestore();
  }
});

test('two captures of the same bytes cannot both reserve a face in R2', async () => {
  const mf = new Miniflare(
    convertV4MiniflareOptions({
      script: 'export default { fetch() { return new Response() } }',
      modules: true,
      compatibilityDate: '2026-07-17',
      r2Buckets: ['ARCHIVE'],
    })
  );
  try {
    const bucket = await mf.getR2Bucket('ARCHIVE');
    const stage = stageTableImage(bucket as unknown as R2Bucket, { input: vi.fn() });
    const bytes = await image();
    const outcomes = await Promise.allSettled([
      stage(asset, bytes),
      stage({ ...asset, cacheToken: crypto.randomUUID() }, bytes),
    ]);
    const winners = outcomes.filter((entry) => entry.status === 'fulfilled');
    expect(winners).toHaveLength(1);
    expect(outcomes.find((entry) => entry.status === 'rejected')?.reason).toMatchObject({
      message: expect.stringContaining('Could not stage'),
    });
    await winners[0]!.value!.finish(true);
    expect((await bucket.head(stable))?.customMetadata?.tableFile).toBe(fileOf(bytes));
    const retry = await stage({ ...asset, cacheToken: crypto.randomUUID() }, bytes);
    await retry!.finish(false);
    expect((await bucket.list()).objects).toHaveLength(2);
  } finally {
    await mf.dispose();
  }
});
