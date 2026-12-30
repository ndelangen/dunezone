import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { expect, test, vi } from 'vite-plus/test';

import { publishedHref, publishedR2Key } from '../../src/shared/asset-publishing/publicationTargets';
import { assetPublishingFaction } from '../../src/shared/factions/fixtures/assetPublishingFaction';
import { legacyVariant } from '../../src/shared/media/legacyVariant';
import { mediaVariantKey } from './media';
import { publicCacheKey } from './public-cache';
import { PUBLISHER_CACHE_TOKEN_METADATA_KEY } from './r2';
import { memoryCache, memoryR2Bucket, pngBytes, requestUrl } from './test-helpers';
import { ttsFaction } from './tts-data';
import { handleTtsShield, shieldFootObj, shieldObj } from './tts-shield';

const root = 'https://dune.zone/api/tts/v1/';
const id = 'a'.repeat(32);
const file = 'shields/' + id + '.png';
const publication = '07fed049-d7d8-443b-9160-f4c67b5b7d0d';
const tokenKey = publishedR2Key('faction-token', id);
const portrait = '/image/leader/official/paul.jpg';

async function setup(bucket = memoryR2Bucket()) {
  const cache = { storage: { ...memoryCache(), delete: vi.fn() }, release: 'current' };
  const path = await publicCacheKey(new URL(root + 'factions/' + id + '.json'), cache, 'tts');
  const publish = async ({ name = 'Atreides', image = portrait, crest = publication } = {}) => {
    const definition = await ttsFaction(
      async () => ({
        faction: { id, name, slug: 'atreides' },
        token: publishedHref('faction-token', id, crest),
        data: { ...assetPublishingFaction, name, hero: { name: 'Paul', image } },
        cardbacks: { traitor: null, alliance: null },
        leaders: [],
      }),
      id
    );
    await cache.storage.put(path, Response.json(definition));
    await bucket.put(tokenKey, new Uint8Array([1]), {
      customMetadata: { [PUBLISHER_CACHE_TOKEN_METADATA_KEY]: crest },
    });
    return file + '?v=' + definition?.shieldRevision;
  };
  const texture = await publish();
  const original = vi.fn(async (_request: Request): Promise<Response | null> => {
    const source = await bucket.head(tokenKey);
    return (
      source &&
      new Response('public', {
        headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public', ETag: source.httpEtag },
      })
    );
  });
  const media = vi.fn(
    async (_input: RequestInfo | URL) => new Response('media', { headers: { 'Content-Type': 'image/png' } })
  );
  const png = pngBytes(1600, 801);
  const output = vi.fn(async () => ({ image: () => new Response(png).body! }));
  const draw = vi.fn().mockReturnThis();
  const transform = vi.fn().mockReturnThis();
  const text = vi.fn(() => ({ transform }));
  const IMAGES = { text, input: () => ({ output, transform, draw }) } as unknown as Pick<
    ImagesBinding,
    'input' | 'text'
  >;
  const env = {
    CONVEX_CLOUD_BASE_URL: 'https://exuberant-finch-263.eu-west-1.convex.cloud' as const,
    MEDIA_BUCKET: memoryR2Bucket(),
    ASSET_BUCKET: bucket,
    ASSETS: { fetch: media },
    IMAGES,
  };
  const writes: Promise<unknown>[] = [];
  const read = (file: string, method = 'GET') =>
    handleTtsShield(
      new Request(root + file, { method, headers: { Cookie: 'private', Authorization: 'private' } }),
      env,
      cache,
      { readToken: original, ctx: { waitUntil: (write) => writes.push(write) } }
    );
  return {
    read,
    original,
    media,
    draw,
    text,
    output,
    png,
    cache,
    texture,
    publish,
    bucket,
    writes,
    frames: env.MEDIA_BUCKET,
  };
}

