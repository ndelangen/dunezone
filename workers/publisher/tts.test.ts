import { expect, test, vi } from 'vite-plus/test';

import { arrakisBoardCapture } from '../../src/shared/boards/arrakisPreset';
import { arrakisBoard, blankBoard } from '../../src/shared/boards/geometry';
import { customSkinImageId, customSkinLookHash } from '../../src/shared/boards/skins/customSkin';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { boardTerritories } from '../../src/shared/boards/territories';
import { expandPath, mapBoardPaths } from '../../src/shared/play/ttsBoardPaths';
import type { BoardPaths } from '../../src/shared/play/ttsBoardPaths';
import { sha256Hex } from './media-upload';
import { handleTableFile } from './table-files';
import type { ResolveTableArt } from './table-resolve';
import { memoryCache, memoryR2Bucket, requestUrl } from './test-helpers';
import { handleTtsRequest } from './tts';

const env: Pick<Env, 'CONVEX_CLOUD_BASE_URL'> = {
  CONVEX_CLOUD_BASE_URL: 'https://exuberant-finch-263.eu-west-1.convex.cloud',
};
const base = 'https://dune.zone/api/tts/v1/';
const catalogue = 'catalogue.json';
const asset = 'assets/deck/test.json';
const entry = { id: 'a'.repeat(32), name: 'Test deck', slug: 'test', type: 'deck' };

function setup(bucket = memoryR2Bucket()) {
  const storage = { ...memoryCache(), delete: vi.fn() };
  const fetcher = vi.fn<typeof fetch>(async (_url, init) => {
    const { path } = JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as { path: string };
    const value = {
      'rulesets:playCatalogue': { entries: [{ ...entry, ready: true }], pageCount: 1 },
      'assets:listByTypes': [],
      'playCatalogue:assetSupply': {
        asset: entry,
        front: null,
        back: null,
        backMode: null,
        members: [],
        membersTruncated: false,
      },
    }[path];
    return Response.json({ status: 'success', value });
  });
  const sources = {
    resolve: vi.fn<ResolveTableArt>(async () => ({})),
    renderCustomSkin: vi.fn(async () => new Uint8Array([9, 6, 8])),
    shield: vi.fn(),
  };
  const read = (path: string, method = 'GET', release = 'current') =>
    handleTtsRequest(
      new Request(base + path, { method, headers: { Cookie: 'private', Authorization: 'Bearer private' } }),
      { ...env, ASSET_BUCKET: bucket },
      { storage, release },
      fetcher,
      sources
    );
  return { read, fetcher, storage, bucket, sources };
}

