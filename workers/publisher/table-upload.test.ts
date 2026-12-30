import { createHash } from 'node:crypto';

import { expect, test, vi } from 'vite-plus/test';

import { mediaVariantKey } from './media';
import { handleTableFile } from './table-files';
import { handleTableUpload, readBundledTableFile } from './table-upload';
import { memoryR2Bucket, requestUrl } from './test-helpers';

const origin = 'https://dune.zone';
const endpoint = origin + '/__media/table-files';
const token = 'table-publish-token';
const mesh = '/obj/table/4.obj';
const variant = `/m/${'a'.repeat(20)}.${'b'.repeat(10)}.png`;

function file(bytes: string, extension = 'obj') {
  return `/published/files/${createHash('sha256').update(bytes).digest('hex')}.${extension}`;
}

function release(files: Record<string, string>, assets: Record<string, string>) {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(requestUrl(input));
    if (url.pathname === '/obj/table-files.json') {
      return Response.json(files);
    }
    const body = assets[url.pathname];
    return body === undefined ? new Response(null, { status: 404 }) : new Response(body);
  });
  return {
    ASSETS: { fetch },
    ASSET_BUCKET: memoryR2Bucket(),
    MEDIA_BUCKET: memoryR2Bucket(),
    MEDIA_PUBLISH_TOKEN: token,
  };
}

function put(paths: unknown, bearer = token) {
  return new Request(endpoint, {
    method: 'PUT',
    body: JSON.stringify(paths),
    headers: { Authorization: `Bearer ${bearer}` },
  });
}

test('the first release serves the model before publishing it, then keeps it through a later redesign', async () => {
  const old = file('v 0 0 0');
  const current = file('v 1 1 1');
  const first = release({ [old]: mesh }, { [mesh]: 'v 0 0 0' });
  const read = (path: string, method: string, env: typeof first) => {
    const request = new Request(origin + path, { method });
    return handleTableFile(request, first.ASSET_BUCKET, { fallback: () => readBundledTableFile(request, env) });
  };
  const head = await read(old, 'HEAD', first);
  expect(head.status).toBe(200);
  expect(head.headers.get('Content-Length')).toBe('7');
  expect(head.body).toBeNull();
  expect(await (await read(old, 'GET', first)).text()).toBe('v 0 0 0');
  expect(first.ASSET_BUCKET.puts).toBe(0);
  expect((await read(current, 'GET', first)).status).toBe(404);

  for (let i = 0; i < 2; i++) {
    const response = await handleTableUpload(put([old]), first);
    expect(response?.status).toBe(200);
    expect(await response?.json()).toEqual([old]);
  }
  expect(first.ASSET_BUCKET.puts).toBe(1);

  const next = { ...release({ [current]: mesh }, { [mesh]: 'v 1 1 1' }), ASSET_BUCKET: first.ASSET_BUCKET };
  expect(await (await read(old, 'GET', next)).text()).toBe('v 0 0 0');
  expect(next.ASSETS.fetch).not.toHaveBeenCalled();
  expect((await handleTableUpload(put([current]), next))?.status).toBe(200);
  expect(await (await read(current, 'GET', next)).text()).toBe('v 1 1 1');
  expect(await (await read(old, 'GET', next)).text()).toBe('v 0 0 0');
  expect(first.ASSET_BUCKET.puts).toBe(2);
});

test('one deploy batch can mix bundled meshes and omitted rasters from the media bucket', async () => {
  const paths = [file('mesh'), file('image', 'png')];
  const target = release({ [paths[0]]: mesh, [paths[1]]: variant }, { [mesh]: 'mesh' });
  const hash = createHash('sha256').update('image').digest('hex');
  await target.MEDIA_BUCKET.put(mediaVariantKey(variant.slice(3)), new TextEncoder().encode('image'), {
    customMetadata: { sha256: hash, bytes: '5' },
  });
  const response = await handleTableUpload(put(paths), target);
  expect(await response?.json()).toEqual(paths);
  expect(target.ASSET_BUCKET.puts).toBe(2);
  expect(target.ASSETS.fetch).toHaveBeenCalledTimes(2);
  for (const [input] of target.ASSETS.fetch.mock.calls) {
    expect(new Request(input).headers.has('Authorization')).toBe(false);
  }
});

test('a later group reports the missing path and a retry skips earlier writes', async () => {
  const meshes = Array.from({ length: 9 }, (_, i) => ({ source: `/obj/table/${i}.obj`, bytes: `v ${i} 0 0` }));
  const paths = meshes.map(({ bytes }) => file(bytes));
  const manifest = Object.fromEntries(meshes.map(({ source }, i) => [paths[i], source]));
  const assets = Object.fromEntries(meshes.map(({ source, bytes }) => [source, bytes]));
  const env = release(manifest, assets);
  const missing = meshes[5];
  delete assets[missing.source];
  const failed = await handleTableUpload(put(paths), env);
  expect(failed?.status).toBe(409);
  expect(await failed?.json()).toEqual({ error: `This release cannot supply ${paths[5]}` });
  expect(env.ASSET_BUCKET.puts).toBe(7);
  assets[missing.source] = missing.bytes;
  const retry = await handleTableUpload(put(paths), env);
  expect(await retry?.json()).toEqual(paths);
  expect(env.ASSET_BUCKET.puts).toBe(paths.length);
});

test('the deploy cannot choose a source or send file bytes and a missing token disables publishing', async () => {
  const path = file('mesh');
  const env = release({ [path]: mesh }, { [mesh]: 'mesh' });
  expect(await handleTableUpload(new Request(origin + '/__media/other'), env)).toBeNull();
  expect((await handleTableUpload(new Request(endpoint), env))?.status).toBe(405);
  expect((await handleTableUpload(put([path], 'invalid'), env))?.status).toBe(401);
  expect((await handleTableUpload(put([path]), { ...env, MEDIA_PUBLISH_TOKEN: undefined }))?.status).toBe(503);
  for (const payload of [
    [],
    [mesh],
    [path, null],
    [[path]],
    { [path]: mesh },
    [path + '?x'],
    Array(65).fill(path),
    'a'.repeat(9000),
  ]) {
    expect((await handleTableUpload(put(payload), env))?.status).toBe(400);
  }
  expect(env.ASSETS.fetch).not.toHaveBeenCalled();
  expect(env.ASSET_BUCKET.puts).toBe(0);
});

test('missing files and incorrectly named bytes never become immutable downloads', async () => {
  const path = file('expected');
  for (const env of [
    release({}, {}),
    release({ [path]: mesh }, {}),
    release({ [path]: mesh }, { [mesh]: 'wrong' }),
    release({ [path]: '/obj/../secret.obj' }, { '/secret.obj': 'expected' }),
    release({ [path]: '/obj/table/4.png' }, { '/obj/table/4.png': 'expected' }),
  ]) {
    expect(await readBundledTableFile(new Request(origin + path), env)).toBeNull();
    expect((await handleTableUpload(put([path]), env))?.status).toBe(409);
    expect(env.ASSET_BUCKET.puts).toBe(0);
  }
});
