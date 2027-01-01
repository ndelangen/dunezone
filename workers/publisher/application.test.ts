import { afterEach, describe, expect, test, vi } from 'vite-plus/test';

import {
  CONTRIBUTING_SUBPAGES,
  PRERENDERED_HOMEPAGE_FILE,
  PRERENDERED_PAGE_NONCE,
  TOOL_PAGES,
} from '../../src/shared/recordlessPublicPages';
import { STATIC_PAGES } from '../../src/shared/staticPages';
import { handleApplicationRequest } from './application';

const env: Pick<Env, 'CF_VERSION_METADATA' | 'GIT_SHA' | 'CONVEX_CLOUD_BASE_URL'> = {
  CF_VERSION_METADATA: { id: 'release-a', tag: 'a', timestamp: 'today' },
  GIT_SHA: 'development',
  CONVEX_CLOUD_BASE_URL: 'https://exuberant-finch-263.eu-west-1.convex.cloud',
};

describe('anonymous application dispatch', () => {
  test.each([
    '/',
    '/factions',
    '/rulesets',
    '/rulesets/dreamrules',
    '/rulesets/dreamrules/faq',
    '/rulesets/dreamrules/faq/1',
    '/profiles',
    '/profiles/central',
    '/groups/dreamers',
    '/rulesets/dreamrules/rulebooks/dream-rulebook',
    '/factions/testfaction/',
    '/assets',
    '/assets/token-disc',
    '/assets/card-treachery/lasgun',
    '/assets/create',
    '/assets/unknown-type/missing/extra',
    '/factions/missing/extra',
    '/glossary',
    '/contributing',
    ...CONTRIBUTING_SUBPAGES,
    '/faq',
    '/blog',
    '/blog/why-dune',
    '/create',
    '/create/faction',
    '/create/variant',
    '/tutorial',
    '/tutorial/welcome',
    '/tutorial/missing',
    '/create/missing',
    '/media',
    '/media/game/leaders',
    '/media/missing',
    '/tools',
    '/tools/spice-deck',
    '/tools/missing',
    '/tools/spice-deck/extra',
  ])('renders %s without visitor credentials', async (pathname) => {
    const render = vi.fn(async (request: Request) => {
      expect(request.headers.get('Accept')).toBe('text/html');
      expect(request.headers.get('X-Application-Nonce')).toMatch(/^[a-f0-9]{32}$/);
      expect([...request.headers]).toHaveLength(2);
      expect(request.url).toBe(`https://dune.zone${pathname}?search=hello`);
      return new Response('public page', { headers: { 'Set-Cookie': 'unexpected=value' } });
    });
    const response = await handleApplicationRequest(
      new Request(`https://dune.zone${pathname}?search=hello`, {
        headers: {
          Cookie: 'auth=private',
          Authorization: 'Bearer private',
          'X-Forwarded-Host': 'other.invalid',
          'X-Application-Nonce': 'attacker-chosen',
        },
      }),
      env,
      render
    );
    expect(await response?.text()).toBe('public page');
    expect(response?.headers.get('Set-Cookie')).toBeNull();
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(response?.headers.get('Content-Security-Policy')).toMatch(/script-src 'self'[^;]*'nonce-/);
    expect(response?.headers.get('X-Application-Render-Nonce')).toBeNull();
    expect(response?.headers.get('X-Frame-Options')).toBe('SAMEORIGIN');
    expect(response?.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(response?.headers.get('Strict-Transport-Security')).toBe('max-age=31536000');
    expect(response?.headers.get('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(response?.headers.get('X-Application-Release')).toBe('release-a');
  });

  test.each([
    '/admin',
    '/admin/game-debugger',
    '/admin/account/central',
    '/auth',
    '/auth/error',
    '/auth/oauth',
    '/auth/steam',
    '/auth/login?redirect=%2Ffactions',
    '/imports',
    '/videos?category=other',
    '/videos?category=play&language=German',
    '/videos/add-channel',
    '/videos/review',
    '/videos/suggest',
    '/videos/watch?v=abc123',
    '/preview/sheet/atreides',
    '/factions/create',
    '/factions/%63reate',
    '/factions/a%2Fedit',
    '/Factions/test/Edit',
    '/Auth/Login',
    '/factions/test/edit',
    '/assets/token-disc/create',
    '/assets/token-disc/test/edit/',
    '/assets/card-custom/test/convert-to-spice',
    '/rulesets/create',
    '/rulesets/dreamrules/edit',
    '/rulesets/dreamrules/rulebooks/create',
    '/rulesets/dreamrules/rulebooks/dream-rulebook/edit',
    '/rulesets/dreamrules/rulebooks/dream-rulebook/editions',
    '/rulesets/dreamrules/faq/create',
    '/groups/create',
    '/groups/dreamers/edit',
    '/profiles/central/edit',
    '/profiles/central/delete',
    '/profiles/central/connect',
    '/media/topics',
    '/media/lucide',
  ])('delivers the browser shell explicitly at %s without rendering', async (pathname) => {
    const render = vi.fn();
    const fetch = vi.fn(async (request: Request) =>
      new URL(request.url).pathname === '/index.html' ? new Response('shell') : new Response(null, { status: 404 })
    );
    const response = await handleApplicationRequest(
      new Request(`https://dune.zone${pathname}`),
      { ...env, ASSETS: { fetch } as unknown as Fetcher },
      render
    );
    expect(await response?.text()).toBe('shell');
    expect(render).not.toHaveBeenCalled();
  });

  test.each([
    '/groups',
    '/missing',
    '/missing.svg',
    '/admin/missing',
    '/videos/missing',
    '/videos/watch/extra',
    '/auth/missing',
    '/profiles/central/missing',
    '/play',
    '/tutorial/welcome.webp',
    '/tutorial/create/create-a-faction.webp',
    '/tutorial/welcome/extra',
    '/tools/spice-deck.webp',
    '/factions/%',
  ])('leaves %s to its existing owner', async (pathname) => {
    const render = vi.fn();
    expect(await handleApplicationRequest(new Request(`https://dune.zone${pathname}`), env, render)).toBeNull();
    expect(render).not.toHaveBeenCalled();
  });

  test.each([
    '/videos',
    '/videos?category=play',
    '/videos/channels',
    '/videos/watch',
    '/videos/watch?v=teFtMnO17_s',
    '/videos/watch?v=2301234567',
  ])('renders the video page at %s on the server, so search can list it', async (pathname) => {
    const render = vi.fn(async () => new Response('rendered'));
    /* With assets present, a query the server render does not read would get the browser shell instead. */
    const ASSETS = { fetch: async () => new Response('shell') } as unknown as Fetcher;
    const response = await handleApplicationRequest(
      new Request(`https://dune.zone${pathname}`),
      { ...env, ASSETS },
      render
    );
    expect(await response?.text()).toBe('rendered');
    expect(response?.headers.get('X-Robots-Tag')).toBeNull();
  });

  test('preserves failure status, strips HEAD bodies and never dispatches mutations', async () => {
    const render = vi.fn(async () => new Response('missing', { status: 404 }));
    const request = new Request('https://dune.zone/factions/missing', { method: 'HEAD' });
    const response = await handleApplicationRequest(request, env, render);
    expect(response?.status).toBe(404);
    expect(await response?.text()).toBe('');
    expect(await handleApplicationRequest(new Request(request, { method: 'POST' }), env, render)).toBeNull();
    expect(render).toHaveBeenCalledTimes(1);
  });
});

describe('prerendered tool pages', () => {
  const page = '/tools/example-tool';
  /* A file without the build's placeholder nonce must never pass for a prerendered tool. */
  const shell = '<html><head><script>boot()</script></head></html>';
  const assets = {
    fetch: vi.fn(async () => new Response(shell, { headers: { 'Content-Type': 'text/html' } })),
  } as unknown as Fetcher;

  function withBuiltTool<T>(run: () => Promise<T>): Promise<T> {
    TOOL_PAGES.push(page);
    return run().finally(() => TOOL_PAGES.splice(TOOL_PAGES.indexOf(page), 1));
  }

  test.each([
    [`${page}/index.html`, `https://dune.zone${page}`],
    [`${page}/index%2Ehtml`, `https://dune.zone${page}`],
    [`${page}/index.html?seats=6`, `https://dune.zone${page}?seats=6`],
  ])("the file's own address %s redirects to the page", async (address, location) => {
    const response = await withBuiltTool(() =>
      handleApplicationRequest(new Request(`https://dune.zone${address}`), { ...env, ASSETS: assets }, vi.fn())
    );
    expect(response?.status).toBe(301);
    expect(response?.headers.get('Location')).toBe(location);
  });

  test('a query on the page gets the browser shell, which reads the settings itself', async () => {
    const render = vi.fn();
    const shellAssets = {
      fetch: vi.fn(async (request: Request) =>
        new URL(request.url).pathname === '/index.html' ? new Response('app shell') : new Response(shell)
      ),
    } as unknown as Fetcher;
    const response = await withBuiltTool(() =>
      handleApplicationRequest(new Request(`https://dune.zone${page}?seats=6`), { ...env, ASSETS: shellAssets }, render)
    );
    expect(render).not.toHaveBeenCalled();
    expect(await response?.text()).toBe('app shell');
  });

  test('another spelling of the page (a trailing slash) goes to the server render, which canonicalizes it', async () => {
    const render = vi.fn(async () => new Response('rendered'));
    const response = await withBuiltTool(() =>
      handleApplicationRequest(new Request(`https://dune.zone${page}/`), { ...env, ASSETS: assets }, render)
    );
    expect(render).toHaveBeenCalledOnce();
    expect(await response?.text()).toBe('rendered');
  });

  test('a missing prerendered file is rendered on the server, not answered with the app shell', async () => {
    const render = vi.fn(async () => new Response('rendered'));
    const response = await withBuiltTool(() =>
      handleApplicationRequest(new Request(`https://dune.zone${page}`), { ...env, ASSETS: assets }, render)
    );
    expect(render).toHaveBeenCalledOnce();
    expect(await response?.text()).toBe('rendered');
  });

  test('a tool not in this release is rendered on the server as before', async () => {
    const render = vi.fn(async () => new Response('rendered'));
    const response = await handleApplicationRequest(
      new Request('https://dune.zone/tools/faction-draft'),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).toHaveBeenCalledOnce();
    expect(await response?.text()).toBe('rendered');
  });
});

describe('prerendered homepage', () => {
  const built = `<html><head><script nonce="${PRERENDERED_PAGE_NONCE}">boot()</script></head><body>Home</body></html>`;
  const assets = {
    fetch: vi.fn(async (request: Request) =>
      new URL(request.url).pathname === PRERENDERED_HOMEPAGE_FILE
        ? new Response(built, { headers: { 'Content-Type': 'text/html' } })
        : new Response(null, { status: 404 })
    ),
  } as unknown as Fetcher;

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('is served from the build without a server render', async () => {
    /* Nonce replacement is Workers-only; the workerd runtime check covers it. */
    vi.stubGlobal(
      'HTMLRewriter',
      class {
        on() {
          return this;
        }
        transform(response: Response) {
          return response;
        }
      }
    );
    const render = vi.fn(async () => new Response('rendered'));
    const response = await handleApplicationRequest(
      new Request('https://dune.zone/'),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).not.toHaveBeenCalled();
    expect(response?.headers.get('X-Public-Renders')).toBe('0');
    const html = await response?.text();
    expect(html).toContain('Home');
  });

  test('with tracking parameters redirects to the plain homepage', async () => {
    const render = vi.fn(async () => new Response('rendered'));
    const response = await handleApplicationRequest(
      new Request('https://dune.zone/?utm_source=x'),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).not.toHaveBeenCalled();
    expect(response?.status).toBe(301);
    expect(response?.headers.get('Location')).toBe('https://dune.zone/');
  });
});

describe('query strings', () => {
  const shellAssets = () => {
    const fetch = vi.fn(async (request: Request) =>
      new URL(request.url).pathname === '/index.html' ? new Response('shell') : new Response(null, { status: 404 })
    );
    return { fetch, assets: { fetch } as unknown as Fetcher };
  };

  test.each([
    '/factions?page=2',
    '/factions/?page=48',
    '/rulesets?page=3',
    '/profiles?page=2',
    '/assets/token-disc?page=2',
    '/rulesets/dreamrules/faq?page=2',
    '/profiles/central?askedPage=2&answeredPage=3',
    '/rulesets/dreamrules/rulebooks/dream-rulebook?edition=2',
    '/rulesets/dreamrules/rulebooks/dream-rulebook?loc=cDMtcXVvdGU&edition=1',
    '/Factions?page=2',
  ])('%s is rendered on the server, since the render reads its parameters', async (address) => {
    const { assets } = shellAssets();
    const render = vi.fn(async () => new Response('rendered'));
    const response = await handleApplicationRequest(
      new Request(`https://dune.zone${address}`),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).toHaveBeenCalledOnce();
    expect(await response?.text()).toBe('rendered');
  });

  test.each([
    '/?anything=1',
    '/factions?q=atreides',
    '/factions?owner=central&sort=newest',
    '/factions?page=02',
    '/factions?page=0',
    '/factions?page=2&page=3',
    '/factions?page=2&junk=1',
    '/factions/atreides?copies=once',
    '/assets/card-treachery/lasgun?copies=once',
    '/rulesets/dreamrules?notice=deleted',
    '/rulesets/dreamrules/faq?q=storm',
    '/faq?q=storm',
    '/profiles/central?page=2',
    '/tutorial/welcome?step=3',
    '/glossary?x=1',
    '/factions?page=10000',
    '/rulesets/dreamrules/rulebooks/dream-rulebook?edition=9007199254740991',
    '/rulesets/dreamrules/rulebooks/dream-rulebook?loc=not+a+locator',
    `/rulesets/dreamrules/rulebooks/dream-rulebook?loc=${'a'.repeat(4097)}`,
  ])('%s gets the browser shell, with no server render', async (address) => {
    const { assets, fetch } = shellAssets();
    const render = vi.fn();
    const response = await handleApplicationRequest(
      new Request(`https://dune.zone${address}`),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).not.toHaveBeenCalled();
    expect(await response?.text()).toBe('shell');
    expect(new URL(fetch.mock.calls[0]![0].url).pathname).toBe('/index.html');
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
  });

  test('HEAD on a search gets the shell from Static Assets, with no server render', async () => {
    const { assets, fetch } = shellAssets();
    const render = vi.fn();
    await handleApplicationRequest(
      new Request('https://dune.zone/factions?q=storm', { method: 'HEAD' }),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).not.toHaveBeenCalled();
    expect(fetch.mock.calls[0]![0].method).toBe('HEAD');
  });

  test.each([
    ['/factions/atreides?srsltid=abc', 'https://dune.zone/factions/atreides'],
    ['/factions/atreides?utm_source=discord&fbclid=abc', 'https://dune.zone/factions/atreides'],
    ['/factions?page=2&utm_medium=mail', 'https://dune.zone/factions?page=2'],
    ['/factions?q=storm&gclid=1', 'https://dune.zone/factions?q=storm'],
  ])('%s drops its tracking parameters with a redirect', async (address, location) => {
    const render = vi.fn();
    const response = await handleApplicationRequest(new Request(`https://dune.zone${address}`), env, render);
    expect(render).not.toHaveBeenCalled();
    expect(response?.status).toBe(301);
    expect(response?.headers.get('Location')).toBe(location);
  });
});

describe('the workers.dev address', () => {
  test.each(['/factions', '/factions/atreides?x=1', '/factions/create', '/'])(
    'sends %s to the site instead of rendering it',
    async (address) => {
      const render = vi.fn();
      const response = await handleApplicationRequest(
        new Request(`https://faction-sheet-asset-publisher.example.workers.dev${address}`),
        env,
        render
      );
      expect(render).not.toHaveBeenCalled();
      expect(response?.status).toBe(301);
      expect(response?.headers.get('Location')).toBe(`https://dune.zone${address}`);
    }
  );

  test.each(['/play', '/play/create', '/play/sandy-worm-42?seat=2'])(
    'sends Play page %s to the site too, for GET and HEAD',
    async (address) => {
      for (const method of ['GET', 'HEAD']) {
        const response = await handleApplicationRequest(
          new Request(`https://faction-sheet-asset-publisher.example.workers.dev${address}`, { method }),
          env,
          vi.fn()
        );
        expect(response?.status).toBe(301);
        expect(response?.headers.get('Location')).toBe(`https://dune.zone${address}`);
      }
    }
  );

  test('leaves the capture pages and other paths to their owners', async () => {
    const render = vi.fn();
    expect(
      await handleApplicationRequest(
        new Request('https://faction-sheet-asset-publisher.example.workers.dev/__asset-publisher/health'),
        env,
        render
      )
    ).toBeNull();
    expect(
      await handleApplicationRequest(
        new Request('https://faction-sheet-asset-publisher.example.workers.dev/play/lobby.webp'),
        env,
        render
      )
    ).toBeNull();
  });
});

describe('missing pages', () => {
  function memoryCache() {
    const stored = new Map<string, Response>();
    return {
      stored,
      cache: {
        release: 'release-a',
        storage: {
          match: vi.fn(async (key: Request) => stored.get(key.url)?.clone()),
          put: vi.fn(async (key: Request, response: Response) => {
            stored.set(key.url, response);
          }),
          delete: vi.fn(async () => true),
        },
      },
    };
  }

  test('a 404 is kept for a minute, so a refresh does not render again', async () => {
    const { cache, stored } = memoryCache();
    const render = vi.fn(async () => new Response('missing', { status: 404 }));
    const first = await handleApplicationRequest(new Request('https://dune.zone/factions/missing'), env, render, cache);
    expect(first?.status).toBe(404);
    expect([...stored.values()][0]?.headers.get('Cache-Control')).toBe('public, max-age=60');
    const second = await handleApplicationRequest(
      new Request('https://dune.zone/factions/missing'),
      env,
      render,
      cache
    );
    expect(second?.status).toBe(404);
    expect(await second?.text()).toBe('missing');
    expect(render).toHaveBeenCalledOnce();
  });

  test('a found page keeps its five minutes and a failure is not kept', async () => {
    const { cache, stored } = memoryCache();
    await handleApplicationRequest(
      new Request('https://dune.zone/factions/found'),
      env,
      async () => new Response('found'),
      cache
    );
    expect([...stored.values()][0]?.headers.get('Cache-Control')).toBe('public, max-age=300');
    const failing = vi.fn(async () => new Response('broken', { status: 500 }));
    await handleApplicationRequest(new Request('https://dune.zone/factions/broken'), env, failing, cache);
    await handleApplicationRequest(new Request('https://dune.zone/factions/broken'), env, failing, cache);
    expect(failing).toHaveBeenCalledTimes(2);
  });
});

test('a static page file address redirects to its page, whichever page it is', async () => {
  const response = await handleApplicationRequest(
    new Request('https://dune.zone/blog/why-dune/index.html'),
    env,
    vi.fn()
  );
  expect(response?.status).toBe(301);
  expect(response?.headers.get('Location')).toBe('https://dune.zone/blog/why-dune');
});

test.each(STATIC_PAGES)('the static page %s is a public page the Worker dispatches', async (page) => {
  expect(page).toBe(page.toLowerCase());
  expect(page).not.toMatch(/\/$|\./);
  const response = await handleApplicationRequest(new Request(`https://dune.zone${page}/index.html`), env, vi.fn());
  expect(response?.headers.get('Location')).toBe(`https://dune.zone${page}`);
});

test('an encoded query in a file address is not turned into a redirect query', async () => {
  const render = vi.fn(async () => new Response('rendered'));
  const response = await handleApplicationRequest(new Request('https://dune.zone/tools/a%3Fb/index.html'), env, render);
  expect(response?.status).not.toBe(301);
});

test('a page with stored data has no build file and is rendered on the server', async () => {
  const assets = { fetch: vi.fn(async () => new Response('missing', { status: 404 })) } as unknown as Fetcher;
  const render = vi.fn(async () => new Response('rendered'));
  const response = await handleApplicationRequest(
    new Request('https://dune.zone/rulesets/dream'),
    { ...env, ASSETS: assets },
    render
  );
  expect(render).toHaveBeenCalledOnce();
  expect(await response?.text()).toBe('rendered');
});