test('the first host populates the edge for other tables without sending credentials to Convex', async () => {
  const { read, storage, fetcher } = setup();
  const first = await read(catalogue, 'HEAD');
  expect(first.headers.get('X-Public-Cache')).toBe('miss');
  expect(await first.text()).toBe('');
  expect(fetcher).toHaveBeenCalledTimes(1);
  for (const [url, init] of fetcher.mock.calls) {
    expect(requestUrl(url)).toBe(env.CONVEX_CLOUD_BASE_URL + '/api/query');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
  }
  const hit = await read(catalogue + '?new-table');
  expect(hit.headers.get('X-Public-Cache')).toBe('hit');
  expect(hit.headers.get('Cache-Control')).toBe('no-store');
  expect(await hit.json()).toMatchObject({ rulesets: [{ name: 'Test deck', ready: true }], phases: expect.any(Array) });
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((await read(asset)).status).toBe(200);
  expect((await read(asset, 'HEAD')).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect([...storage.stored.values()].map(({ headers }) => headers.get('Cache-Control'))).toEqual([
    'public, max-age=900',
    'public, max-age=3600',
  ]);
  expect((await read(asset, 'GET', 'next')).headers.get('X-Public-Cache')).toBe('miss');
});

test('a new release rechecks readiness and never caches an older catalogue without a verdict', async () => {
  const { read, storage, fetcher } = setup();
  const previous = await read(catalogue);
  expect(await previous.json()).toMatchObject({ rulesets: [{ ready: true }] });
  const next = () => read(catalogue, 'GET', 'next');
  for (const body of [
    { status: 'error' },
    { status: 'success', value: { entries: [entry], pageCount: 1 } },
    { status: 'success', value: { entries: [{ ...entry, ready: 'false' }], pageCount: 1 } },
  ]) {
    fetcher.mockResolvedValueOnce(Response.json(body));
    const unavailable = await next();
    expect(unavailable.status).toBe(503);
    expect(unavailable.headers.get('Cache-Control')).toBe('no-store');
    expect(storage.stored.size).toBe(1);
  }
  fetcher.mockResolvedValueOnce(
    Response.json({ status: 'success', value: { entries: [{ ...entry, ready: false }], pageCount: 1 } })
  );
  const refreshed = await next();
  expect(refreshed.headers.get('X-Public-Cache')).toBe('miss');
  expect(await refreshed.json()).toMatchObject({ rulesets: [{ ready: false }] });
  expect((await next()).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(5);
});

test('rulebooks load separately and share the setup cache lifetime', async () => {
  const { read, fetcher, storage } = setup();
  const path = 'rulebooks/gf9-2-0.json';
  const book = { id: 'b'.repeat(32), name: 'Core', slug: 'core', edition: 2 };
  fetcher.mockResolvedValueOnce(
    Response.json({
      status: 'success',
      value: [
        {
          _id: book.id,
          name: book.name,
          slug: book.slug,
          current_edition_number: 2,
          pdf: { status: 'ready', href: `/published/rulebooks/${book.id}/editions/2/rulebook.pdf` },
        },
      ],
    })
  );
  const first = await read(path + '?edition=1');
  expect(first.headers.get('X-Public-Cache')).toBe('miss');
  expect(await first.json()).toStrictEqual({ books: [book] });
  const head = await read(path, 'HEAD');
  expect(head.body).toBeNull();
  expect(head.headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(1);
  const init = fetcher.mock.calls[0]![1]!;
  expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
  expect(JSON.parse(typeof init.body === 'string' ? init.body : '{}')).toEqual({
    path: 'rulebooks:listByRulesetSlug',
    args: { ruleset_slug: 'gf9-2-0' },
    format: 'json',
  });
  expect([...storage.stored.values()][0]!.headers.get('Cache-Control')).toBe('public, max-age=900');

  fetcher.mockResolvedValueOnce(Response.json({ status: 'success', value: [] }));
  const homebrew = 'rulebooks/' + 'a'.repeat(192) + '.json';
  expect(await (await read(homebrew)).json()).toEqual({ books: [] });
  expect((await read(homebrew)).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('only canonical ruleset slugs can request rulebook lists', async () => {
  const { read, fetcher, storage } = setup();
  for (const slug of ['', 'A', '-a', 'a-', 'a--b', 'a_b', 'a%2Fb', 'a/b']) {
    expect((await read(`rulebooks/${slug}.json`)).status).toBe(404);
  }
  expect((await read('rulebooks/test.json', 'POST')).status).toBe(405);
  expect(fetcher).not.toHaveBeenCalled();
  fetcher.mockResolvedValueOnce(Response.json({ status: 'success', value: null }));
  expect((await read('rulebooks/test.json')).status).toBe(503);
  expect(storage.stored.size).toBe(0);
});

test('missing records and failed reads never enter the cache', async () => {
  const { read, storage, fetcher } = setup();
  for (const [body, status] of [
    [{ status: 'success', value: null }, 404],
    [{ status: 'success', value: {} }, 503],
    [{ status: 'error', errorMessage: 'private' }, 503],
  ] as const) {
    fetcher.mockResolvedValueOnce(Response.json(body));
    if (status === 404) {
      fetcher.mockResolvedValueOnce(Response.json(body));
    }
    const reply = await read(asset);
    expect(reply.status).toBe(status);
    expect(reply.headers.get('Cache-Control')).toBe('no-store');
    expect(await reply.text()).toBe('');
  }
  expect(storage.stored.size).toBe(0);
  expect((await read(asset)).status).toBe(200);
});

test('only named reads reach Convex', async () => {
  const { read, fetcher } = setup();
  for (const path of ['assets/user/profile.json', 'assets/deck/a%2Fb.json', 'factions/fake.json', 'query']) {
    expect((await read(path)).status).toBe(404);
  }
  expect((await read(asset, 'POST')).status).toBe(405);
  expect(fetcher).not.toHaveBeenCalled();
});

function boardPage(slug: string, revision: number, board = arrakisBoard()) {
  const id = 'a'.repeat(32);
  return Response.json({
    status: 'success',
    value: {
      asset: { id, slug, name: 'Test', type: 'board', data: { board } },
      ownerId: 'owner',
      assetPublishing: {
        status: 'current',
        captureStatus: null,
        publicationHref: `/published/boards/${id}/board.jpg?v=${revision}`,
        lastPublishedAt: revision,
      },
    },
  });
}

const skinRoute = 'custom-skins/arrakis/deep-desert.json';
const storedTexture = {
  url: `https://dune.zone/user-images/${'b'.repeat(64)}.jpg`,
  source_url: 'https://example.org/private-source.png',
  width: 512,
  height: 512,
};
const textures = { sand: storedTexture, rock: storedTexture, stronghold: storedTexture };
const look = { name: 'Deep Desert', textures };
const custom = { type: 'skin', id: 'b'.repeat(32), slug: 'deep-desert', name: look.name, data: look };
const outline = skinOutline(arrakisBoard());
const fingerprint = skinFingerprint(outline);
const pair = customSkinImageId(fingerprint, customSkinLookHash(textures));
const logical = `/api/tts/v1/images/custom-board-skins/${pair}/skin.png`;
const skin = { id: custom.id, name: look.name, front: `/published/custom-board-skins/${pair}/skin.jpg` };

function skinPage(overrides = {}) {
  return Response.json({ status: 'success', value: { asset: { ...custom, ...overrides }, ownerId: 'owner' } });
}

test('a pasted skin link uses the published image for this board and keeps the response public', async () => {
  const { read, fetcher, sources } = setup();
  fetcher.mockResolvedValueOnce(boardPage('arrakis', 1)).mockResolvedValueOnce(skinPage());
  const files = { [logical]: '/published/files/' + 'a'.repeat(64) + '.png' };
  sources.resolve.mockResolvedValueOnce(files);
  const response = await read(skinRoute + '?files=1');
  expect(response.status).toBe(200);
  expect(await response.json()).toStrictEqual({ skinFingerprint: fingerprint, skin, files });
  expect(
    fetcher.mock.calls.map(([, request]) => JSON.parse(typeof request?.body === 'string' ? request.body : '{}'))
  ).toEqual([
    { path: 'assets:page', args: { type: 'board', slug: 'arrakis' }, format: 'json' },
    { path: 'assets:page', args: { type: 'skin', slug: 'deep-desert' }, format: 'json' },
  ]);
  expect(sources.resolve).toHaveBeenCalledExactlyOnceWith([logical], expect.any(AbortSignal));
  expect(sources.renderCustomSkin).not.toHaveBeenCalled();
  const head = await read(skinRoute, 'HEAD');
  expect(head.body).toBeNull();
  expect(head.headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('an unlinked skin paints the requested board once and serves the exported bytes by content hash', async () => {
  const { read, fetcher, sources, bucket } = setup();
  fetcher.mockResolvedValueOnce(boardPage('arrakis', 1)).mockResolvedValueOnce(skinPage());
  const bytes = new Uint8Array([1, 3, 5, 7]);
  sources.renderCustomSkin.mockResolvedValueOnce(bytes);
  const file = '/published/files/' + (await sha256Hex(bytes)) + '.png';
  const response = await read(skinRoute);
  expect(response.status).toBe(200);
  expect(await response.json()).toStrictEqual({ skinFingerprint: fingerprint, skin, files: { [logical]: file } });
  expect(sources.renderCustomSkin).toHaveBeenCalledExactlyOnceWith(outline, textures, expect.any(AbortSignal));
  expect((await read(skinRoute + '?files=1')).headers.get('X-Public-Cache')).toBe('hit');
  expect(sources.renderCustomSkin).toHaveBeenCalledTimes(1);
  expect(bucket.puts).toBe(1);
  const image = await handleTableFile(new Request('https://dune.zone' + file), bucket);
  expect(await image.bytes()).toEqual(bytes);
});

test('a skin lookup rejects unsupported paths and methods before reading the catalogue', async () => {
  const { read, fetcher } = setup();
  for (const slug of ['', 'A', '-a', 'a-', 'a--b', 'a_b', 'a%2Fb', 'a/b', 'a'.repeat(161)]) {
    expect((await read(`custom-skins/arrakis/${slug}.json`)).status).toBe(404);
  }
  expect((await read('custom-skins/arrakis%2Fother/dusk.json')).status).toBe(404);
  expect((await read(skinRoute, 'POST')).status).toBe(405);
  expect(fetcher).not.toHaveBeenCalled();
});

test('missing or malformed skin data never starts a render or poisons a later retry', async () => {
  const { read, fetcher, sources, storage } = setup();
  const missing = () => Response.json({ status: 'success', value: null });
  for (const [board, asset, status] of [
    [missing(), skinPage(), 404],
    [boardPage('arrakis', 1), missing(), 404],
    [boardPage('arrakis', 1), skinPage({ slug: 'different' }), 503],
    [boardPage('arrakis', 1), skinPage({ type: 'board' }), 503],
    [boardPage('arrakis', 1), skinPage({ data: { ...look, textures: {} } }), 503],
    [
      boardPage('arrakis', 1),
      skinPage({
        data: { ...look, textures: { ...textures, rock: { ...storedTexture, url: 'https://dune.zone/other' } } },
      }),
      503,
    ],
  ] as const) {
    fetcher.mockResolvedValueOnce(board).mockResolvedValueOnce(asset);
    expect((await read(skinRoute)).status).toBe(status);
  }
  expect(sources.resolve).not.toHaveBeenCalled();
  expect(sources.renderCustomSkin).not.toHaveBeenCalled();
  sources.renderCustomSkin.mockRejectedValueOnce(new Error('unavailable'));
  fetcher.mockResolvedValueOnce(boardPage('arrakis', 1)).mockResolvedValueOnce(skinPage());
  expect((await read(skinRoute)).status).toBe(503);
  expect(storage.stored.size).toBe(0);
  fetcher.mockResolvedValueOnce(boardPage('arrakis', 1)).mockResolvedValueOnce(skinPage());
  expect((await read(skinRoute)).status).toBe(200);
});

type Manifest = { territories: { model: string }[]; revision: string };

test('one manifest saves just the coordinates and warms the edge for every terrain request', async () => {
  const { read, fetcher, bucket } = setup();
  const get = vi.spyOn(bucket, 'get');
  const source = arrakisBoard();
  fetcher.mockResolvedValueOnce(boardPage('test', 120, source));
  const result = await read('boards/test.json');
  expect(result.status).toBe(200);
  expect(result.headers.has('X-TTS-Geometry')).toBe(false);
  const board = (await result.json()) as Manifest;
  expect(board).not.toHaveProperty('geometry');
  expect(board).not.toHaveProperty('ownerId');
  expect(board).toHaveProperty('labels');
  expect(board.territories).toHaveLength(42);
  const bytes = new TextEncoder().encode(JSON.stringify(boardTerritories(source).map((face) => face.rings)));
  const hash = await sha256Hex(bytes);
  const key = `tts/v1/geometry/${hash}.json`;
  expect([...bucket.objects.keys()]).toEqual([key]);
  const stored = bucket.objects.get(key)!;
  expect(stored.bytes).toEqual(bytes);
  expect(stored.options.onlyIf).toEqual({ etagDoesNotMatch: '*' });
  expect(stored.options.sha256).toBe(hash);
  const models = await Promise.all(
    board.territories.map(({ model }, i) => {
      expect(model).toBe(`boards/${hash}/${i}.obj`);
      return read(model);
    })
  );
  for (const model of models) {
    expect(model.headers.get('Content-Type')).toBe('model/obj');
    expect(await model.text()).toContain('\nf ');
  }
  expect((await read(`boards/${hash}/0.obj?again`)).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(`boards/${hash}/42.obj`)).status).toBe(404);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(get).not.toHaveBeenCalled();
  expect(bucket.puts).toBe(1);
});

test('a saved table can load its old models at another edge after a rename, redraw and deploy', async () => {
  const first = setup();
  first.fetcher.mockResolvedValueOnce(boardPage('original', 120));
  const original = (await (await first.read('boards/original.json')).json()) as Manifest;
  const path = original.territories[0].model;
  const obj = await (await first.read(path)).text();
  const second = setup(first.bucket);
  second.fetcher.mockResolvedValueOnce(boardPage('renamed', 121));
  const renamed = (await (await second.read('boards/renamed.json', 'GET', 'next')).json()) as Manifest;
  expect(renamed.revision).toBe('121');
  expect(renamed.territories[0].model).toBe(path);
  expect(first.bucket.puts).toBe(1);
  second.fetcher.mockResolvedValueOnce(boardPage('renamed', 122, blankBoard()));
  const redrawn = (await (await second.read('boards/renamed.json', 'GET', 'redrawn')).json()) as Manifest;
  expect(redrawn.territories[0].model).not.toBe(path);
  expect(first.bucket.puts).toBe(2);

  const cold = setup(first.bucket);
  const get = vi.spyOn(first.bucket, 'get');
  const head = await cold.read(path, 'HEAD', 'new-deploy');
  expect(head.status).toBe(200);
  expect(await head.text()).toBe('');
  const restored = await cold.read(path, 'GET', 'new-deploy');
  expect(restored.headers.get('X-Public-Cache')).toBe('hit');
  expect(await restored.text()).toBe(obj);
  const skin = await cold.read(path.replace('.obj', '-skin.obj'), 'GET', 'new-deploy');
  expect(skin.status).toBe(200);
  expect(await skin.text()).not.toBe(obj);
  expect(cold.fetcher).not.toHaveBeenCalled();
  expect(first.bucket.puts).toBe(2);
  expect(get).toHaveBeenCalledTimes(1);
});

test('a missing model can never manufacture a geometry file or contact the catalogue', async () => {
  const { read, bucket, fetcher } = setup();
  const digest = 'a'.repeat(64);
  const get = vi.spyOn(bucket, 'get');
  for (const path of [
    'boards/test/121/0.obj',
    `boards/${digest}/00.obj`,
    `boards/${digest}/0.obj`,
    `geometry/${digest}.json`,
  ]) {
    expect((await read(path)).status).toBe(404);
  }
  expect((await read(`boards/${digest}/0.obj`, 'PUT')).status).toBe(405);
  expect(get).toHaveBeenCalledTimes(1);
  expect(fetcher).not.toHaveBeenCalled();
  expect(bucket.puts).toBe(0);
});

test('failed storage leaves no cached manifest and a retry can safely write the geometry', async () => {
  const { read, bucket, fetcher, storage } = setup();
  fetcher.mockImplementation(async () => boardPage('test', 120));
  vi.spyOn(bucket, 'put').mockRejectedValueOnce(new Error('offline'));
  expect((await read('boards/test.json')).status).toBe(503);
  expect(storage.stored.size).toBe(0);
  expect((await read('boards/test.json')).status).toBe(200);
  expect(bucket.puts).toBe(1);
});

test('a bucket response with the wrong digest cannot supply a model', async () => {
  const { read, bucket, storage } = setup();
  const digest = 'b'.repeat(64);
  await bucket.put(`tts/v1/geometry/${digest}.json`, new TextEncoder().encode('[]'));
  expect((await read(`boards/${digest}/0.obj`)).status).toBe(503);
  expect(storage.stored.size).toBe(0);
});

test('a renamed homebrew extra shares the resolved print and preset back across tables', async () => {
  const { read, fetcher } = setup();
  const type = 'card-homeworld';
  const former = 'old-name-' + 'b'.repeat(162);
  const address = 'assets/card-homeworld/' + former + '.json';
  const back = '/published/cardback-presets/homeworld/cardback.jpg?v=edition-3';
  const front = '/published/homeworld-cards/' + entry.id + '/card.jpg?v=edition-1';
  const slug = 'current-' + 'a'.repeat(162);
  const item = { ...entry, type, slug };
  const supply = {
    asset: item,
    front,
    backMode: null,
    back: null,
    cardDeck: null,
    members: [],
    membersTruncated: false,
  };
  for (const value of [null, '/assets/card-homeworld/' + slug, supply, [{ key: 'homeworld', href: back }]]) {
    fetcher.mockResolvedValueOnce(Response.json({ status: 'success', value }));
  }
  const first = await read(address);
  expect(first.status).toBe(200);
  expect(await first.json()).toEqual({
    asset: item,
    front,
    backMode: 'preset',
    back,
    members: [],
    membersTruncated: false,
  });
  const repeat = await read(address);
  expect(repeat.headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher.mock.calls.map(([, init]) => JSON.parse(typeof init?.body === 'string' ? init.body : '{}'))).toEqual([
    { path: 'playCatalogue:assetSupply', args: { type, slug: former }, format: 'json' },
    { path: 'formerAddresses:resolve', args: { address: { kind: 'asset', type, slug: former } }, format: 'json' },
    { path: 'playCatalogue:assetSupply', args: { type, slug }, format: 'json' },
    { path: 'cardbackPresets:list', args: {}, format: 'json' },
  ]);
});

test('old and new starters share logical identities without sharing incompatible edge responses', async () => {
  const { read, fetcher, sources } = setup();
  const cover = '/user-images/' + '1'.repeat(64) + '.jpg';
  const file = '/published/files/' + '2'.repeat(64) + '.jpg';
  fetcher.mockImplementation(async () =>
    Response.json({
      status: 'success',
      value: { entries: [{ ...entry, ready: true, coverThumbUrl: 'https://dune.zone' + cover }], pageCount: 1 },
    })
  );
  sources.resolve.mockResolvedValue({ [cover]: file });
  const current = await (await read(catalogue + '?files=1')).json();
  const old = await (await read(catalogue)).json();
  expect(old).not.toHaveProperty('files');
  expect(current).toEqual({ ...(old as object), files: { [cover]: file } });
  expect(sources.resolve.mock.calls[0]![0]).toEqual([cover]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect((await read(catalogue + '?other=1&files=1')).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(catalogue + '?files=0')).headers.get('X-Public-Cache')).toBe('hit');
  expect(sources.resolve).toHaveBeenCalledTimes(1);
});

test('a failed terrain export keeps the board playable and retries only the file page', async () => {
  const { read, fetcher, bucket, sources } = setup();
  fetcher.mockResolvedValueOnce(boardPage('test', 120, blankBoard()));
  const plain = await read('boards/test.json');
  const board = (await plain.json()) as Manifest & { front: string };
  const url = 'boards/test.json?files=1';
  const files = { [board.front]: '/published/files/' + '1'.repeat(64) + '.jpg' };
  sources.resolve.mockResolvedValue(files);
  vi.spyOn(bucket, 'put').mockRejectedValueOnce(new Error('offline'));
  const partial = await read(url);
  expect(partial.status).toBe(200);
  expect(await partial.json()).toMatchObject({ ...board, files });
  const retry = await read(url);
  expect(retry.headers.get('X-Public-Cache')).toBe('miss');
  expect(Object.keys(((await retry.json()) as { files: object }).files)).toHaveLength(1 + 2 * board.territories.length);
  expect((await read(url)).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

test('compact board paths preserve every point and share the original board cache with old saves', async () => {
  const { read, fetcher, sources } = setup();
  fetcher.mockResolvedValueOnce(boardPage('test', 120, arrakisBoard()));
  sources.resolve.mockImplementation(async (paths) =>
    Object.fromEntries(paths.map((path) => [path, '/published/files/' + '1'.repeat(64) + '.jpg']))
  );
  const url = 'boards/test.json?files=1';
  const compact = url + '&paths=csv';
  const response = await read(compact);
  expect(response.headers.get('Cache-Control')).toBe('no-store');
  const packed = await response.text();
  const board = JSON.parse(packed) as BoardPaths;
  expect(typeof board.details![0]!.boundaries[0]).toBe('string');
  const legacy = await read(url);
  expect(legacy.headers.get('X-Public-Cache')).toBe('hit');
  const original = await legacy.text();
  expect(packed.length).toBeLessThan(original.length);
  mapBoardPaths(board, expandPath);
  expect(board).toEqual(JSON.parse(original));
  expect(await (await read(compact)).text()).toBe(packed);
  expect(await (await read(compact, 'HEAD')).text()).toBe('');
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(sources.resolve).toHaveBeenCalledTimes(1);
});

test('both terrain finishes retain their exact OBJ bytes without the original geometry or current catalogue', async () => {
  const { read, fetcher, bucket } = setup();
  fetcher.mockResolvedValueOnce(boardPage('test', 120, arrakisBoard()));
  const board = (await (await read('boards/test.json?files=1')).json()) as Manifest & { files: Record<string, string> };
  expect(Object.keys(board.files)).toHaveLength(2 * board.territories.length);
  const oldPath = board.territories[0]!.model;
  const paths = [oldPath, oldPath.replace('.obj', '-skin.obj')];
  const rows = await Promise.all(
    paths.map(async (path) => {
      const bytes = await (await read(path)).bytes();
      const file = board.files['/api/tts/v1/' + path];
      expect(file).toBe('/published/files/' + (await sha256Hex(bytes)) + '.obj');
      return { file, bytes };
    })
  );
  for (const key of bucket.objects.keys()) {
    if (key.startsWith('tts/v1/geometry/')) {
      bucket.objects.delete(key);
    }
  }
  for (const { file, bytes } of rows) {
    const saved = await handleTableFile(new Request('https://dune.zone' + file), bucket);
    expect(await saved.bytes()).toEqual(bytes);
  }
});

function draft(size: number, board: typeof arrakisBoardCapture | null = null) {
  const { read, fetcher, sources, storage } = setup();
  const variants = Array.from({ length: size }, (_, index) => ({
    id: String(index).padStart(32, '0'),
    slug: 'variant-' + index,
    name: 'Variant ' + index,
    color: '#123456',
    linked: true,
    published: true,
  }));
  const rule = { id: entry.id, slug: 'test', name: 'Test' };
  const path = 'rulesets/' + rule.id + '.json';
  fetcher.mockImplementation(async (_url, init) => {
    const { path, args } = JSON.parse(typeof init?.body === 'string' ? init.body : '{}');
    const offset = Number(args.paginationOpts?.cursor);
    const end = offset + 128;
    const value =
      path === 'playCatalogue:rulesetSupply'
        ? { ruleset: rule, slots: [], board }
        : { page: variants.slice(offset, end), isDone: end >= variants.length, continueCursor: String(end) };
    return Response.json({ status: 'success', value });
  });
  const file = '/published/files/' + '1'.repeat(64) + '.jpg';
  sources.resolve.mockImplementation(async (paths) => Object.fromEntries(paths.map((path) => [path, file])));
  return { variants, read, fetcher, storage, resolve: sources.resolve, path, file };
}

test.each([
  { linked: 7, siblings: 26, firstFiles: 36 },
  { linked: 12, siblings: 38, firstFiles: 53 },
])(
  'a draft with $linked linked families can open after $firstFiles of 87 artwork lookups',
  async ({ linked, siblings, firstFiles }) => {
    const { read, path, variants, resolve } = draft(84, arrakisBoardCapture);
    const start = variants.length - linked;
    for (const [index, row] of variants.entries()) {
      row.linked = index >= start;
      if (index < siblings) {
        Object.assign(row, { familyId: variants[start + (index % linked)]!.id });
      }
    }
    const first = (await (await read(`${path}?files=1`)).json()) as {
      factions: { id: string; token: string }[];
      board: { skins: { shading: string }[] };
      files: Record<string, string>;
      fileSnapshot: string;
    };
    expect(first).toMatchObject({ draftReady: true, nextFilePage: 2 });
    expect(first.factions.map((row) => row.id)).toEqual(variants.map((row) => row.id));
    const crests = first.factions.map((row) => row.token);
    const skins = first.board.skins.map((skin) => `/api/tts/v1/${skin.shading}`);
    expect(Object.keys(first.files)).toEqual([...skins, ...crests.slice(0, siblings), ...crests.slice(start)]);
    expect(resolve.mock.calls[0]![0]).toHaveLength(firstFiles);
    const second = await read(`${path}?files=2&snapshot=${first.fileSnapshot}`);
    const rest = (await second.json()) as { files: Record<string, string> };
    expect(Object.keys(rest.files)).toEqual(crests.slice(siblings, start));
    expect(rest).not.toHaveProperty('draftReady');
    expect(rest).not.toHaveProperty('nextFilePage');
    expect(resolve.mock.calls.flatMap(([paths]) => paths)).toHaveLength(87);
    expect(await (await read(`${path}?files=2`)).json()).toEqual(rest);
  }
);

test('older starters can follow every hidden crest page without a snapshot parameter', async () => {
  const { read, path, variants, resolve } = draft(500);
  for (const row of variants.slice(0, -7)) {
    row.linked = false;
  }
  const files = [];
  for (let page = 1; page <= 7; page++) {
    const response = await read(`${path}?files=${page}`);
    const data = (await response.json()) as { files: object; nextFilePage?: number };
    files.push(...Object.keys(data.files));
    expect(data.nextFilePage).toBe(page < 7 ? page + 1 : undefined);
  }
  expect(resolve.mock.calls.map(([paths]) => paths.length)).toEqual([7, 96, 96, 96, 96, 96, 13]);
  expect(new Set(files).size).toBe(500);
});

test('a missing linked crest delays early opening until a complete retry', async () => {
  const { read, path, variants, resolve } = draft(84);
  variants.slice(1).forEach((row) => {
    row.linked = false;
  });
  resolve.mockResolvedValueOnce({});
  const first = await read(`${path}?files=1`);
  const partial = await first.json();
  expect(partial).toHaveProperty('nextFilePage', 2);
  expect(partial).not.toHaveProperty('draftReady');
  const retry = await read(`${path}?files=1`);
  expect(retry.headers.get('X-Public-Cache')).toBe('miss');
  expect(await retry.json()).toHaveProperty('draftReady', true);
});

test.each([
  { linked: 7, hidden: 8 },
  { linked: 0, hidden: 84 },
  { linked: 97, hidden: 84 },
])('ordinary paging stays intact with $linked linked and $hidden hidden crests', async ({ linked, hidden }) => {
  const { read, path, variants, resolve } = draft(linked + hidden);
  variants.slice(0, hidden).forEach((row) => {
    row.linked = false;
  });
  const first = await read(`${path}?files=1`);
  expect(await first.json()).not.toHaveProperty('draftReady');
  expect(resolve.mock.calls[0]![0]).toHaveLength(Math.min(96, variants.length));
});

test('an older catalogue-order snapshot cannot select a page of hidden crests', async () => {
  const { read, path, variants, resolve } = draft(84);
  variants.slice(1).forEach((row) => {
    row.linked = false;
  });
  const old = await sha256Hex(await (await read(path)).bytes());
  const first = (await (await read(`${path}?files=1`)).json()) as { fileSnapshot: string };
  expect(first.fileSnapshot).not.toBe(old);
  expect((await read(`${path}?files=2&snapshot=${old}`)).status).toBe(409);
  expect(resolve).toHaveBeenCalledTimes(1);
});

test('six pages of files and the plain draft share one snapshot and one pass over the faction catalogue', async () => {
  const { read, fetcher, path, resolve, variants } = draft(500);
  const first = (await (await read(path + '?files=1')).json()) as {
    factions: { token: string }[];
    fileSnapshot: string;
    files: Record<string, string>;
  };
  expect(first.fileSnapshot).toMatch(/^[a-f0-9]{64}$/);
  variants.shift();
  const all = { ...first.files };
  for (let page = 2; page <= 6; page++) {
    const more = await read(path + '?files=' + page + '&snapshot=' + first.fileSnapshot);
    const data = (await more.json()) as { files: Record<string, string>; fileSnapshot: string };
    expect(data.fileSnapshot).toBe(first.fileSnapshot);
    expect(data).not.toHaveProperty('factions');
    Object.assign(all, data.files);
  }
  expect(Object.keys(all)).toEqual(first.factions.map((row) => row.token));
  expect((await read(path + '?files=2')).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(path)).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(5);
  expect(resolve).toHaveBeenCalledTimes(6);
});

test('a different snapshot cannot shift the next page into the old draft', async () => {
  const { read, path, variants, resolve, storage } = draft(100);
  const first = (await (await read(path + '?files=1')).json()) as { fileSnapshot: string };
  variants.shift();
  storage.stored.clear();
  const changed = await read(path + '?files=2&snapshot=' + first.fileSnapshot);
  expect(changed.status).toBe(409);
  expect(changed.headers.get('Cache-Control')).toBe('no-store');
  expect(resolve).toHaveBeenCalledTimes(1);
  expect((await read(path + '?files=2')).status).toBe(200);
});

test('a missing file is retried without rebuilding the catalogue', async () => {
  const { read, path, file, resolve, fetcher } = draft(2);
  resolve.mockImplementationOnce(async ([path]) => ({ [path!]: file }));
  const first = await read(path + '?files=1');
  expect(first.status).toBe(200);
  expect(Object.keys(((await first.json()) as { files: object }).files)).toHaveLength(1);
  const retry = await read(path + '?files=1');
  expect(retry.headers.get('X-Public-Cache')).toBe('miss');
  expect(Object.keys(((await retry.json()) as { files: object }).files)).toHaveLength(2);
  expect((await read(path + '?files=1')).headers.get('X-Public-Cache')).toBe('hit');
  expect(resolve).toHaveBeenCalledTimes(2);
  expect(fetcher).toHaveBeenCalledTimes(2);
});

test('a failed artwork page keeps later pages reachable and can be retried on the same snapshot', async () => {
  const { read, path, file, resolve, fetcher } = draft(200);
  const first = (await (await read(`${path}?files=1`)).json()) as { fileSnapshot: string };
  const page = (index: number) => read(`${path}?files=${index}&snapshot=${first.fileSnapshot}`);
  resolve.mockImplementationOnce(async ([path], _signal, onFile) => {
    onFile!(path!, file);
    throw new Error('Artwork unavailable');
  });
  const partial = await page(2);
  expect(partial.status).toBe(200);
  const data = (await partial.json()) as { files: object; nextFilePage: number; fileSnapshot: string };
  expect(Object.values(data.files)).toEqual([file]);
  expect(data.fileSnapshot).toBe(first.fileSnapshot);
  expect(data.nextFilePage).toBe(3);
  const last = await page(data.nextFilePage);
  expect(Object.keys(((await last.json()) as { files: object }).files)).toHaveLength(8);
  const retry = await page(2);
  expect(retry.headers.get('X-Public-Cache')).toBe('miss');
  expect(Object.keys(((await retry.json()) as { files: object }).files)).toHaveLength(96);
  expect((await page(2)).headers.get('X-Public-Cache')).toBe('hit');
  expect(fetcher).toHaveBeenCalledTimes(3);
});

test('slow artwork releases the first page with finished files before the catalogue deadline', async () => {
  const { read, path, file, resolve, fetcher } = draft(100);
  resolve.mockImplementationOnce(async ([path], _signal, onFile) => {
    onFile!(path!, file);
    return new Promise(() => {});
  });
  vi.useFakeTimers();
  try {
    const pending = read(path + '?files=1');
    await vi.waitFor(() => expect(resolve).toHaveBeenCalledTimes(1));
    await vi.advanceTimersByTimeAsync(8000);
    const first = await pending;
    expect(first.status).toBe(200);
    expect(resolve.mock.calls[0]![1]?.aborted).toBe(true);
    const data = (await first.json()) as { files: object; factions: unknown[] };
    expect(data.factions).toHaveLength(100);
    expect(Object.keys(data.files)).toHaveLength(1);
    expect(data).not.toHaveProperty('nextFilePage');
    const retry = await read(path + '?files=1');
    expect(retry.headers.get('X-Public-Cache')).toBe('miss');
    expect(await retry.json()).toHaveProperty('nextFilePage', 2);
    expect(fetcher).toHaveBeenCalledTimes(2);
  } finally {
    vi.useRealTimers();
  }
});