test('all three shield panels show their print from the board and disappear from the owner’s seat', () => {
  const lines = shieldObj().split('\n');
  const positions = lines.filter((line) => line.startsWith('v ')).map((line) => line.split(' ').slice(1).map(Number));
  expect(positions).toHaveLength(12);
  expect(positions.every(([x, y, z]) => Math.abs(x) < 5 && y >= 0 && z <= 0 && z > -2.85)).toBe(true);
  expect(positions.filter(([, y]) => y === 0)).toHaveLength(4);
  expect(positions[4][2]).toBeLessThan(positions[5][2] - 1.5);
  const shield = new OBJLoader().parse(shieldObj());
  const inspect = (x: number, side: number) =>
    new Raycaster(new Vector3(x, 1.5, 8 * side), new Vector3(0, 0, -side)).intersectObject(shield);
  const samples = [-2.7, 0, 2.7].map((x) => {
    expect(inspect(x, -1)).toHaveLength(0);
    const outside = inspect(x, 1);
    expect(outside).toHaveLength(1);
    return outside[0].uv!.x;
  });
  expect(samples[0]).toBeLessThan(0.25);
  expect(samples[1]).toBeCloseTo(0.5);
  expect(samples[2]).toBeGreaterThan(0.75);
});

test('the only collider is a closed foot at the bottom of the centre panel', () => {
  const foot = new OBJLoader().parse(shieldFootObj());
  const bounds = new Box3().setFromObject(foot);
  expect(bounds.min.y).toBe(0);
  expect(bounds.max.y).toBeLessThan(0.025);
  expect(bounds.getSize(new Vector3()).x).toBeLessThan(1);
  expect(bounds.getSize(new Vector3()).z).toBeLessThan(0.1);
  expect(new Raycaster(new Vector3(0, 0.5, -2), new Vector3(0, 0, 1)).intersectObject(foot)).toHaveLength(0);
  expect(new Raycaster(new Vector3(0.1, 0.5, 0), new Vector3(0, -1, 0)).intersectObject(foot)).toHaveLength(1);
  const lines = shieldFootObj().split('\n');
  const edges = new Set<string>();
  for (const face of lines.filter((line) => line.startsWith('f '))) {
    const indices = face.split(' ').slice(1);
    for (const [i, a] of indices.entries()) {
      const b = indices[(i + 1) % 3];
      if (!edges.delete(b + '-' + a)) {
        expect(edges.has(a + '-' + b)).toBe(false);
        edges.add(a + '-' + b);
      }
    }
  }
  expect(edges.size).toBe(0);
});

test.each([
  ['shield.obj', shieldObj],
  ['shield-foot.obj', shieldFootObj],
] as const)('%s is public and independent of the faction portrait', async (path, model) => {
  const { read, original, media, texture } = await setup();
  const response = await read(path + '?v=88');
  expect(response.headers.get('Content-Type')).toBe('model/obj');
  expect(await response.text()).toBe(model());
  const head = await read(path, 'HEAD');
  expect(head.body).toBeNull();
  expect(head.headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(texture, 'POST')).status).toBe(405);
  expect((await read('shields/not-an-id.png')).status).toBe(404);
  expect(original).not.toHaveBeenCalled();
  expect(media).not.toHaveBeenCalled();
});

test('each shield uses its own public crest and hero, with Desdemona on the centre panel', async () => {
  const { read, media, original, draw, text, output, png, texture } = await setup();
  const head = await read(texture + '&ignored', 'HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(media.mock.calls.map(([url]) => requestUrl(url)).sort()).toEqual([
    'https://dune.zone' + portrait,
    'https://dune.zone/image/shield/shield-base.png',
  ]);
  const [request] = original.mock.calls[0];
  expect([...request.headers]).toEqual([]);
  expect(request.url).toBe('https://dune.zone' + publishedHref('faction-token', id, publication));
  expect(text).toHaveBeenCalledWith(
    'ATREIDES',
    expect.objectContaining({ font: { url: 'https://dune.zone/font/desdemona-black-regular.woff' } })
  );
  expect(draw).toHaveBeenCalledTimes(5);
  const hit = await read(texture);
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect(await hit.bytes()).toEqual(png);
  expect(output).toHaveBeenCalledExactlyOnceWith({ format: 'image/png' });
});

