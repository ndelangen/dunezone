import { createHash } from 'node:crypto';

import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import type { ComponentGeometry } from '../../src/shared/asset-publishing/componentGeometry';
import { publishedHref, publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import type { AssignedPublicationJob } from './convex';
import { handlePublicAssetRequest } from './delivery';
import { executeItemList } from './executor';
import { handlePublishedThumbnailRequest } from './published-thumbnail';
import { resolveTableArt } from './table-art';
import { pendingImageKey, recoverTableImages, stageTableImage } from './table-publication';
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

function setup(componentGeometry?: ComponentGeometry) {
  const bucket = storage();
  const cache = memoryCache();
  const images = { input: vi.fn() };
  const ctx = { waitUntil: vi.fn() };
  const fail = vi.fn();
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
  return { bucket, stageImage, resolve, resolveComponentDelivery, original, fail, componentGeometry };
}

function publish(
  bytes: Uint8Array | Uint8Array[],
  fixture: ReturnType<typeof setup>,
  complete: () => Promise<'completed' | 'missing'>,
  item: AssignedPublicationJob | AssignedPublicationJob[] = job
) {
  let index = 0;
  return executeItemList(config, Array.isArray(item) ? item : [item], {
    bucket: fixture.bucket,
    stageImage: fixture.stageImage,
    client: { complete, fail: fixture.fail },
    encodeJpeg: async () => (Array.isArray(bytes) ? bytes[index++] : bytes),
    openBrowser: async () => ({
      sessionId: () => 'test',
      close: vi.fn(),
      capture: async () => ({
        output: 'png',
        bytes: pngBytes(900, 1263),
        componentGeometry: fixture.componentGeometry,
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

test('failed prior reads release the slot before a retry', async () => {
  const { bucket, stageImage } = setup();
  const bytes = await image();
  vi.spyOn(bucket, 'head').mockRejectedValueOnce(new Error('prior read failed'));
  await expect(stageImage(asset, bytes)).rejects.toThrow('prior read failed');
  expect(bucket.objects.size).toBe(0);
  const retry = await stageImage(asset, bytes);
  await retry!.finish(false);
});

test('missing component geometry fails before claiming the image', async () => {
  const fixture = setup();
  const stage = vi.spyOn(fixture, 'stageImage');
  const complete = vi.fn();
  const result = await publish(await image(), fixture, complete, { ...job, assetType: 'card-treachery' });
  expect(result.failed).toBe(1);
  expect(stage).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
});

test('an envelope write failure immediately releases the face', async () => {
  const fixture = setup({ width: 900, height: 1263, parts: [] });
  const { bucket } = fixture;
  const put = bucket.put.bind(bucket);
  vi.spyOn(bucket, 'put').mockImplementationOnce(put).mockRejectedValueOnce(new Error('envelope unavailable'));
  const complete = vi.fn();
  const item = { ...job, assetType: 'card-treachery' as const };
  await expect(publish(await image(), fixture, complete, item)).rejects.toThrow('envelope unavailable');
  expect(complete).not.toHaveBeenCalled();
  expect(bucket.objects.size).toBe(0);
});

test('a late completion cannot release or overwrite a replacement after recovery', async () => {
  const { bucket, stageImage } = setup();
  const bytes = await image();
  const old = await stageImage(asset, bytes);
  await recoverTableImages(bucket, { isCurrentPublication: async () => false });
  const next = await stageImage({ ...asset, cacheToken: crypto.randomUUID() }, bytes);
  await old!.finish(true);
  expect(bucket.objects.size).toBe(1);
  expect(bucket.objects.has(stable)).toBe(false);
  await next!.finish(true);
  expect(bucket.objects.has(stable)).toBe(true);
});

test('recovery stops before archival when its claim expires during the prior image read', async () => {
  const { bucket, stageImage } = setup();
  await stageImage(asset, await image());
  const head = bucket.head.bind(bucket);
  vi.spyOn(bucket, 'head').mockImplementation(async (key) => {
    if (key === stable) {
      await bucket.delete(pendingImageKey(stable));
    }
    return head(key);
  });
  await recoverTableImages(bucket, { isCurrentPublication: async () => true });
  expect(bucket.objects.size).toBe(0);
});

test('a takeover during archival prevents a stale write even if the previous JPEG has the same ETag', async () => {
  const { bucket, stageImage } = setup();
  const bytes = await image();
  await bucket.put(stable, bytes, { customMetadata: { revision: 'previous' } });
  const old = await stageImage(asset, bytes);
  const head = bucket.head.bind(bucket);
  const duringArchive = vi.spyOn(bucket, 'head').mockImplementation(async (key) => {
    if (key.startsWith('table-files/')) {
      duringArchive.mockRestore();
      await recoverTableImages(bucket, { isCurrentPublication: async () => false });
      await bucket.put(stable, bytes, { customMetadata: { revision: 'replacement' } });
    }
    return head(key);
  });
  await old!.finish(true);
  expect((await bucket.head(stable))?.customMetadata?.revision).toBe('replacement');
});

test('one incomplete card does not interrupt the next capture', async () => {
  const fixture = setup();
  const bytes = await image();
  const next = { ...job, jobId: 'other', assetId: 'b'.repeat(32) };
  const result = await publish([bytes.subarray(0, -2), bytes], fixture, async () => 'completed', [job, next]);
  expect(result).toMatchObject({ failed: 1, completed: 1, unprocessed: 0 });
  expect(fixture.bucket.objects.has(stable)).toBe(false);
  expect(fixture.bucket.objects.has(publishedR2Key(next.assetType, next.assetId))).toBe(true);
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
  const { original, stageImage, resolve, resolveComponentDelivery } = setup();
  const bytes = await image(600, 600);
  const leader = { ...asset, assetId: id + '.' + token, assetType: 'faction-leader' as const };
  const link = publishedHref(leader.assetType, leader.assetId) + '?componentRevision=' + token;
  const staged = await stageImage(leader, bytes);
  await staged!.finish(true);
  resolveComponentDelivery
    .mockResolvedValueOnce({ status: 'missing' })
    .mockResolvedValue({ status: 'found', revision: token, publishedAt: 1000 });
  expect(await resolve([link])).toEqual({});
  expect(await resolve([link])).toEqual({ [link]: fileOf(bytes) });
  const conditional = new Request(origin + link, { headers: { 'If-None-Match': 'W/"' + token + '"' } });
  expect((await original(conditional, 'file'))?.status).toBe(304);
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

test('a board missing its scan or end marker cannot acquire a permanent file URL', async () => {
  const { stageImage, bucket } = setup();
  const board = await image(1948, 1948);
  const start = board.indexOf(Buffer.from([0xff, 0xda]));
  expect(start).toBeGreaterThan(0);
  const scanless = Buffer.concat([board.subarray(0, start), board.subarray(-2)]);
  for (const bytes of [board.subarray(0, -2), scanless]) {
    await expect(stageImage({ ...asset, assetType: 'board' }, bytes)).rejects.toThrow('complete board JPEG');
  }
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
  expect(result).toMatchObject({ failed: 0, completed: 1, unprocessed: 1 });
  expect(fixture.fail).toHaveBeenCalledWith(job.jobId, expect.any(Error), expect.any(Number), job.expiresAt);
  expect(fixture.bucket.objects.has(publishedR2Key(next.assetType, next.assetId))).toBe(true);
  await pending!.finish(false);
});

test('recovery follows the listing cursor and postpones new work until every reservation fits', async () => {
  const { bucket } = setup();
  const keys = Array.from({ length: 65 }, (_, i) => 'pending-table-images/' + stable + i);
  const recent = keys.map((key) => ({ key, etag: key, uploaded: new Date() }));
  const list = vi
    .fn()
    .mockResolvedValueOnce({ objects: recent.slice(0, 64), truncated: true, cursor: 'more' })
    .mockResolvedValueOnce({ objects: recent.slice(64), truncated: false })
    .mockResolvedValueOnce({ objects: recent.slice(1), truncated: false });
  const inventory = Object.assign(bucket, { list });
  const client = { isCurrentPublication: vi.fn() };
  await expect(recoverTableImages(inventory, client)).rejects.toThrow('Deferring new captures');
  expect(list.mock.calls[1]?.[0]).toMatchObject({ cursor: 'more' });
  expect(await recoverTableImages(inventory, client)).toHaveLength(64);
  expect(client.isCurrentPublication).not.toHaveBeenCalled();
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
