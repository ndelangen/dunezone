import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import { customSkinImageId } from '../../src/shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import { USER_IMAGE_THUMB_EDGE_PX } from '../../src/shared/user-images/contract';
import { putComponentEnvelope } from './component-r2';
import { handlePublicAssetRequest } from './delivery';
import { pendingImageKey } from './table-publication';
import { jpegBytes, memoryCache, memoryR2Bucket, pngBytes } from './test-helpers';
import { ttsRuleset } from './tts-data';
import { handleTtsImage } from './tts-images';
import { handleUserImageRequest } from './user-images';

const covers = 'https://dune.zone/api/tts/v1/covers/';
const hash = 'b'.repeat(64);
const id = 'a'.repeat(32);
const spice = `spice-cards/${id}/card.png`;
const token = `faction-tokens/${id}.back/token.png`;
const crest = `faction-tokens/${id}/token.png`;
const preview = 'tts-2026-10-19';
const leaderId = `${id}.10000000-1000-4000-8000-100000000001`;
const leader = `leaders/${leaderId}/leader.png`;
const revisionA = '10000000-1000-4000-8000-100000000002';
const revisionB = '10000000-1000-4000-8000-100000000003';
const jpeg = jpegBytes({ widthPx: 900, heightPx: 1263, progressive: true });
const png = pngBytes(900, 1263);

function setup(root = 'https://dune.zone/api/tts/v1/images/') {
  const cache = memoryCache();
  const storage = { ...cache, delete: vi.fn(), put: vi.fn(cache.put) };
  const original = vi.fn<(request: Request) => Promise<Response | null>>(async () => source('first'));
  const bucket = memoryR2Bucket();
  const delivery = memoryCache();
  const resolveComponentDelivery = vi.fn(async () => ({
    ok: true as const,
    status: 'found' as const,
    revision: revisionA,
    publishedAt: 1,
  }));
  const usePublications = () =>
    original.mockImplementation((request) =>
      handlePublicAssetRequest(request, { ASSET_BUCKET: bucket as unknown as R2Bucket }, delivery.serving.ctx!, {
        cache: delivery,
        componentClient: { resolveComponentDelivery },
      })
    );
  const output = vi.fn(async () => ({ image: () => new Response(png).body! }));
  const input = vi.fn(() => ({ output }));
  const IMAGES = { input } as unknown as Pick<ImagesBinding, 'input'>;
  const read = (path: string, method = 'GET') =>
    handleTtsImage(
      new Request(root + path, {
        method,
        headers: { Range: 'bytes=0-5', 'If-None-Match': '"caller"', Cookie: 'private', Authorization: 'private' },
      }),
      { original, IMAGES },
      { storage, release: 'version' }
    );
  return { read, original, storage, output, input, bucket, usePublications, resolveComponentDelivery };
}

function source(etag: string) {
  return new Response(jpeg, { headers: { 'Content-Type': 'image/jpeg', ETag: `"${etag}"` } });
}

