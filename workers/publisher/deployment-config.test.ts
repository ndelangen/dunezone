import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, test } from 'vite-plus/test';

import { MEDIA_PUBLIC_PAGES, RECORDLESS_PUBLIC_PAGES } from '../../src/shared/recordlessPublicPages';
import { STATIC_PAGES } from '../../src/shared/staticPages';

const config = JSON.parse(
  readFileSync(path.resolve(process.cwd(), 'workers/publisher/wrangler.jsonc'), 'utf8')
) as Record<string, unknown>;

describe('scheduled production deployment shape', () => {
  test('retains application diagnostics and platform issue detection without automatic request logs', () => {
    expect(config.observability).toEqual({
      enabled: true,
      head_sampling_rate: 1,
      logs: { enabled: true, invocation_logs: false },
      issues: { enabled: true },
    });
  });

  test('keeps exactly one five-minute cron and no Renderer choice in Worker vars', () => {
    expect(config.triggers).toEqual({ crons: ['*/5 * * * *'] });
    expect(config.vars).toMatchObject({
      PUBLIC_BASE_URL: 'https://dune.zone',
      CAPTURE_BASE_URL: 'https://faction-sheet-asset-publisher.ndelangen.workers.dev',
      CONVEX_EXECUTOR_BASE_URL: 'https://exuberant-finch-263.eu-west-1.convex.site/asset-publishing/executor',
      GIT_SHA: 'development',
      WORK_WINDOW_MS: '240000',
    });
    expect(config.vars).not.toHaveProperty('SUPPORTED_RENDERER_VERSION');
    expect(config.workers_dev).toBe(true);
    expect(config.preview_urls).toBe(false);
    expect(config.routes).toEqual([{ pattern: 'dune.zone', custom_domain: true }]);
  });

  test('removes queue-era bindings and keeps the cron CPU cap explicit', () => {
    expect(config).not.toHaveProperty('queues');
    expect(config.limits).toEqual({ cpu_ms: 30_000 });
    expect(config).not.toHaveProperty('d1_databases');
    expect(config).not.toHaveProperty('kv_namespaces');
    expect(config).not.toHaveProperty('durable_objects');
    expect(config).not.toHaveProperty('migrations');
  });

  test('keeps the four R2 bindings, one per audience', () => {
    expect(config.r2_buckets).toEqual([
      {
        binding: 'ASSET_BUCKET',
        bucket_name: 'tanstack-start-faction-sheet-assets',
      },
      {
        binding: 'USER_IMAGE_BUCKET',
        bucket_name: 'dunezone-user-images',
      },
      {
        binding: 'MEDIA_SOURCE_BUCKET',
        bucket_name: 'dunezone-media-src',
      },
      {
        binding: 'MEDIA_BUCKET',
        bucket_name: 'dunezone-media',
      },
      {
        binding: 'MEDIA_RELEASES_BUCKET',
        bucket_name: 'dunezone-media-releases',
      },
    ]);
  });

  test('loads the shared renderer stylesheet and font files as Worker modules', () => {
    expect(config.rules).toEqual([
      { type: 'Text', globs: ['**/*.css'], fallthrough: true },
      { type: 'Data', globs: ['**/*.woff2', '**/*.woff'], fallthrough: true },
    ]);
    expect(config.alias).toEqual({
      'rulebook-html-renderer-runtime': './runtime-generated/rulebook-html-renderer.mjs',
      'application-ssr-runtime': '../../dist/server/server.js',
    });
  });

  test('declares the executor and media upload secrets', () => {
    expect(config.secrets).toEqual({
      required: ['ASSET_PUBLISHER_EXECUTOR_SECRET', 'MEDIA_PUBLISH_TOKEN', 'MEDIA_UPLOAD_TOKEN'],
    });
  });

  test('binds the private game Worker without owning its Durable Objects', () => {
    expect(config.services).toEqual([{ binding: 'GAME_SERVICE', service: 'dunezone-game' }]);
  });

  test('bounds unauthenticated game ingress before a Durable Object can be resolved', () => {
    expect(config.ratelimits).toEqual([
      {
        name: 'PLAY_INGRESS_RATE_LIMIT',
        namespace_id: '10960001',
        simple: { limit: 120, period: 10 },
      },
      { name: 'BIDDING_CREATION_RATE_LIMIT', namespace_id: '28350001', simple: { limit: 6, period: 60 } },
      { name: 'SOCIAL_RENDER_RATE_LIMIT', namespace_id: '17190001', simple: { limit: 20, period: 10 } },
    ]);
  });

  test('binds exact Worker version metadata for telemetry identity', () => {
    expect(config.version_metadata).toEqual({ binding: 'CF_VERSION_METADATA' });
  });

  test('keeps the work-window and PDF bounds explicit', () => {
    expect(config.vars).toMatchObject({
      WORK_WINDOW_MS: '240000',
      PDF_MAX_BYTES: '8000000',
      BROWSER_CAPTURE_TIMEOUT_MS: '45000',
      BROWSER_CLEANUP_GRACE_MS: '15000',
    });
    expect(JSON.stringify(config.vars)).not.toContain('EXECUTOR_MAX_ITEMS');
    expect(JSON.stringify(config.vars)).not.toMatch(/R2_(?:STORAGE|ESTIMATED|INVENTORY|UNACCOUNTED)/);
  });

  test('sends every record-less public page and its descendants to the Worker', () => {
    const routes = (config.assets as { run_worker_first?: string[] }).run_worker_first;
    for (const page of RECORDLESS_PUBLIC_PAGES) {
      expect(routes).toEqual(expect.arrayContaining([page, `${page}/*`]));
    }
  });

  test('sends every static page to the Worker, so its build file is never served raw', () => {
    const routes = (config.assets as { run_worker_first?: string[] }).run_worker_first;
    for (const page of STATIC_PAGES) {
      const file = `${page}/index.html`;
      const covered = routes?.some((route) => route.endsWith('/*') && file.startsWith(route.slice(0, -1)));
      expect(covered, page).toBe(true);
    }
  });

  test('sends the media overview and its game galleries to the Worker', () => {
    const routes = (config.assets as { run_worker_first?: string[] }).run_worker_first;
    for (const page of MEDIA_PUBLIC_PAGES) {
      const covered = routes?.some(
        (route) => route === page || (route.endsWith('/*') && page.startsWith(route.slice(0, -1)))
      );
      expect(covered, page).toBe(true);
    }
  });

  test('keeps assets first except for the reviewed Worker-owned entry paths', () => {
    expect(config.assets).toMatchObject({
      directory: './dist',
      binding: 'ASSETS',
      html_handling: 'none',
      not_found_handling: 'none',
    });
    expect((config.assets as { run_worker_first?: string[] }).run_worker_first).toEqual([
      '/',
      '/auth/signin',
      '/auth/signin/*',
      '/auth/callback',
      '/auth/callback/*',
      '/__asset-publisher',
      '/__asset-publisher/*',
      '/social',
      '/social/*',
      '/published',
      '/published/*',
      '/publisher-capture',
      '/publisher-capture.html',
      '/publisher-capture/*',
      '/user-images',
      '/user-images/*',
      '/__user-images',
      '/__user-images/*',
      '/__media',
      '/__media/*',
      '/m',
      '/m/*',
      '/image',
      '/image/*',
      '/web',
      '/web/*',
      '/vector/logo/*',
      '/__play',
      '/__play/*',
      '/play',
      '/play/*',
      '/sitemap*',
      '/data/arrakis-board/*',
      '/api/tts/*',
      '/factions',
      '/factions/*',
      '/rulesets',
      '/rulesets/*',
      '/profiles',
      '/profiles/*',
      '/groups/*',
      '/assets',
      '/assets/*',
      '/glossary',
      '/glossary/*',
      '/contributing',
      '/contributing/*',
      '/faq',
      '/faq/*',
      '/future-plans',
      '/future-plans/*',
      '/tools',
      '/tools/*',
      '/privacy',
      '/privacy/*',
      '/changelog',
      '/changelog/*',
      '/videos',
      '/videos/*',
      '/blog',
      '/blog/*',
      '/create',
      '/create/*',
      '/tutorial',
      '/tutorial/*',
      '/media',
      '/media/*',
      '/public/*',
    ]);
  });
});
