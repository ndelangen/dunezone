import { createHash } from 'node:crypto';

import { expect, test, vi } from 'vite-plus/test';

import { handleTableFile, storeTableFile } from './table-files';
import { memoryCache, memoryR2Bucket } from './test-helpers';

const ORIGIN = 'https://dune.zone';
const BYTES = new Uint8Array([0, 1, 2, 255, 0]).subarray(1, 4);
const HASH = createHash('sha256').update(BYTES).digest('hex');
const PATH = `/published/files/${HASH}.jpg`;
const KEY = `table-files/${HASH}.jpg`;
const IMMUTABLE = 'public, max-age=31536000, immutable';

test('identical exports share the hash of the final bytes and older saves keep their bytes after an edit', async () => {
  const bucket = memoryR2Bucket();
  expect(await storeTableFile(bucket, BYTES, 'jpg')).toBe(PATH);
  expect(await storeTableFile(bucket, BYTES.slice(), 'jpg')).toBe(PATH);
  expect(bucket.puts).toBe(1);
  expect(bucket.objects.get(KEY)?.options).toMatchObject({
    onlyIf: { etagDoesNotMatch: '*' },
    sha256: HASH,
    httpMetadata: { contentType: 'image/jpeg' },
  });
  const changed = await storeTableFile(bucket, new Uint8Array([1, 2, 254]), 'jpg');
  expect(changed).not.toBe(PATH);
  const old = await handleTableFile(new Request(ORIGIN + PATH), bucket);
  expect(new Uint8Array(await old.arrayBuffer())).toEqual(BYTES);
});

test('an export racing another writer accepts its matching upload and refuses conflicting metadata', async () => {
  const bucket = memoryR2Bucket();
  await storeTableFile(bucket, BYTES, 'jpg');
  const original = bucket.objects.get(KEY)!;
  const racing = { put: bucket.put, head: vi.fn(bucket.head).mockResolvedValueOnce(null) };
  expect(await storeTableFile(racing, BYTES, 'jpg')).toBe(PATH);
  expect(bucket.objects.get(KEY)).toBe(original);
  original.options.customMetadata = { sha256: 'a'.repeat(64) };
  await expect(storeTableFile(bucket, BYTES, 'jpg')).rejects.toThrow('Could not verify');
  expect(bucket.objects.get(KEY)).toBe(original);
});