test('battle card previews have smooth corners and their own cache entry beside the uncut card', async () => {
  const { read, original, storage, output, bucket, usePublications } = setup();
  const path = `cards/${id}/card`;
  await bucket.put(path + '.jpg', jpeg);
  usePublications();
  const image = await sharp({ create: { width: 900, height: 1263, channels: 3, background: '#344567' } })
    .png()
    .toBuffer();
  output.mockImplementation(async () => ({ image: () => new Response(image).body! }));
  const uncut = await read(path + '.png?v=one');
  const head = await read(path + '.png?shape=plan&v=one', 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  const plan = await read(path + '.png?v=one&shape=plan&size=36');
  expect(plan.headers.get('X-Public-Cache')).toBe('hit');
  const bytes = await plan.bytes();
  expect(bytes.byteLength).toBe(Number(head.headers.get('Content-Length')));
  const { data, info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  expect(info).toMatchObject({ width: 900, height: 1263, channels: 4 });
  const pixel = (x: number, y: number) => [...data.subarray((y * 900 + x) * 4, (y * 900 + x + 1) * 4)];
  expect(pixel(0, 0)).toEqual([52, 69, 103, 0]);
  expect(pixel(899, 1262)[3]).toBe(0);
  expect(pixel(450, 632)).toEqual([52, 69, 103, 255]);
  expect(pixel(0, 54)[3]).toBe(255);
  const edge = pixel(16, 15)[3]!;
  expect(edge).toBeGreaterThan(0);
  expect(edge).toBeLessThan(255);
  expect(pixel(883, 1247)[3]).toBe(edge);
  expect(Buffer.from(await uncut.bytes())).toEqual(image);
  expect(Buffer.from(await (await read(path + '.png?v=one')).bytes())).toEqual(image);
  expect(storage.stored.size).toBe(2);
  expect(original).toHaveBeenCalledTimes(2);
  expect(original.mock.calls[1]![0].url).toBe(`https://dune.zone/published/${path}.jpg?v=one`);
});

test('crests, leaders and troops use circular previews while preserving exact leader revisions', async () => {
  const { read, original, storage, output } = setup();
  const portrait = jpegBytes({ widthPx: 600, heightPx: 600, progressive: true });
  original.mockImplementation(
    async () => new Response(portrait, { headers: { 'Content-Type': 'image/jpeg', ETag: `"${revisionA}"` } })
  );
  const image = await sharp({ create: { width: 600, height: 600, channels: 3, background: '#bd9242' } })
    .png()
    .toBuffer();
  output.mockImplementation(async () => ({ image: () => new Response(image).body! }));
  expect((await read(leader + '?shape=plan&v=' + revisionB)).status).toBe(503);
  expect(storage.stored.size).toBe(0);
  const pinned = leader + '?v=' + revisionA;
  expect(Buffer.from(await (await read(pinned)).bytes())).toEqual(image);
  for (const path of [
    pinned + '&shape=plan',
    `faction-troops/${leaderId}/troop.png?shape=plan`,
    `faction-troops/${leaderId}.back/troop.png?shape=plan`,
    crest + '?shape=plan&v=' + preview,
  ]) {
    const response = await read(path);
    expect(response.status).toBe(200);
    const { info, data } = await sharp(await response.bytes())
      .raw()
      .toBuffer({ resolveWithObject: true });
    expect(info).toMatchObject({ width: 600, height: 600, channels: 4 });
    const alpha = (x: number, y: number) => data[(y * 600 + x) * 4 + 3]!;
    expect(alpha(64, 64)).toBe(0);
    expect(alpha(300, 0)).toBe(255);
    expect(alpha(300, 300)).toBe(255);
    expect(alpha(87, 88)).toBeGreaterThan(0);
    expect(alpha(87, 88)).toBeLessThan(255);
  }
  expect(original.mock.calls[2]![0].url).toBe(
    `https://dune.zone/published/leaders/${leaderId}/leader.jpg?componentRevision=${revisionA}`
  );
  expect((await read(pinned + '&shape=plan')).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(pinned)).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(crest + '?v=' + preview + '&shape=plan')).headers.get('X-Public-Cache')).toBe('hit');
  expect(storage.stored.size).toBe(5);
});

test('a truncated or scanless progressive image is never cached and a retry can load the complete image', async () => {
  const { read, original, storage, input } = setup();
  const bytes = await sharp({ create: { width: 900, height: 1263, channels: 3, background: '#344567' } })
    .jpeg({ progressive: true })
    .toBuffer();
  const headers = { 'Content-Type': 'image/jpeg', ETag: '"one"' };
  const start = bytes.indexOf(Buffer.from([0xff, 0xda]));
  expect(start).toBeGreaterThan(0);
  const scanless = Buffer.concat([bytes.subarray(0, start), bytes.subarray(-2)]);
  const path = `cards/${id}/card.jpg`;
  for (const incomplete of [bytes.subarray(0, -2), scanless]) {
    original.mockResolvedValueOnce(new Response(incomplete, { headers }));
    expect((await read(path)).status).toBe(503);
    expect(storage.stored.size).toBe(0);
  }
  original.mockResolvedValueOnce(new Response(bytes, { headers }));
  expect(Buffer.from(await (await read(path)).arrayBuffer())).toEqual(bytes);
  expect(storage.stored.size).toBe(1);
  expect(input).not.toHaveBeenCalled();
});

