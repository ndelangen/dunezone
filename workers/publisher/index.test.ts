import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';

import { playCallbackOperations } from '../../src/shared/play/callbacks';
import { rendererManifest } from './renderer-manifest.generated';
import { fakeR2Object, requestUrl } from './test-helpers';

const browserMocks = vi.hoisted(() => ({ open: vi.fn() }));

vi.mock('./browser', async (importOriginal) => ({
  ...(await importOriginal()),
  openPublisherBrowser: browserMocks.open,
}));

import publisherWorker from './index';

const NOW = Date.parse('2026-07-17T12:00:00.000Z');
const GIT_SHA = 'a'.repeat(40);

beforeEach(() => {
  vi.stubGlobal('caches', { default: { match: vi.fn(), put: vi.fn() } });
});

function publisherEnv(): Env {
  return {
    PUBLIC_BASE_URL: 'https://dune.zone',
    CAPTURE_BASE_URL: 'https://publisher.invalid',
    CONVEX_EXECUTOR_BASE_URL: 'https://convex.invalid/asset-publishing/executor',
    CONVEX_RENDER_URL: 'https://convex.invalid/asset-publishing/render',
    GIT_SHA,
    WORK_WINDOW_MS: '240000',
    BROWSER_CAPTURE_TIMEOUT_MS: '45000',
    BROWSER_CLEANUP_GRACE_MS: '15000',
    PDF_MAX_BYTES: '8000000',
    ASSET_PUBLISHER_EXECUTOR_SECRET: 'executor-secret-not-shared',
    CF_VERSION_METADATA: {
      id: 'worker-version-one',
      tag: GIT_SHA,
      timestamp: '2026-07-17T12:00:00.000Z',
    },
    ASSETS: {
      fetch: vi.fn(async (request: Request) => {
        switch (new URL(request.url).pathname) {
          case '/index.html':
            return new Response('<html>spa shell</html>');
          case '/dune-zone-favicon.svg':
            return new Response('<svg/>', { headers: { 'Content-Type': 'image/svg+xml' } });
          default:
            return new Response(null, { status: 404 });
        }
      }),
    },
    GAME_SERVICE: {
      fetch: vi.fn(async () => Response.json({ service: 'game' }, { headers: { 'Cache-Control': 'no-store' } })),
    },
    PLAY_INGRESS_RATE_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
    BIDDING_CREATION_RATE_LIMIT: { limit: vi.fn(async () => ({ success: true })) },
    BROWSER: {},
    ASSET_BUCKET: { list: vi.fn().mockResolvedValue({ objects: [], truncated: false }) },
  } as unknown as Env;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  browserMocks.open.mockReset();
});

