import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test, vi } from 'vite-plus/test';

import { SEEDED_FACTION_TOKENS, seededTokenFixture } from '../../.storybook/seededFactionTokens';
import worker, { isMediaPath } from './index';

const config = JSON.parse(
  readFileSync(path.resolve(process.cwd(), 'workers/storybook/wrangler.jsonc'), 'utf8')
) as Record<string, unknown>;

describe('public Storybook deployment', () => {
  test('owns only the isolated Storybook hostname, plus workers.dev Previews for pull requests', () => {
    expect(config.name).toBe('dune-zone-storybook');
    expect(config.routes).toEqual([{ pattern: 'storybook.dune.zone', custom_domain: true }]);
    expect(config.workers_dev).toBe(false);
    /* Each pull request's Storybook is the Preview pr-<number> at pr-<number>-dune-zone-storybook.<account>.workers.dev (visual-review.yml). */
    expect(config.preview_urls).toBe(true);
    expect(config.previews).toEqual({});
  });

  test('is a secret-free Static Assets deployment whose code only forwards rasters', () => {
    expect(config.main).toBe('./index.ts');
    expect(config).not.toHaveProperty('vars');
    expect(config).not.toHaveProperty('secrets');
    expect(config).not.toHaveProperty('r2_buckets');
    expect(config).not.toHaveProperty('services');
    expect(config).not.toHaveProperty('browser');
    expect(config).not.toHaveProperty('images');
    expect(config.assets).toEqual({
      directory: '../../storybook-static',
      binding: 'ASSETS',
      html_handling: 'none',
      not_found_handling: '404-page',
      run_worker_first: [
        '/m/*',
        '/image/*',
        '/web/*',
        '/published/*',
        '!/published/boards/*',
        '!/published/round-tokens/00000000000000000000*',
        '!/published/pointer-tokens/00000000000000000000*',
        '!/published/faction-tokens/0000000000000000000*',
      ],
    });
  });

  test('leaves out of the upload exactly the prefixes the Worker forwards', () => {
    const ignored = readFileSync(path.resolve(process.cwd(), '.storybook/static/.assetsignore'), 'utf8')
      .split('\n')
      .filter((line) => line && !line.startsWith('#'));
    expect(ignored).toEqual(['/m', '/image', '/web']);
  });

  test('forwards only raster prefixes to the application origin', async () => {
    const assets = { fetch: vi.fn(async () => new Response('asset')) };
    const upstream = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('raster'));
    try {
      expect(isMediaPath('/m/a.b.jpg')).toBe(true);
      expect(isMediaPath('/image/texture/054.jpg')).toBe(true);
      expect(isMediaPath('/web/logo.svg')).toBe(true);
      expect(isMediaPath('/published/assets/a.webp')).toBe(true);
      expect(isMediaPath('/published/boards/b/board.jpg')).toBe(false);
      expect(isMediaPath('/published/round-tokens/00000000000000000000010063assets/token.jpg')).toBe(false);
      expect(isMediaPath('/published/round-tokens/ns7ccz318tqavsz7nkfv5hq4gh8gnn7h/token.jpg')).toBe(true);
      expect(isMediaPath('/published/pointer-tokens/00000000000000000000010063assets/token.jpg')).toBe(false);
      expect(isMediaPath('/published/pointer-tokens/ns70y1ghbeqpcbnncy5j19hqcn8gc85p/token.jpg')).toBe(true);
      expect(isMediaPath('/published/faction-tokens/000000000000000000010007factions/token.jpg')).toBe(false);
      expect(isMediaPath('/published/faction-tokens/ns70y1ghbeqpcbnncy5j19hqcn8gc85p/token.jpg')).toBe(true);
      expect(isMediaPath('/iframe.html')).toBe(false);
      expect(isMediaPath('/media/x')).toBe(false);

      await worker.fetch(new Request('https://storybook.dune.zone/image/texture/054.jpg?v=1'), { ASSETS: assets });
      expect(upstream).toHaveBeenCalledWith('https://dune.zone/image/texture/054.jpg?v=1', { method: 'GET' });

      expect(
        await (await worker.fetch(new Request('https://storybook.dune.zone/index.json'), { ASSETS: assets })).text()
      ).toBe('asset');
      const put = await worker.fetch(new Request('https://storybook.dune.zone/m/x', { method: 'PUT', body: 'x' }), {
        ASSETS: assets,
      });
      expect(put.status).toBe(405);
      expect(upstream).toHaveBeenCalledTimes(1);
    } finally {
      upstream.mockRestore();
    }
  });

  test('retries a raster once when the connection drops', async () => {
    const assets = { fetch: vi.fn(async () => new Response('asset')) };
    const upstream = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Network connection lost.'))
      .mockResolvedValueOnce(new Response('raster'));
    try {
      const response = await worker.fetch(new Request('https://storybook.dune.zone/m/a.b.jpg'), { ASSETS: assets });
      expect(await response.text()).toBe('raster');
      expect(upstream).toHaveBeenCalledTimes(2);
    } finally {
      upstream.mockRestore();
    }
  });
});

test('the static Storybook answers each seeded faction with its own token, ahead of the catch-all', () => {
  const redirects = readFileSync(path.resolve(process.cwd(), '.storybook/static/_redirects'), 'utf8').split('\n');
  const catchAll = redirects.findIndex((line) => line.startsWith('/published/faction-tokens/:id/'));
  for (const [id, slug] of Object.entries(SEEDED_FACTION_TOKENS)) {
    const line = redirects.indexOf(`/published/faction-tokens/${id}/token.jpg ${seededTokenFixture(slug)} 200`);
    expect(line).toBeGreaterThanOrEqual(0);
    expect(line).toBeLessThan(catchAll);
  }
});
