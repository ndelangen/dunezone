import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';

import { expect, test, vi } from 'vite-plus/test';

import { handleTableFile, storeTableFile } from './table-files';
import { memoryCache, memoryR2Bucket } from './test-helpers';

const ORIGIN = 'https://dune.zone';
const BYTES = new Uint8Array([0, 1, 2, 255, 0]).subarray(1, 4);
const HASH = createHash('sha256').update(BYTES).digest('hex');
const PATH = `/published/files/${HASH}.jpg`;
const KEY = `table-files/${HASH}.jpg`;
const IMMUTABLE = 'public, max-age=31536000, immutable';
const MODEL = new TextEncoder().encode('v 0 0 1\nv 0 1 0\nv 1 0 0\nf 1 2 3\n'.repeat(100));
const MODEL_HASH = createHash('sha256').update(MODEL).digest('hex');
const MODEL_URL = ORIGIN + '/published/files/' + MODEL_HASH + '.obj';
const GZIP_TAG = `W/"${MODEL_HASH}-gzip"`;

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
  const headers = { 'If-None-Match': '"old"', 'Accept-Encoding': extension === 'obj' ? 'identity' : 'gzip' };
  const response = await handleTableFile(new Request(url, { headers }), bucket);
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

test.each([
  ['gzip, deflate, br', 'gzip'],
  ['GZip ; q=0.500, identity;q=0.400', 'gzip'],
  ['gzip;q=0.3', null],
  ['br, *;q=0.6', 'gzip'],
  ['*;q=0, gzip', 'gzip'],
  ['gzip;q=0', null],
  ['gzip;q=0.000, *', null],
  ['gzip;q=0.3, identity;q=0.9', null],
  ['br, deflate', null],
  ['gzip;q=invalid', null],
  ['gzip;q=1.001', null],
  ['', null],
] as const)(
  'models respect the original client encoding %j after Cloudflare rewrites the header',
  async (original, encoding) => {
    const bucket = memoryR2Bucket();
    await storeTableFile(bucket, MODEL, 'obj');
    const request = new Request(MODEL_URL, { headers: { 'Accept-Encoding': encoding ? 'identity' : 'br, gzip' } });
    Object.defineProperty(request, 'cf', { value: { clientAcceptEncoding: original } });
    const response = await handleTableFile(request, bucket);
    expect(response.status).toBe(200);
    expect(response.headers.get('Vary')).toBe('Accept-Encoding');
    expect(response.headers.get('Content-Encoding')).toBe(encoding);
    const bytes = new Uint8Array(await response.arrayBuffer());
    expect(encoding ? new Uint8Array(gunzipSync(bytes)) : bytes).toEqual(MODEL);
  }
);

async function checkModelHeaders(read: (method: string, tag?: string) => Promise<Response>, gzip: boolean) {
  const tag = gzip ? GZIP_TAG : `"${MODEL_HASH}"`;
  const head = await read('HEAD');
  expect(head.status).toBe(200);
  expect(head.body).toBeNull();
  expect(head.headers.get('Content-Length')).toBe(gzip ? null : String(MODEL.length));
  expect(head.headers.get('Content-Type')).toBe('model/obj');
  expect(head.headers.get('Content-Encoding')).toBe(gzip ? 'gzip' : null);
  expect(head.headers.get('ETag')).toBe(tag);
  for (const method of ['GET', 'HEAD']) {
    const valid = await read(method, `"old", ${tag}`);
    expect(valid.status).toBe(304);
    expect(valid.body).toBeNull();
    expect(valid.headers.get('ETag')).toBe(tag);
    expect(valid.headers.get('Vary')).toBe('Accept-Encoding');
  }
  return head;
}

test('models keep gzip and identity separate on cold and cached GET, HEAD and conditional requests', async () => {
  const bucket = memoryR2Bucket();
  const cache = memoryCache();
  await storeTableFile(bucket, MODEL, 'obj');
  const get = vi.spyOn(bucket, 'get');
  async function checkModel(location: 'bucket' | 'edge', gzip: boolean) {
    const read = (method: string, tag?: string) =>
      handleTableFile(
        new Request(`${MODEL_URL}?test=${location}`, {
          method,
          headers: { 'Accept-Encoding': gzip ? 'gzip' : 'identity', ...(tag && { 'If-None-Match': tag }) },
        }),
        bucket,
        cache.serving
      );
    const head = await checkModelHeaders(read, gzip);
    expect(get).not.toHaveBeenCalled();
    const response = await read('GET', gzip ? `"${MODEL_HASH}"` : GZIP_TAG);
    expect(response.status).toBe(200);
    expect(Object.fromEntries(response.headers)).toEqual(Object.fromEntries(head.headers));
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (gzip) {
      expect(bytes.length).toBeLessThan(MODEL.length);
    }
    expect(gzip ? new Uint8Array(gunzipSync(bytes)) : bytes).toEqual(MODEL);
    expect(get).toHaveBeenCalledTimes(location === 'bucket' ? 1 : 0);
    get.mockClear();
    await cache.settle();
  }
  await checkModel('bucket', true);
  await checkModel('bucket', false);
  expect(cache.stored.size).toBe(2);
  bucket.objects.clear();
  await checkModel('edge', true);
  await checkModel('edge', false);
  expect(cache.stored.size).toBe(2);
});

test('gzip checks the original bundle hash before serving a model or validating a saved copy', async () => {
  const bucket = memoryR2Bucket();
  const read = (fallback?: () => Promise<Uint8Array>, tag?: string) =>
    handleTableFile(
      new Request(MODEL_URL, {
        headers: { 'Accept-Encoding': 'gzip', ...(tag && { 'If-None-Match': tag }) },
      }),
      bucket,
      { fallback }
    );
  expect((await read(undefined, GZIP_TAG)).status).toBe(404);
  const wrong = await read(async () => MODEL.slice(1), '*');
  expect(wrong.status).toBe(503);
  expect(wrong.headers.has('Content-Encoding')).toBe(false);
  const response = await read(async () => MODEL);
  expect(new Uint8Array(gunzipSync(await response.arrayBuffer()))).toEqual(MODEL);
});

test.each(['gzip;q=0, identity;q=0', 'br, *;q=0'])(
  'a client that refuses both model encodings with %s receives an uncached 406',
  async (accept) => {
    const bucket = memoryR2Bucket();
    await storeTableFile(bucket, MODEL, 'obj');
    const request = new Request(MODEL_URL, { headers: { 'Accept-Encoding': accept } });
    const response = await handleTableFile(request, bucket);
    expect(response.status).toBe(406);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Vary')).toBe('Accept-Encoding');
  }
);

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
