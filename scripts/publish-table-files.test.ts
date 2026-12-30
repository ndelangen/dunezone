import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { afterEach, expect, test, vi } from 'vite-plus/test';

import { PLANET } from '../src/shared/assetIds';
import { resolveAsset } from '../src/shared/media/resolveAsset';
import { liveTableFiles, publishTableFiles } from './publish-table-files';
import { fallbackCoverPaths, tableFileManifest, tableFileSources } from './tts/table-file-manifest';

const origin = 'https://dune.zone';
const roots: string[] = [];

function directory() {
  const root = mkdtempSync(path.join(tmpdir(), 'table-files-'));
  roots.push(root);
  return root;
}

function file(bytes: string, extension = 'obj') {
  return `/published/files/${createHash('sha256').update(bytes).digest('hex')}.${extension}`;
}

afterEach(() => {
  vi.unstubAllGlobals();
  for (const root of roots.splice(0)) {
    rmSync(root, { force: true, recursive: true });
  }
});

test('the starter and the Worker use the same hashes for generated models, textures, covers and the guide', () => {
  const root = directory();
  const write = (source: string, content: string) => {
    const target = path.join(root, source);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  };
  const planets = PLANET.options.map((key) => resolveAsset(key, 'large'));
  for (const media of [...planets, ...fallbackCoverPaths]) {
    write(media, media);
  }
  write('/obj/emblem/choam.obj', '');
  write('/obj/books/guide.pdf', 'guide');
  write('/obj/crest/body.obj', 'mesh');
  write('/obj/crest/copy.obj', 'mesh');
  write('/obj/crest/body.png', 'texture');
  const manifest = tableFileManifest(root);
  expect(Object.keys(manifest)).toEqual(Object.keys(manifest).sort());
  expect(manifest['/obj/emblem/choam.obj']).toBeUndefined();
  expect(manifest).toMatchObject({
    '/obj/books/guide.pdf': file('guide', 'pdf'),
    '/obj/crest/body.obj': file('mesh'),
    '/obj/crest/copy.obj': file('mesh'),
    '/obj/crest/body.png': file('texture', 'png'),
    [fallbackCoverPaths[0]]: file(fallbackCoverPaths[0], 'jpg'),
    [planets[0]]: file(planets[0], 'png'),
  });
  const sources = tableFileSources(manifest);
  expect(Object.keys(sources)).toHaveLength(Object.keys(manifest).length - 1);
  expect(manifest[sources[file('mesh')]]).toBe(file('mesh'));
  write('/obj/crest/body.obj', 'new mesh');
  expect(tableFileManifest(root)['/obj/crest/body.obj']).toBe(file('new mesh'));
  write('/obj/crest/body.obj', '');
  expect(() => tableFileManifest(root)).toThrow('empty');
  write('/obj/crest/body.obj', 'mesh');
  write('/obj/crest/nested/pin.obj', 'mesh');
  expect(() => tableFileManifest(root)).toThrow('cannot archive the table file /obj/crest/nested/pin.obj');
});

test('deployment batches new hashes, then skips unchanged uploads and checks one public download per type', async () => {
  const cache = path.join(directory(), 'cache.json');
  const sources = new Map(Array.from({ length: 130 }, (_, i) => [file(String(i)), String(i)] as const));
  sources.set(file('new', 'png'), 'new');
  const batches: string[][] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (init.method === 'PUT') {
      expect(url).toBe(origin + '/__media/table-files');
      expect(new Headers(init.headers).get('Authorization')).toBe('Bearer token');
      const batch = JSON.parse(init.body as string);
      batches.push(batch);
      return Response.json(batch);
    }
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
    return new Response(sources.get(new URL(url).pathname));
  });
  const publish = () => publishTableFiles([...sources.keys()], origin, 'token', cache);
  expect(await publish()).toEqual({ files: 131, published: 131, sampled: 2 });
  expect(batches.map((batch) => batch.length)).toEqual([64, 64, 3]);
  expect(batches.flat()).toEqual([...sources.keys()]);
  expect(await publish()).toEqual({ files: 131, published: 0, sampled: 2 });
  sources.set(file('changed'), 'changed');
  expect(await publish()).toEqual({ files: 132, published: 1, sampled: 2 });
  expect(batches.slice(3)).toEqual([[file('changed')]]);
});

test('a wrong receipt or a corrupt public download leaves the deploy cache untouched', async () => {
  const cache = path.join(directory(), 'cache.json');
  const files = [file('new')];
  const publish = () => publishTableFiles(files, origin, 'token', cache);
  vi.stubGlobal('fetch', async () => Response.json([file('wrong')]));
  await expect(publish()).rejects.toThrow('did not confirm');
  expect(existsSync(cache)).toBe(false);
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) =>
    init.method === 'PUT' ? Response.json(files) : new Response('wrong')
  );
  await expect(publish()).rejects.toThrow('SHA-256');
  expect(existsSync(cache)).toBe(false);
});

test('only the original starter can lack an index before a Worker replacement', async () => {
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetcher);
  for (const script of ['local mediaVersion = "?v=1"', 'local root = "/published/files/"']) {
    fetcher
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json({ LuaScript: script }));
  }
  expect(await liveTableFiles(origin)).toBeNull();
  await expect(liveTableFiles(origin)).rejects.toThrow('index is unavailable');
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    origin + '/obj/table-files.json',
    origin + '/downloads/dune-zone.json',
    origin + '/obj/table-files.json',
    origin + '/downloads/dune-zone.json',
  ]);
});

test('a later deploy finishes an interrupted release before switching to the new files', async () => {
  const cache = path.join(directory(), 'cache.json');
  const old = file('old');
  const next = file('next');
  const batches: string[][] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (url === origin + '/obj/table-files.json') {
      return Response.json({ [old]: '/obj/retired/item.obj' });
    }
    if (init.method === 'PUT') {
      batches.push(JSON.parse(init.body as string));
      return new Response(init.body);
    }
    return new Response(url === origin + old ? 'old' : 'next');
  });
  const live = await liveTableFiles(origin);
  await publishTableFiles(live!, origin, 'token', cache);
  await publishTableFiles([next], origin, 'token', cache);
  expect((await publishTableFiles([old], origin, 'token', cache)).published).toBe(0);
  expect(batches).toEqual([[old], [next]]);
});
