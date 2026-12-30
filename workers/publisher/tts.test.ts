import { expect, test, vi } from 'vite-plus/test';

import { arrakisBoard, blankBoard } from '../../src/shared/boards/geometry';
import { boardTerritories } from '../../src/shared/boards/territories';
import { sha256Hex } from './media-upload';
import { handleTableFile } from './table-files';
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
    resolve: vi.fn(async (_paths: readonly string[]): Promise<Record<string, string>> => ({})),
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

type Manifest = { territories: { model: string }[]; revision: string };

test('one manifest saves just the coordinates and warms the edge for every terrain request', async () => {
  const { read, fetcher, bucket } = setup();
  const get = vi.spyOn(bucket, 'get');
  const source = arrakisBoard();
  fetcher.mockResolvedValueOnce(boardPage('test', 120, source));
  const result = await read('boards/test.json');
  expect(result.status).toBe(200);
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
  expect(sources.resolve).toHaveBeenCalledWith([cover]);
  expect((await read(catalogue + '?other=1&files=1')).headers.get('X-Public-Cache')).toBe('hit');
  expect((await read(catalogue + '?files=0')).headers.get('X-Public-Cache')).toBe('hit');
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
