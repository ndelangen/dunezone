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

  test.each([`${page}/`, `${page}?seats=6`])(
    'another spelling of the page (%s) goes to the server render, which canonicalizes it',
    async (address) => {
      const render = vi.fn(async () => new Response('rendered'));
      const response = await withBuiltTool(() =>
        handleApplicationRequest(new Request(`https://dune.zone${address}`), { ...env, ASSETS: assets }, render)
      );
      expect(render).toHaveBeenCalledOnce();
      expect(await response?.text()).toBe('rendered');
    }
  );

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

  test('with a query goes to the server render', async () => {
    const render = vi.fn(async () => new Response('rendered'));
    const response = await handleApplicationRequest(
      new Request('https://dune.zone/?utm_source=x'),
      { ...env, ASSETS: assets },
      render
    );
    expect(render).toHaveBeenCalledOnce();
    expect(await response?.text()).toBe('rendered');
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