test.each([
  ['jpg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['pdf', 'application/pdf'],
  ['obj', 'model/obj'],
] as const)('a %s download offers the same headers for GET and HEAD', async (extension, contentType) => {
  const bucket = memoryR2Bucket();
  const path = await storeTableFile(bucket, BYTES, extension);
  const url = ORIGIN + path;
  const get = vi.spyOn(bucket, 'get');
  const head = await handleTableFile(new Request(url, { method: 'HEAD' }), bucket);
  expect(get).not.toHaveBeenCalled();
  expect(head.body).toBeNull();
  expect(head.status).toBe(200);
  expect(Object.fromEntries(head.headers)).toMatchObject({
    'access-control-allow-origin': '*',
    'cache-control': IMMUTABLE,
    'content-length': String(BYTES.byteLength),
    'content-type': contentType,
    etag: `"${HASH}"`,
    'x-content-type-options': 'nosniff',
  });
  const response = await handleTableFile(new Request(url, { headers: { 'If-None-Match': '"old"' } }), bucket);
  expect(Object.fromEntries(response.headers)).toEqual(Object.fromEntries(head.headers));
  expect(new Uint8Array(await response.arrayBuffer())).toEqual(BYTES);
});

test('the edge serves the same GET, HEAD and conditional reads as R2 without splitting on query parameters', async () => {
  const bucket = memoryR2Bucket();
  const cache = memoryCache();
  const path = await storeTableFile(bucket, BYTES, 'jpg');
  const read = (suffix: string, init?: RequestInit) =>
    handleTableFile(new Request(ORIGIN + path + suffix, init), bucket, cache.serving);
  for (const location of ['bucket', 'edge']) {
    if (location === 'edge') {
      bucket.objects.clear();
    }
    for (const tag of [`"${HASH}"`, `"old", W/"${HASH}"`, '*']) {
      const validated = await read('', { headers: { 'If-None-Match': tag } });
      expect(validated.status).toBe(304);
      expect(validated.body).toBeNull();
      expect(validated.headers.get('Cache-Control')).toBe(IMMUTABLE);
      expect(validated.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(validated.headers.get('ETag')).toBe(`"${HASH}"`);
    }
    const head = await read('', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(head.body).toBeNull();
    const response = await read(`?test=${location}`);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(BYTES);
    await cache.settle();
    expect([...cache.stored.keys()]).toEqual([ORIGIN + path]);
  }
});

test('a bundled file can fill the edge cache while R2 is empty, only if its bytes match the URL', async () => {
  const bucket = memoryR2Bucket();
  const cache = memoryCache();
  const bundled = vi.fn(async (): Promise<Uint8Array | null> => BYTES);
  const read = (init?: RequestInit) =>
    handleTableFile(new Request(ORIGIN + PATH, init), bucket, { ...cache.serving, fallback: bundled });
  bundled.mockResolvedValueOnce(null);
  expect((await read()).status).toBe(404);
  bundled.mockResolvedValueOnce(BYTES.slice(1));
  const wrong = await read();
  expect(wrong.status).toBe(503);
  expect(wrong.headers.get('Cache-Control')).toBe('no-store');
  const head = await read({ method: 'HEAD' });
  expect(head.body).toBeNull();
  expect(head.headers.get('Content-Length')).toBe(String(BYTES.byteLength));
  expect((await read({ headers: { 'If-None-Match': '*' } })).status).toBe(304);
  await cache.settle();
  expect(cache.stored.size).toBe(0);
  expect(new Uint8Array(await (await read()).arrayBuffer())).toEqual(BYTES);
  await cache.settle();
  expect(cache.stored.size).toBe(1);
  expect(bucket.puts).toBe(0);
  bundled.mockClear();
  expect((await read()).status).toBe(200);
  expect(bundled).not.toHaveBeenCalled();
});

test('a matching ETag cannot hide a corrupt bundled file', async () => {
  const bucket = memoryR2Bucket();
  const get = vi.spyOn(bucket, 'get');
  const request = new Request(ORIGIN + PATH, { headers: { 'If-None-Match': `"${HASH}"` } });
  const answer = await handleTableFile(request, bucket, { fallback: async () => BYTES.slice(1) });
  expect(answer.status).toBe(503);
  expect(answer.headers.get('Cache-Control')).toBe('no-store');
  expect(get).not.toHaveBeenCalled();
});

test('an unknown file stays missing even when the caller guesses its ETag, and the route never accepts uploads', async () => {
  const bucket = memoryR2Bucket();
  const cache = memoryCache();
  for (const method of ['GET', 'HEAD', 'PUT', 'POST', 'DELETE']) {
    const request = new Request(ORIGIN + PATH, { method, headers: { 'If-None-Match': `"${HASH}"` } });
    const response = await handleTableFile(request, bucket, cache.serving);
    expect(response.status).toBe(method === 'GET' || method === 'HEAD' ? 404 : 405);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  }
  await cache.settle();
  expect(cache.stored.size).toBe(0);
  expect(bucket.puts).toBe(0);
});

test.each([
  '/published/files',
  `/published/files/${HASH.slice(1)}.jpg`,
  `/published/files/${HASH.toUpperCase()}.jpg`,
  `/published/files/${HASH}.html`,
  `/published/files/${HASH}%2Ejpg`,
  `/published/files/other/${HASH}.jpg`,
  `/published/other/${HASH}.jpg`,
  `${PATH}/extra`,
])('a malformed path cannot select an R2 key for %s', async (path) => {
  const bucket = memoryR2Bucket();
  const get = vi.spyOn(bucket, 'get');
  expect((await handleTableFile(new Request(ORIGIN + path), bucket)).status).toBe(404);
  expect(get).not.toHaveBeenCalled();
});
