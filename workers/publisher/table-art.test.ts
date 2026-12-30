import { createHash } from 'node:crypto';

import sharp from 'sharp';
import { expect, test, vi } from 'vite-plus/test';

import { resolveTableArt } from './table-art';
import { handleTableFile } from './table-files';
import { memoryCache, memoryR2Bucket } from './test-helpers';

const origin = 'https://dune.zone';
const id = 'a'.repeat(32);
const member = '10000000-1000-4000-8000-100000000001';
const revision = '10000000-1000-4000-8000-100000000002';
const token = `/published/faction-tokens/${id}/token.jpg`;
const leader = `/published/leaders/${id}.${member}/leader.jpg`;
const card = `/published/cards/${id}/card.jpg`;

function hash(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

function image(width = 600, height = width, background = '#835620') {
  return sharp({ create: { width, height, background, channels: 3 } })
    .jpeg({ progressive: true })
    .toBuffer();
}

function source(bytes: Uint8Array, tag = 'first', type = 'image/jpeg') {
  return new Response(bytes, {
    headers: {
      'Content-Length': String(bytes.length),
      'Content-Type': type,
      ETag: `"${tag}"`,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

function setup() {
  const bucket = memoryR2Bucket();
  const storage = { ...memoryCache(), delete: vi.fn() };
  const original = vi.fn<(request: Request) => Promise<Response | null>>();
  const input = vi.fn();
  const env = { original, IMAGES: { input }, ASSET_BUCKET: bucket };
  const resolve = (paths: string[]) => resolveTableArt(paths, env, { storage, release: 'r1' }, origin);
  return { resolve, original, bucket, input, storage };
}

test('Play and TTS share a published print, revalidate changes and preserve each previous download', async () => {
  const { resolve, original, bucket, input, storage } = setup();
  const first = await image();
  const second = await image(600, 600, '#677090');
  const a = `/published/files/${hash(first)}.jpg`;
  const b = `/published/files/${hash(second)}.jpg`;
  const preview = `/api/tts/v1/images/faction-tokens/${id}/token.jpg?v=tts-2026-10-19`;
  const current = token + '?v=one';
  original
    .mockResolvedValueOnce(source(first))
    .mockResolvedValueOnce(new Response(null, { status: 304, headers: { ETag: '"first"' } }))
    .mockResolvedValueOnce(source(second, 'second'))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect(await resolve([token, token, current, preview])).toEqual({ [token]: a, [current]: a, [preview]: a });
  expect(original).toHaveBeenCalledTimes(1);
  expect(original.mock.calls[0]![0].url).toBe(origin + token);
  expect(await resolve([token])).toEqual({ [token]: a });
  expect(original.mock.calls[1]![0].headers.get('If-None-Match')).toBe('"first"');
  expect(bucket.puts).toBe(1);
  expect(await resolve([current])).toEqual({ [current]: b });
  expect(await resolve([preview])).toEqual({});
  expect(storage.stored.size).toBe(1);
  expect(bucket.puts).toBe(2);
  for (const [path, bytes] of [
    [a, first],
    [b, second],
  ] as const) {
    const download = await handleTableFile(new Request(origin + path), bucket);
    expect(Buffer.from(await download.bytes())).toEqual(bytes);
  }
  expect(input).not.toHaveBeenCalled();
});

test('pinned leaders require their exact public revision and share files across the two URL spellings', async () => {
  const { resolve, original, bucket } = setup();
  const jpeg = await image();
  const pin = leader + '?componentRevision=' + revision;
  const version = leader + '?v=' + revision;
  const file = `/published/files/${hash(jpeg)}.jpg`;
  original.mockResolvedValueOnce(source(jpeg, 'wrong')).mockResolvedValueOnce(source(jpeg, revision));
  expect(await resolve([version])).toEqual({});
  expect(bucket.puts).toBe(0);
  expect(await resolve([pin, version])).toEqual({ [pin]: file, [version]: file });
  expect(original.mock.calls.map(([request]) => request.url)).toEqual([origin + pin, origin + pin]);
});

test('an unchanged public cover thumbnail already has its file hash and needs no copy', async () => {
  const { resolve, bucket, original } = setup();
  const bytes = await image(320, 180);
  const cover = `/user-images/${hash(bytes)}.jpg`;
  const proxy = `/api/tts/v1/covers/${hash(bytes)}.jpg`;
  original.mockResolvedValueOnce(source(bytes)).mockResolvedValueOnce(source(await image()));
  expect(await resolve([cover, proxy])).toEqual({ [cover]: cover, [proxy]: cover });
  expect(await resolve([`/user-images/${'b'.repeat(64)}.jpg`])).toEqual({});
  expect(bucket.puts).toBe(0);
});

test('presets, authored backs, boards and faction sheets keep the hash of the public bytes', async () => {
  const { resolve, original } = setup();
  const jpg = await image(900, 1263);
  const back = await image();
  const sources = new Map([
    ['/published/cardback-presets/traitor/cardback.jpg', jpg],
    [`/published/decks/${id}/cardback.jpg`, jpg],
    [`/published/round-tokens/${id}.back/token.jpg`, back],
    [`/published/faction-troops/${id}.${member}.back/troop.jpg`, back],
    [`/published/boards/${id}/board.jpg`, await image(1948)],
    [`/published/factions/${id}/sheet.pdf`, Buffer.from('%PDF-1.7\n%%EOF')],
  ]);
  original.mockImplementation(async (request) => {
    const path = new URL(request.url).pathname;
    return source(sources.get(path)!, 'first', path.endsWith('pdf') ? 'application/pdf' : 'image/jpeg');
  });
  const result = await resolve([...sources.keys()]);
  for (const [path, bytes] of sources) {
    expect(result[path]).toBe(`/published/files/${hash(bytes)}.${path.slice(-3)}`);
  }
});

test('resolution rejects non-public or unavailable data and lets the remaining prints load', async () => {
  const { resolve, original, bucket, storage } = setup();
  const bytes = await image();
  const hidden = source(bytes);
  hidden.headers.set('Cache-Control', 'private');
  const oversized = source(bytes);
  oversized.headers.set('Content-Length', '3000000');
  const truncated = source(bytes.subarray(0, -2));
  const nonImage = source(bytes, 'one', 'text/html');
  const paths = Array.from({ length: 6 }, (_, index) => token.replace(id, String(index).repeat(32)));
  original
    .mockResolvedValueOnce(hidden)
    .mockResolvedValueOnce(oversized)
    .mockResolvedValueOnce(truncated)
    .mockResolvedValueOnce(nonImage)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(source(bytes));
  expect(await resolve(paths)).toEqual({ [paths[5]!]: `/published/files/${hash(bytes)}.jpg` });
  expect(bucket.puts).toBe(1);
  expect(storage.stored.size).toBe(1);
});

test('only recognized table sources can ask the public origin for bytes', async () => {
  const { resolve, original, bucket } = setup();
  const invalid = [
    origin + token,
    '//example.org' + token,
    '/private/' + token,
    '/published/not-art/..' + token.slice('/published'.length),
    '/published/files/' + 'a'.repeat(64) + '.jpg',
    `/published/rulebooks/${id}/editions/1/rulebook.pdf`,
    '/__user-images/ingest',
    `/user-images/${id}.jpg`,
    leader + '?v=bad',
    token + '?custom=1',
    token + '?v=one&v=two',
    token + '?shape=plan',
    card + '?w=500',
    card + '?componentRevision=' + revision,
    card + '#private',
  ];
  expect(await resolve(invalid)).toEqual({});
  expect(original).not.toHaveBeenCalled();
  expect(bucket.puts).toBe(0);
});
