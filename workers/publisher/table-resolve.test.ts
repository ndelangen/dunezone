import { expect, test, vi } from 'vite-plus/test';

import { TABLE_FILE_BATCH_SIZE, TABLE_FILE_RESOLVE_PATH } from '../../src/shared/tableFiles';
import { handleTableResolve } from './table-resolve';
import { memoryR2Bucket } from './test-helpers';
import { withTtsFiles } from './tts-files';

const endpoint = 'https://dune.zone' + TABLE_FILE_RESOLVE_PATH;
const id = 'd'.repeat(32);
const face = '/published/cards/' + id + '/card.jpg';
const file = '/published/files/' + 'a'.repeat(64) + '.jpg';
const sheet = '/published/factions/' + id + '/sheet.pdf';
const token = '/published/faction-tokens/' + id + '/token.jpg?v=1';
const first = () => ({ page: 1, deadline: Date.now() + 15_000, snapshot: 'c'.repeat(64) });
const post = (paths: string[]) =>
  new Request(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ paths }),
  });

test('only the requested faces enter a Play batch and a TTS sheet opens separately', async () => {
  const resolve = vi.fn(async (paths: readonly string[]) => Object.fromEntries(paths.map((path) => [path, file])));
  const response = await handleTableResolve(post([face, face]), resolve);
  expect(await response.json()).toEqual({ files: { [face]: file } });
  expect(resolve).toHaveBeenCalledWith([face]);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  expect((await handleTableResolve(new Request(endpoint + '?path=' + sheet), resolve)).status).toBe(200);
  expect(resolve).toHaveBeenCalledWith([sheet]);
});

test('malformed batches and unrelated reads never invoke the resolver', async () => {
  const resolve = vi.fn();
  for (const request of [
    post([]),
    post(['https://elsewhere.test/img.jpg']),
    post([face.repeat(450)]),
    post(Array<string>(TABLE_FILE_BATCH_SIZE + 1).fill(face)),
    new Request(endpoint + '?path=' + face),
    new Request(endpoint, { method: 'POST', body: '{}' }),
    new Request(endpoint, { method: 'PUT' }),
  ]) {
    expect((await handleTableResolve(request, resolve)).status).toBeGreaterThanOrEqual(400);
  }
  expect(resolve).not.toHaveBeenCalled();
});

test('the draft lists public crests and shading only. Seated kits also get transparent previews and shields', async () => {
  const resolve = vi.fn(async (_paths: readonly string[]) => ({ [token]: file }));
  const shield = vi.fn(async (path: string) => new Response(path));
  const store = memoryR2Bucket();
  const draft = { factions: [{ token, sheet }], board: { skins: [{ shading: 'skins/skin.png' }] } };
  const draftPage = await withTtsFiles(draft, store, { resolve, shield }, first());
  expect(await draftPage.json()).toEqual({ ...draft, files: { [token]: file } });
  expect(draftPage.headers.get('Cache-Control')).toBe('no-store');
  expect(resolve.mock.calls[0]![0]).toEqual([token, '/api/tts/v1/skins/skin.png']);
  expect(shield).not.toHaveBeenCalled();
  const tokenBack = token.replace('/token.jpg', '.back/token.jpg');
  const kit = { faction: { id }, token, tokenBack, prediction: face, shieldRevision: 'b'.repeat(64) };
  const printed = await withTtsFiles(kit, store, { resolve, shield }, first());
  expect(resolve.mock.calls[1]![0]).toEqual([
    token,
    '/api/tts/v1/images/faction-tokens/' + id + '/token.png?v=1&shape=plan',
    tokenBack,
    face,
    '/api/tts/v1/images/cards/' + id + '/card.png?shape=plan',
  ]);
  expect(await printed.json()).toMatchObject({
    ...kit,
    files: {
      [token]: file,
      '/api/tts/v1/shield.obj': expect.stringMatching(/\.obj$/),
      ['/api/tts/v1/shields/' + id + '.png?v=' + kit.shieldRevision]: expect.stringMatching(/\.png$/),
    },
  });
  expect(store.puts).toBe(3);
});

test('a missing shield leaves the kit available and its file page uncached', async () => {
  const resolve = async (paths: readonly string[]) => Object.fromEntries(paths.map((path) => [path, file]));
  const shield = async (path: string) =>
    path.endsWith('.obj') ? new Response(path) : new Response(null, { status: 503 });
  const kit = { faction: { id }, token, shieldRevision: 'b'.repeat(64) };
  const result = await withTtsFiles(kit, memoryR2Bucket(), { resolve, shield }, first());
  expect(result.headers.get('Cache-Control')).toBe('no-store');
  expect(await result.json()).toMatchObject({ ...kit, files: { [token]: file } });
});

test('large drafts keep every crest across bounded file lookups and only send the catalogue once', async () => {
  const factions = Array.from({ length: 500 }, (_, index) => ({
    token: '/published/faction-tokens/' + String(index).padStart(32, '0') + '/token.jpg',
  }));
  const resolve = vi.fn(async (paths: readonly string[]) => Object.fromEntries(paths.map((path) => [path, file])));
  const store = memoryR2Bucket();
  let page: number | undefined = 1;
  const all: Record<string, string> = {};
  while (page) {
    const response = await withTtsFiles({ factions }, store, { resolve, shield: vi.fn() }, { ...first(), page });
    const data = (await response.json()) as {
      files: Record<string, string>;
      nextFilePage?: number;
      factions?: unknown;
    };
    expect(data.factions).toEqual(page === 1 ? factions : undefined);
    expect(Object.keys(data.files).length).toBeLessThanOrEqual(128);
    Object.assign(all, data.files);
    page = data.nextFilePage;
  }
  expect(Object.keys(all)).toEqual(factions.map((row) => row.token));
});