test('a missing or private crest cannot populate the shield cache', async () => {
  const { read, original, cache, output, texture } = await setup();
  original
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(
      new Response('private', { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private' } })
    );
  expect((await read(texture)).status).toBe(503);
  expect((await read(texture)).status).toBe(503);
  expect(cache.storage.stored.size).toBe(1);
  expect(output).not.toHaveBeenCalled();
  expect((await read(texture)).status).toBe(200);
});

test.each([
  { name: 'House Atreides' },
  { image: '/image/leader/official/jessica.png' },
  { crest: '1997ce64-d190-4a14-88e0-a80de3a5b961' },
])('a new shield URL fetches the new artwork after a change to %o', async (change) => {
  const { read, publish, texture, output, png } = await setup();
  expect(await (await read(texture)).bytes()).toEqual(png);
  const next = await publish(change);
  expect(next).not.toBe(texture);
  const updated = new Uint8Array([...png, 1]);
  output.mockResolvedValueOnce({ image: () => new Response(updated).body! });
  const response = await read(next);
  expect(response.headers.get('X-Public-Cache')).toBe('miss');
  expect(await response.bytes()).toEqual(updated);
  expect(await (await read(next)).bytes()).toEqual(updated);
  expect(await (await read(texture)).bytes()).toEqual(png);
  expect(output).toHaveBeenCalledTimes(2);
});

test('only the published shield revision can populate an empty cache', async () => {
  const { read, publish, texture, original, cache, output, bucket } = await setup();
  for (const invalid of [file, file + '?v=bad', texture + '&v=bad']) {
    expect((await read(invalid)).status).toBe(400);
  }
  const next = await publish({ name: 'House Atreides' });
  for (const unknown of [texture, file + '?v=' + 'f'.repeat(64)]) {
    const response = await read(unknown);
    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  }
  expect(cache.storage.stored.size).toBe(1);
  expect([...bucket.objects.keys()]).toEqual([tokenKey]);
  expect(original).not.toHaveBeenCalled();
  expect(output).not.toHaveBeenCalled();
  expect((await read(next)).status).toBe(200);
});

test('a saved table can restore an earlier shield on another edge without rendering the newer crest', async () => {
  const { read, texture, bucket, png } = await setup();
  expect((await read(texture)).status).toBe(200);
  const key = `tts/v1/shields/${id}/${texture.split('?v=')[1]}.png`;
  expect(bucket.objects.get(key)?.options.onlyIf).toEqual({ etagDoesNotMatch: '*' });
  const cold = await setup(bucket);
  await cold.publish({ crest: '1997ce64-d190-4a14-88e0-a80de3a5b961', name: 'New name' });
  expect(await (await cold.read(texture)).bytes()).toEqual(png);
  expect((await cold.read(texture, 'HEAD')).headers.get('X-Public-Cache')).toBe('hit');
  expect(cold.original).not.toHaveBeenCalled();
  expect(cold.output).not.toHaveBeenCalled();
});

test('an incorrectly sized shield never enters either cache', async () => {
  const { texture, read, cache, bucket, output } = await setup();
  output.mockResolvedValueOnce({ image: () => new Response(pngBytes(800, 801)).body! });
  expect((await read(texture)).status).toBe(503);
  expect(cache.storage.stored.size).toBe(1);
  expect([...bucket.objects.keys()]).toEqual([tokenKey]);
  expect((await read(texture)).status).toBe(200);
});

test('a rejected crest keeps the frame cache write alive for the next shield', async () => {
  const { read, texture, original, frames, writes, cache } = await setup();
  const frame = '/image/shield/shield-base.png';
  const variant = legacyVariant(frame)!;
  const bytes = pngBytes(1600, 801);
  await frames.put(mediaVariantKey(variant), bytes, {
    customMetadata: { sha256: 'e'.repeat(64), bytes: String(bytes.length) },
  });
  original.mockResolvedValueOnce(null);
  expect((await read(texture)).status).toBe(503);
  expect(writes).toHaveLength(1);
  await Promise.all(writes);
  const cached = await cache.storage.match(new Request('https://dune.zone' + frame + '?variant=' + variant));
  expect(await cached?.bytes()).toEqual(bytes);
  expect((await read(texture)).status).toBe(200);
  expect(writes).toHaveLength(1);
});

test('a stale definition or a republish between the metadata and the crest cannot mix two revisions', async () => {
  const { read, publish, texture, original, cache, output, bucket } = await setup();
  await bucket.put(tokenKey, new Uint8Array([2]), {
    customMetadata: { [PUBLISHER_CACHE_TOKEN_METADATA_KEY]: 'different' },
  });
  expect((await read(texture)).status).toBe(503);
  expect(original).not.toHaveBeenCalled();
  await publish();
  original.mockResolvedValueOnce(
    new Response('new crest', { headers: { 'Content-Type': 'image/jpeg', ETag: '"changed"' } })
  );
  expect((await read(texture)).status).toBe(503);
  expect(cache.storage.stored.size).toBe(1);
  expect(output).not.toHaveBeenCalled();
  expect((await read(texture)).status).toBe(200);
});