test('a progressive image with mismatched chroma never reaches TTS unchanged if repair fails', async () => {
  const { read, original, storage, output } = setup();
  const bytes = await readFile(join(import.meta.dirname, 'fixtures/unequal-chroma.jpg'));
  original.mockResolvedValueOnce(new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', ETag: '"old"' } }));
  output.mockRejectedValueOnce(new Error('offline'));
  const response = await read('faction-tokens/' + id + '/token.jpg');
  expect(output).toHaveBeenCalledExactlyOnceWith({ format: 'image/png' });
  expect(response.status).toBe(503);
  expect(response.body).toBeNull();
  expect(storage.stored.size).toBe(0);
});

test('table JPEGs exclude plans and board prints and reject a card-sized token before decoding', async () => {
  const { read, original, storage, input } = setup();
  for (const path of [`cards/${id}/card.jpg?shape=plan`, `boards/${id}/board.jpg`, `factions/${id}/sheet.jpg`]) {
    expect((await read(path)).status).toBe(404);
  }
  expect(original).not.toHaveBeenCalled();
  original.mockResolvedValueOnce(source(revisionA));
  expect((await read(`leaders/${leaderId}/leader.jpg?v=${revisionA}`)).status).toBe(404);
  expect(original.mock.calls[0]![0].url).toBe(
    `https://dune.zone/published/leaders/${leaderId}/leader.jpg?componentRevision=${revisionA}`
  );
  expect(input).not.toHaveBeenCalled();
  expect(storage.stored.size).toBe(0);
});

test('battle plans reject other assets, wrong dimensions and oversized streams', async () => {
  const { read, original, storage, output } = setup();
  for (const path of [token, `boards/${id}/board.png`, `decks/${id}/cardback.png`, `cards/short/card.png`]) {
    expect((await read(path + '?shape=plan')).status).toBe(404);
  }
  expect(original).not.toHaveBeenCalled();
  const path = `cards/${id}/card.png?shape=plan`;
  const headers = { 'Content-Type': 'image/jpeg', ETag: '"original"' };
  original.mockResolvedValueOnce(
    new Response(jpegBytes({ widthPx: 1800, heightPx: 1263, progressive: false }), { headers })
  );
  expect((await read(path)).status).toBe(404);
  const oversized = new Uint8Array(2_000_001);
  oversized.set(jpeg);
  original.mockResolvedValueOnce(new Response(oversized, { headers }));
  expect((await read(path)).status).toBe(503);
  expect(output).not.toHaveBeenCalled();
  output.mockResolvedValueOnce({ image: () => new Response(pngBytes(1, 1)).body! });
  expect((await read(path)).status).toBe(503);
  expect(storage.stored.size).toBe(0);
});

test('a cover uses the public thumbnail and shares one daily PNG cache entry across query strings', async () => {
  const { read, original, storage, output, bucket } = setup(covers);
  const delivery = memoryCache();
  const get = vi.fn((key: string) => bucket.get(key));
  const widthPx = 233;
  const heightPx = USER_IMAGE_THUMB_EDGE_PX;
  const thumbnail = pngBytes(widthPx, heightPx);
  await bucket.put(`${hash}.jpg`, jpegBytes({ widthPx, heightPx, progressive: true }));
  original.mockImplementation((request) =>
    handleUserImageRequest(request, { USER_IMAGE_BUCKET: { get, put: bucket.put } }, delivery.serving.ctx!, {
      cache: delivery,
    })
  );
  output.mockResolvedValueOnce({ image: () => new Response(thumbnail).body! });
  const head = await read(`${hash}.png?v=one&width=999`, 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(head.headers.get('Content-Type')).toBe('image/png');
  expect(head.headers.get('Content-Length')).toBe(String(thumbnail.byteLength));
  const sourceRequest = original.mock.calls[0]![0];
  expect(sourceRequest.url).toBe(`https://dune.zone/user-images/${hash}.jpg`);
  expect(sourceRequest.method).toBe('GET');
  expect([...sourceRequest.headers]).toEqual([]);
  expect(get).toHaveBeenCalledExactlyOnceWith(`${hash}.jpg`);
  const hit = await read(`${hash}.png?v=two`);
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect(hit.headers.get('Cache-Control')).toBe('no-store');
  expect(hit.headers.get('X-Robots-Tag')).toBe('noindex');
  expect(hit.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(hit.headers.has('X-TTS-Source-ETag')).toBe(false);
  expect(hit.headers.has('X-TTS-Revision')).toBe(false);
  expect(await hit.bytes()).toEqual(thumbnail);
  expect(original).toHaveBeenCalledTimes(1);
  expect(output).toHaveBeenCalledExactlyOnceWith({ format: 'image/png' });
  expect(storage.stored.size).toBe(1);
  expect([...storage.stored.values()][0]!.headers.get('Cache-Control')).toBe('public, max-age=86400');
});

test('new covers use the published progressive thumbnail without invoking Images', async () => {
  const { read, input, original } = setup(covers);
  const bytes = await sharp({ create: { width: 320, height: 233, channels: 3, background: '#ffac35' } })
    .jpeg({ progressive: true })
    .toBuffer();
  original.mockResolvedValueOnce(new Response(bytes, { headers: { 'Content-Type': 'image/jpeg', ETag: '"thumb"' } }));
  const result = await read(hash + '.jpg');
  expect(result.headers.get('Content-Type')).toBe('image/jpeg');
  expect(Buffer.from(await result.arrayBuffer())).toEqual(bytes);
  expect(original.mock.calls[0]![0].url).toBe('https://dune.zone/user-images/' + hash + '.jpg');
  expect(input).not.toHaveBeenCalled();
});

test('only a content hash with a JPEG or PNG suffix can reach the cover source', async () => {
  const { read, original } = setup(covers);
  for (const path of [
    hash + '.gif',
    hash + '.jpg?shape=plan',
    hash.slice(1) + '.png',
    hash.toUpperCase() + '.png',
    'g'.repeat(64) + '.png',
    hash + '%2Fprivate.png',
    'user-images/' + hash + '.png',
    'https://example.org/' + hash + '.png',
  ]) {
    expect((await read(path)).status).toBe(404);
  }
  expect((await read(hash + '.png', 'POST')).status).toBe(405);
  expect(original).not.toHaveBeenCalled();
});

test('missing covers, empty dimensions and full-size user images never reach Images', async () => {
  const { read, original, storage, input } = setup(covers);
  original.mockResolvedValueOnce(null);
  expect((await read(hash + '.png')).status).toBe(404);
  const large = USER_IMAGE_THUMB_EDGE_PX + 1;
  for (const [widthPx, heightPx] of [
    [large, 100],
    [100, large],
    [0, 100],
    [100, 0],
  ] as const) {
    original.mockResolvedValueOnce(
      new Response(jpegBytes({ widthPx, heightPx, progressive: true }), {
        headers: { 'Content-Type': 'image/jpeg', ETag: '"large"' },
      })
    );
    const result = await read(hash + (widthPx === large ? '.jpg' : '.png'));
    expect(result.status).toBe(404);
    expect(result.headers.get('Cache-Control')).toBe('no-store');
  }
  expect(input).not.toHaveBeenCalled();
  expect(storage.stored.size).toBe(0);
});

test('a HEAD request warms the PNG from the public JPEG without forwarding credentials, ranges or transforms', async () => {
  const { read, original, storage, output, bucket, usePublications } = setup();
  await bucket.put(`spice-cards/${id}/card.jpg`, jpeg);
  usePublications();
  const head = await read(spice + '?v=one&w=160&componentRevision=anything', 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(head.headers.get('Content-Type')).toBe('image/png');
  expect(head.headers.get('Content-Length')).toBe(String(png.byteLength));
  const request = original.mock.calls[0]![0];
  expect(request.url).toBe(`https://dune.zone/published/spice-cards/${id}/card.jpg?v=one`);
  expect(request.method).toBe('GET');
  expect([...request.headers]).toEqual([]);
  expect(output).toHaveBeenCalledExactlyOnceWith({ format: 'image/png' });
  const hit = await read(spice + '?v=one&random=abc');
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect(await hit.bytes()).toEqual(png);
  expect(original).toHaveBeenCalledTimes(1);
  expect(storage.stored.size).toBe(1);
  expect([...storage.stored.values()][0]!.headers.get('Cache-Control')).toBe('public, max-age=3600');
});

test('direct TTS images wait for promotion before caching the requested revision', async () => {
  const { read, bucket, storage, input, usePublications } = setup();
  const key = `spice-cards/${id}/card.jpg`;
  const card = (background: string) =>
    sharp({ create: { width: 900, height: 1263, channels: 3, background } })
      .jpeg({ progressive: true })
      .toBuffer();
  const next = await card('#345678');
  await bucket.put(key, await card('#123456'));
  await bucket.put(pendingImageKey(key), next, { customMetadata: { cacheToken: revisionB } });
  usePublications();

  for (const path of [key, spice]) {
    const response = await read(path + '?v=' + revisionB);
    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  }
  expect(input).not.toHaveBeenCalled();
  expect(storage.stored.size).toBe(0);

  await bucket.put(key, next);
  bucket.objects.delete(pendingImageKey(key));
  const promoted = await read(key + '?v=' + revisionB);
  expect(Buffer.from(await promoted.bytes())).toEqual(next);
  expect((await read(key + '?v=' + revisionB)).headers.get('X-Public-Cache')).toBe('hit');
});

test('only a new source ETag replaces the token PNG, regardless of the number of revision hints', async () => {
  const { read, original, storage, output } = setup();
  await read(token + '?v=first');
  original.mockResolvedValueOnce(new Response(null, { status: 304 }));
  const hit = await read(token + '?v=arbitrary');
  expect(original.mock.calls[1]![0].headers.get('If-None-Match')).toBe('"first"');
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect(await hit.bytes()).toEqual(png);
  expect(output).toHaveBeenCalledTimes(1);
  expect(storage.put).toHaveBeenCalledTimes(1);
  original.mockResolvedValueOnce(source('second'));
  expect((await read(token + '?v=second')).headers.get('X-Public-Cache')).toBe('miss');
  expect((await read(token + '?v=second')).headers.get('X-Public-Cache')).toBe('hit');
  expect(original).toHaveBeenCalledTimes(3);
  expect(output).toHaveBeenCalledTimes(2);
  expect(storage.stored.size).toBe(1);
});

test.each([revisionA, 'local-fixture', 'revision_2.0~A', 'art%20version%3A1'])(
  'selecting a faction reuses crest %s without revalidating the publication',
  async (revision) => {
    const { read, bucket, original, storage, output, usePublications } = setup();
    const key = `faction-tokens/${id}/token.jpg`;
    await bucket.put(key, jpeg);
    usePublications();
    const faction = { id, slug: 'atreides', name: 'Atreides' };
    const token = `/published/${key}?v=${revision}`;
    const draft = await ttsRuleset(
      async (path) =>
        path === 'playCatalogue:rulesetSupply'
          ? { ruleset: faction, slots: [], board: null }
          : {
              page: [{ ...faction, token, color: '#123456', linked: true, published: true }],
              isDone: true,
              continueCursor: '',
            },
      id
    );
    const previewPath = draft!.factions[0]!.token!.replace('/published/', '').replace('.jpg', '.png');
    expect(previewPath).toBe(crest + '?v=' + revision);
    expect((await read(previewPath)).headers.get('X-Public-Cache')).toBe('miss');
    expect(new URL(original.mock.calls[0]![0].url).searchParams.get('v')).toBe(decodeURIComponent(revision));
    const head = vi.spyOn(bucket, 'head');
    const get = vi.spyOn(bucket, 'get');
    expect((await read(crest + '?v=' + revision)).headers.get('X-Public-Cache')).toBe('hit');
    expect(head).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
    expect(original).toHaveBeenCalledTimes(1);
    expect(output).toHaveBeenCalledTimes(1);
    expect(storage.put).toHaveBeenCalledTimes(1);
  }
);

test.each([
  [preview, revisionA],
  [revisionA, preview],
])('the two crest URLs share one PNG after validating %s then %s', async (first, second) => {
  const { read, bucket, original, storage, output, usePublications } = setup();
  const key = `faction-tokens/${id}/token.jpg`;
  await bucket.put(key, jpeg);
  const head = vi.spyOn(bucket, 'head');
  const get = vi.spyOn(bucket, 'get');
  usePublications();
  const started = Date.parse('2026-10-19T13:00:00Z');
  const now = vi.spyOn(Date, 'now').mockReturnValue(started);
  try {
    expect((await read(crest + '?v=' + first)).headers.get('X-Public-Cache')).toBe('miss');
    now.mockReturnValue(started + 10 * 60_000);
    expect((await read(crest + '?v=' + second, 'HEAD')).headers.get('X-Public-Cache')).toBe('hit');
    expect(original.mock.calls[1]![0].headers.has('If-None-Match')).toBe(true);
    for (const hint of [preview, revisionA, preview, revisionA]) {
      const hit = await read(crest + '?v=' + hint);
      expect(hit.headers.get('X-Public-Cache')).toBe('hit');
      expect(hit.headers.has('X-TTS-Preview')).toBe(false);
      expect(hit.headers.has('X-TTS-Expires')).toBe(false);
      expect(hit.headers.has('X-TTS-Revision')).toBe(false);
      expect(await hit.bytes()).toEqual(png);
    }
    expect(head).toHaveBeenCalledTimes(3);
    expect(head).toHaveBeenCalledWith(pendingImageKey(key));
    expect(get).toHaveBeenCalledTimes(1);
    expect(original).toHaveBeenCalledTimes(2);
    expect(output).toHaveBeenCalledTimes(1);
    expect(storage.stored.size).toBe(1);
    expect([...storage.stored.values()][0]!.headers.get('Cache-Control')).toBe('public, max-age=3000');

    for (const hint of ['arbitrary', 'tts-2026-02-31', revisionB, 'tts-2030-01-01']) {
      await read(crest + '?v=' + hint);
    }
    expect(storage.put).toHaveBeenCalledTimes(2);
  } finally {
    now.mockRestore();
  }
});

test('a replaced crest validates both callers against the new ETag', async () => {
  const { read, original, output } = setup();
  await read(crest + '?v=' + preview);
  original.mockResolvedValueOnce(new Response(null, { status: 304, headers: { ETag: '"first"' } }));
  await read(crest + '?v=' + revisionA);
  original.mockResolvedValueOnce(source('second'));
  expect((await read(crest + '?v=' + revisionB)).headers.get('X-Public-Cache')).toBe('miss');
  original.mockResolvedValueOnce(new Response(null, { status: 304, headers: { ETag: '"second"' } }));
  await read(crest + '?v=' + preview);
  expect(original.mock.calls[3]![0].headers.get('If-None-Match')).toBe('"second"');
  await read(crest + '?v=' + revisionB);
  await read(crest + '?v=' + preview);
  expect(original).toHaveBeenCalledTimes(4);
  expect(output).toHaveBeenCalledTimes(2);
});

test('a pinned leader loads revision B while both the PNG and the public resolution still hold A', async () => {
  const { read, original, storage, output, bucket, usePublications, resolveComponentDelivery } = setup();
  const job = { jobId: 'leader', assetType: 'faction-leader' as const, assetId: leaderId, expiresAt: 1 };
  const geometry = {
    width: 600,
    height: 600,
    parts: [{ key: 'name' as const, x: 0.1, y: 0.7, width: 0.8, height: 0.2 }],
  };
  await putComponentEnvelope(bucket, job, 'a'.repeat(64), revisionA, jpeg, geometry);
  const next = jpegBytes({ widthPx: 600, heightPx: 600, progressive: true });
  await putComponentEnvelope(bucket, job, 'b'.repeat(64), revisionB, next, geometry);
  usePublications();
  expect((await read(leader + '?v=' + revisionA)).status).toBe(200);
  const portrait = pngBytes(600, 600);
  output.mockResolvedValueOnce({ image: () => new Response(portrait).body! });
  const fresh = await read(leader + '?v=' + revisionB + '&componentRevision=' + revisionA);
  expect(fresh.status).toBe(200);
  expect(await fresh.bytes()).toEqual(portrait);
  expect((await read(leader + '?v=' + revisionB)).headers.get('X-Public-Cache')).toBe('hit');
  expect(resolveComponentDelivery).toHaveBeenCalledTimes(1);
  expect(original).toHaveBeenCalledTimes(2);
  expect(storage.stored.size).toBe(1);
  expect(await (await read(leader)).bytes()).toEqual(png);
});

test('unavailable leader revisions never fall back to another portrait', async () => {
  const { read, original, storage, output } = setup();
  expect((await read(leader + '?v=invalid')).status).toBe(400);
  expect(original).not.toHaveBeenCalled();
  original.mockResolvedValueOnce(source(revisionA));
  expect((await read(leader + '?v=' + revisionA)).status).toBe(200);
  for (const response of [
    source(revisionA),
    new Response(null, { status: 304 }),
    new Response(null, { status: 503 }),
  ]) {
    original.mockResolvedValueOnce(response);
    const failed = await read(leader + '?v=' + revisionB);
    expect(failed.status).toBe(503);
    expect(failed.headers.get('Cache-Control')).toBe('no-store');
    expect(failed.body).toBeNull();
  }
  expect(storage.put).toHaveBeenCalledTimes(1);
  expect(output).toHaveBeenCalledTimes(1);
  expect((await read(leader + '?v=' + revisionA)).headers.get('X-Public-Cache')).toBe('hit');
});

test('a custom board skin loads its published full-size image by its 64-character hash', async () => {
  const { read, original, bucket, usePublications, output } = setup();
  const hash = customSkinImageId('a'.repeat(64), 'b'.repeat(64));
  const path = `custom-board-skins/${hash}/skin`;
  const skin = pngBytes(SKIN_IMAGE_SIZE, SKIN_IMAGE_SIZE);
  await bucket.put(
    path + '.jpg',
    jpegBytes({ widthPx: SKIN_IMAGE_SIZE, heightPx: SKIN_IMAGE_SIZE, progressive: true })
  );
  usePublications();
  output.mockResolvedValueOnce({ image: () => new Response(skin).body! });
  const result = await read(path + '.png');
  expect(result.status).toBe(200);
  expect(await result.bytes()).toEqual(skin);
  expect(original.mock.calls[0]![0].url).toBe(`https://dune.zone/published/${path}.jpg`);
  expect((await read(path + '.png')).headers.get('X-Public-Cache')).toBe('hit');
  expect(original).toHaveBeenCalledTimes(1);
});

test('only published image paths reach the source handler', async () => {
  const { read, original } = setup();
  for (const path of [
    `factions/${id}/sheet.png`,
    `spice-cards/${id}/secret.png`,
    `spice-cards/${id}%2Fhidden/card.png`,
    `private/${id}/sheet.png`,
    'https://example.com/image.png',
  ]) {
    expect((await read(path)).status).toBe(404);
  }
  expect((await read(spice, 'POST')).status).toBe(405);
  expect(original).not.toHaveBeenCalled();
});

test('missing, private and broken sources never become cached images', async () => {
  const { read, original, storage, input } = setup();
  const privateImage = source('first');
  privateImage.headers.set('Cache-Control', 'private');
  for (const [response, expected] of [
    [new Response(null, { status: 404 }), 404],
    [new Response(null, { status: 503 }), 503],
    [privateImage, 503],
    [new Response('not a picture'), 503],
  ] as const) {
    original.mockResolvedValueOnce(response);
    const result = await read(token);
    expect(result.status).toBe(expected);
    expect(result.headers.get('Cache-Control')).toBe('no-store');
  }
  expect(input).not.toHaveBeenCalled();
  expect(storage.stored.size).toBe(0);
});

test('failed or resized transformations never serve a mislabeled JPEG and the next request can retry', async () => {
  const { read, output, storage } = setup();
  output.mockRejectedValueOnce(new Error('offline'));
  output.mockResolvedValueOnce({ image: () => new Response(pngBytes(1, 1)).body! });
  output.mockResolvedValueOnce({ image: () => new Response(jpeg).body! });
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await read(spice);
    expect(result.status).toBe(503);
    expect(result.body).toBeNull();
  }
  expect(storage.stored.size).toBe(0);
  expect((await read(spice)).status).toBe(200);
});