describe('publisher Worker Publication flow', () => {
  test.each([
    ['GET', '/'],
    ['HEAD', '/tutorial/battle'],
    ['GET', '/rulesets/gf9?edition=2&name=an%20example&name=other'],
    ['GET', '//different.example/'],
  ])('upgrades HTTP %s %s on the production host before rendering', async (method, pathname) => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(
      new Request(`http://dune.zone${pathname}`, { method, headers: { 'X-Forwarded-Host': 'other.invalid' } }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(response.status).toBe(308);
    expect(response.headers.get('Location')).toBe(`https://dune.zone${pathname}`);
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
  });

  test.each(['http://127.0.0.1:3086', 'https://dune.zone'])('serves the icon on %s', async (origin) => {
    const response = await publisherWorker.fetch(new Request(`${origin}/favicon.ico`), publisherEnv(), {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/svg+xml');
  });

  test.each([
    '/__playground',
    '/nonexistent',
    '/missing.svg',
    '/tutorial/no-such.webp',
    '/play/table/extra',
    '/play/table%2Fextra',
    '/play/missing%2Esvg',
    '/play/%',
  ])('returns 404 for %s without serving a shell or invoking the game service', async (pathname) => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(new Request(`https://dune.zone${pathname}`), currentEnv, {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    expect(response.status).toBe(404);
    expect(currentEnv.GAME_SERVICE.fetch).not.toHaveBeenCalled();
  });

  test('routes provider callbacks to Convex Auth before the application and static assets', async () => {
    const currentEnv = publisherEnv();
    currentEnv.CONVEX_AUTH_BASE_URL = 'https://exuberant-finch-263.eu-west-1.convex.site';
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(null, {
            status: 302,
            headers: { Location: 'https://dune.zone/' },
          })
      )
    );
    const response = await publisherWorker.fetch(
      new Request('https://dune.zone/auth/callback/google?error=access_denied'),
      currentEnv,
      {
        waitUntil: vi.fn(),
      } as unknown as ExecutionContext
    );
    expect(response.status).toBe(302);
    expect(response.headers.get('Location')).toBe('https://dune.zone/');
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
  });
  test('forwards the canonical game namespace to its bound Worker instead of the SPA', async () => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(new Request('https://dune.zone/__play/health'), currentEnv, {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    await expect(response.json()).resolves.toEqual({ service: 'game' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).not.toHaveBeenCalled();
  });

  test.each([
    { pathname: '/__play/games/unknown/socket', method: 'GET' },
    { pathname: '/__play/bidding/DUNE42/create', method: 'POST' },
    { pathname: '/__play/bidding/DUNE42/socket', method: 'GET' },
  ])('limits $pathname before calling the game Worker or creating a Durable Object', async ({ pathname, method }) => {
    const currentEnv = publisherEnv();
    vi.mocked(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).mockResolvedValueOnce({ success: false });
    const response = await publisherWorker.fetch(
      new Request(`https://dune.zone${pathname}`, {
        method,
        headers: { 'CF-Connecting-IP': '192.0.2.17', 'X-Forwarded-For': 'attacker-controlled' },
      }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Retry-After')).toBe(method === 'POST' ? '60' : '10');
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'connect:192.0.2.17' });
    expect(currentEnv.GAME_SERVICE.fetch).not.toHaveBeenCalled();
  });

  test('limits new bidding tables without consuming the remote reconnection allowance', async () => {
    const currentEnv = publisherEnv();
    vi.mocked(currentEnv.BIDDING_CREATION_RATE_LIMIT.limit).mockResolvedValue({ success: false });
    const headers = { 'CF-Connecting-IP': '192.0.2.17', 'Content-Type': 'application/json' };
    const response = await publisherWorker.fetch(
      new Request('https://dune.zone/__play/bidding/DUNE42/create', { method: 'POST', headers, body: '{}' }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(currentEnv.GAME_SERVICE.fetch).not.toHaveBeenCalled();
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).not.toHaveBeenCalled();
    for (let i = 0; i < 6; i++) {
      const rejoin = await publisherWorker.fetch(
        new Request('https://dune.zone/__play/bidding/DUNE42/socket', { headers }),
        currentEnv,
        { waitUntil: vi.fn() } as unknown as ExecutionContext
      );
      expect(rejoin.status).toBe(200);
    }
    expect(currentEnv.BIDDING_CREATION_RATE_LIMIT.limit).toHaveBeenCalledExactlyOnceWith({ key: '192.0.2.17' });
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledTimes(6);
    expect(currentEnv.GAME_SERVICE.fetch).toHaveBeenCalledTimes(6);
  });

  test.each([
    { pathname: '/__play', method: 'GET' },
    { pathname: '/__play/', method: 'GET' },
    { pathname: '/__play/health?probe=1', method: 'GET' },
    { pathname: '/__play/health/', method: 'GET' },
    { pathname: '/__play/health', method: 'POST' },
  ])('does not exempt $method $pathname from the ingress quota', async ({ pathname, method }) => {
    const currentEnv = publisherEnv();
    await publisherWorker.fetch(new Request(`https://dune.zone${pathname}`, { method }), currentEnv, {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'connect:unknown' });
    expect(currentEnv.GAME_SERVICE.fetch).toHaveBeenCalledOnce();
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
  });

  test.each(playCallbackOperations)(
    'gives %s callbacks a separate per-IP quota without a game-ID bypass',
    async (operation) => {
      const currentEnv = publisherEnv();
      await publisherWorker.fetch(
        new Request(`https://dune.zone/__play/games/any-id/${operation}`, {
          method: 'POST',
          headers: { 'CF-Connecting-IP': '192.0.2.18' },
        }),
        currentEnv,
        { waitUntil: vi.fn() } as unknown as ExecutionContext
      );
      expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledOnce();
      expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'callback:192.0.2.18' });
      expect(currentEnv.GAME_SERVICE.fetch).toHaveBeenCalledOnce();
    }
  );

  test('homepage account cutoffs use the service callback quota', async () => {
    const currentEnv = publisherEnv();
    await publisherWorker.fetch(
      new Request('https://dune.zone/__play/homepage/account-cutoff', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '192.0.2.18' },
      }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'callback:192.0.2.18' });
  });

  test('error reports through the monitoring tunnel use their own quota, never the reconnect one', async () => {
    const currentEnv = publisherEnv();
    await publisherWorker.fetch(
      new Request('https://dune.zone/__play/monitoring', {
        method: 'POST',
        headers: { 'CF-Connecting-IP': '192.0.2.20' },
      }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledOnce();
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'monitoring:192.0.2.20' });
  });

  test.each([
    { pathname: '/__play/games/any-id/retire', method: 'GET' },
    { pathname: '/__play/games/any-id/socket', method: 'POST' },
    { pathname: '/__play/retire', method: 'POST' },
    { pathname: '/__play/monitoring?x=1', method: 'POST' },
    { pathname: '/__play/games/a/b/retire', method: 'POST' },
    { pathname: '/__play/games/any-id/retire?x=1', method: 'POST' },
  ])('keeps $method $pathname on the connect quota', async ({ pathname, method }) => {
    const currentEnv = publisherEnv();
    await publisherWorker.fetch(
      new Request(`https://dune.zone${pathname}`, { method, headers: { 'CF-Connecting-IP': '192.0.2.19' } }),
      currentEnv,
      { waitUntil: vi.fn() } as unknown as ExecutionContext
    );
    expect(currentEnv.PLAY_INGRESS_RATE_LIMIT.limit).toHaveBeenCalledWith({ key: 'connect:192.0.2.19' });
  });

  test('forwards game requests with Worker-supported manual redirect handling and preserves their body', async () => {
    const currentEnv = publisherEnv();
    const request = new Request('https://dune.zone/__play/games/game-one/provision', {
      method: 'POST',
      body: JSON.stringify({ gameId: 'game-one' }),
      redirect: 'error',
    });
    await publisherWorker.fetch(request, currentEnv, { waitUntil: vi.fn() } as unknown as ExecutionContext);
    const [forwarded] = vi.mocked(currentEnv.GAME_SERVICE.fetch).mock.calls[0]!;
    expect(forwarded).toBeInstanceOf(Request);
    const delivered = forwarded as Request;
    expect(delivered.redirect).toBe('manual');
    expect(delivered.method).toBe('POST');
    await expect(delivered.json()).resolves.toEqual({ gameId: 'game-one' });
  });

  test.each([301, 302, 303, 307, 308])(
    'refuses a %i game service redirect without returning its location',
    async (status) => {
      const currentEnv = publisherEnv();
      vi.mocked(currentEnv.GAME_SERVICE.fetch).mockResolvedValueOnce(
        new Response(null, {
          status,
          headers: { Location: 'https://other.example' },
        })
      );
      const response = await publisherWorker.fetch(new Request('https://dune.zone/__play/health'), currentEnv, {
        waitUntil: vi.fn(),
      } as unknown as ExecutionContext);
      expect(response.status).toBe(502);
      expect(response.headers.get('Location')).toBeNull();
      expect(response.headers.get('Cache-Control')).toBe('no-store');
    }
  );

  test.each([
    'https://faction-sheet-asset-publisher.ndelangen.workers.dev',
    'https://other.example',
    'http://dune.zone',
  ])('refuses game ingress through %s', async (origin) => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(new Request(`${origin}/__play/games/game-one/socket`), currentEnv, {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(currentEnv.GAME_SERVICE.fetch).not.toHaveBeenCalled();
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
  });

  /* The retired /play/demo and /play/hosted pages stay application paths: the game route redirects them to the lobby. */
  test.each(['/play', '/play/demo', '/play/hosted'])('keeps %s in the application', async (pathname) => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(new Request(`https://dune.zone${pathname}`), currentEnv, {
      waitUntil: vi.fn(),
    } as unknown as ExecutionContext);
    await expect(response.text()).resolves.toBe('<html>spa shell</html>');
    expect(currentEnv.GAME_SERVICE.fetch).not.toHaveBeenCalled();
  });

  test('owns reserved namespaces without Static Assets fallthrough', async () => {
    const currentEnv = publisherEnv();
    const response = await publisherWorker.fetch(
      new Request('https://assets.example.com/__asset-publisher/unknown'),
      currentEnv,
      {
        waitUntil: vi.fn(),
      } as unknown as ExecutionContext
    );
    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(currentEnv.ASSETS.fetch).not.toHaveBeenCalled();
  });

  test('health reports one current Renderer identity and deployment SHA', async () => {
    const response = await publisherWorker.fetch(
      new Request('https://publisher.example.com/__asset-publisher/health'),
      publisherEnv(),
      {
        waitUntil: vi.fn(),
      } as unknown as ExecutionContext
    );
    await expect(response.json()).resolves.toMatchObject({
      maxItems: 20,
      schedule: '*/5 * * * *',
      rendererIdentity: rendererManifest.rendererIdentity,
      identity: {
        gitSha: GIT_SHA,
        workerVersionId: 'worker-version-one',
        workerVersionTag: GIT_SHA,
        rendererIdentity: rendererManifest.rendererIdentity,
        rendererManifestDigest: rendererManifest.digest,
      },
    });
  });

  test('a failed image inventory postpones pickup without leasing any new captures', async () => {
    const env = publisherEnv();
    const requests: string[] = [];
    vi.stubGlobal('fetch', (input: RequestInfo | URL) => {
      requests.push(new URL(requestUrl(input)).pathname);
      return Promise.resolve(Response.json({ ok: true, schemaVersion: 1, items: [] }));
    });
    vi.spyOn(env.ASSET_BUCKET, 'list').mockRejectedValueOnce(new Error('inventory unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(
      publisherWorker.scheduled({ scheduledTime: NOW, cron: '*/5 * * * *', noRetry: vi.fn() }, env)
    ).rejects.toThrow('inventory unavailable');
    expect(requests).not.toContain('/asset-publishing/executor/take-work');
    expect(browserMocks.open).not.toHaveBeenCalled();
  });

  test('cron exits without opening a browser when work pickup is disabled', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        if (
          requestUrl(input).endsWith('/rulebook-html/take-work') ||
          requestUrl(input).endsWith('/rulebook-pdf/take-work')
        ) {
          return Response.json({ ok: true, schemaVersion: 1, items: [] });
        }
        return Response.json({
          ok: true,
          schemaVersion: 1,
          status: 'empty',
          reason: 'disabled',
          recovered: 2,
          items: [],
        });
      })
    );
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await publisherWorker.scheduled({ scheduledTime: NOW, cron: '*/5 * * * *', noRetry: vi.fn() }, publisherEnv());

    expect(browserMocks.open).not.toHaveBeenCalled();
  });

  test('cron captures and completes an assigned job', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: RequestInfo | URL) => {
        const url = requestUrl(input);
        if (url.endsWith('/rulebook-html/take-work') || url.endsWith('/rulebook-pdf/take-work')) {
          return Response.json({ ok: true, schemaVersion: 1, items: [] });
        }
        if (url.endsWith('/take-work')) {
          return Response.json({
            ok: true,
            schemaVersion: 1,
            status: 'assigned',
            recovered: 0,
            items: [
              {
                jobId: 'job-one',
                assetId: 'j57d9kz4ktbkpa12nb7j7s7w8h7ygb8p',
                assetType: 'faction_sheet',
                expiresAt: NOW + 300_000,
              },
            ],
          });
        }
        if (url.endsWith('/complete-job')) {
          return Response.json({ ok: true, status: 'completed', publishedAt: NOW });
        }
        throw new Error(`Unexpected request ${url}`);
      })
    );
    browserMocks.open.mockResolvedValue({
      capture: async () => ({
        bytes: new Uint8Array([1, 2, 3]),
        payloadHash: 'a'.repeat(64),
        output: 'pdf',
      }),
      close: async () => undefined,
      sessionId: () => 'browser-session-one',
    });
    const bucket = {
      list: vi.fn().mockResolvedValue({ objects: [], truncated: false }),
      put: vi.fn(async () => fakeR2Object({ etag: 'etag-one', size: 3, uploaded: new Date(NOW) })),
    };
    vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await publisherWorker.scheduled({ scheduledTime: NOW, cron: '*/5 * * * *', noRetry: vi.fn() }, {
      ...publisherEnv(),
      ASSET_BUCKET: bucket,
    } as unknown as Env);

    expect(browserMocks.open).toHaveBeenCalledOnce();
    expect(bucket.put).toHaveBeenCalledOnce();
  });
});
