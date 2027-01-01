import { z } from 'zod';

import { LISTED_BLOG_POST_PAGES } from '../../src/shared/blogPostSlugs';
import {
  PUBLIC_SITE_ORIGIN,
  SITEMAP_ASSET_COLLECTIONS,
  SITEMAP_COLLECTIONS,
  sitemapPageSchema,
} from '../../src/shared/publicDiscovery';
import type { SitemapArgs, SitemapPage } from '../../src/shared/publicDiscovery';
import {
  TUTORIAL_PAGES,
  MEDIA_PUBLIC_PAGES,
  RECORDLESS_PUBLIC_PAGES,
  TOOL_PAGES,
} from '../../src/shared/recordlessPublicPages';
import { VIDEO_LANDING_PAGES } from '../../src/shared/videos/videoPages';
import { readBoundedJson, runWithDeadline } from './http';
import { publicCachedResponse, PUBLIC_CACHE_SECONDS } from './public-cache';
import type { PublicCache } from './public-cache';

const MAX_URLS = 50_000;
const MAX_BYTES = 8_000_000;
const MAX_BATCHES = 500;
const envelope = z.object({ status: z.literal('success'), value: sitemapPageSchema });
type LoadPage = (args: SitemapArgs, signal: AbortSignal) => Promise<SitemapPage>;

function escapeXml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]!
  );
}

function location(pathname: string): string {
  return `<loc>${escapeXml(new URL(pathname, PUBLIC_SITE_ORIGIN).href)}</loc>`;
}

function document(kind: 'sitemapindex' | 'urlset', contents: string): string {
  /* Google's image extension lets a page name the generated images it shows, which its HTML alone may not reveal before scripts run. */
  const images = kind === 'urlset' ? ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"' : '';
  return `<?xml version="1.0" encoding="UTF-8"?>\n<${kind} xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${images}>${contents}</${kind}>\n`;
}

function loadFromConvex(env: Pick<Env, 'CONVEX_CLOUD_BASE_URL'>): LoadPage {
  return async (args, signal) => {
    const response = await fetch(new URL('/api/query', env.CONVEX_CLOUD_BASE_URL), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: 'publicSitemap:page', args, format: 'json' }),
      signal,
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error('Sitemap query failed');
    }
    return envelope.parse(await readBoundedJson(response, 1_000_000, signal)).value;
  };
}

function urlElement(entry: SitemapPage['entries'][number]): string {
  const image = entry.image
    ? `<image:image><image:loc>${escapeXml(new URL(entry.image, PUBLIC_SITE_ORIGIN).href)}</image:loc></image:image>`
    : '';
  return `<url>${location(entry.pathname)}${entry.lastmod ? `<lastmod>${escapeXml(entry.lastmod)}</lastmod>` : ''}${image}</url>`;
}

function assertCapacity(count: number, bytes: number): void {
  if (count > MAX_URLS || bytes > MAX_BYTES) {
    throw new Error('Sitemap capacity exceeded');
  }
}

async function collectionXml(collection: string, load: LoadPage, signal: AbortSignal): Promise<Response> {
  const entries: string[] = [];
  const encoder = new TextEncoder();
  let bytes = 0;
  let count = 0;
  let cursor: string | null = null;
  for (let batch = 0; batch < MAX_BATCHES; batch += 1) {
    const page = await load({ collection, cursor }, signal);
    const xml = page.entries.map(urlElement).join('');
    count += page.entries.length;
    bytes += encoder.encode(xml).byteLength;
    assertCapacity(count, bytes);
    entries.push(xml);
    if (page.cursor === null) {
      return xmlResponse(document('urlset', entries.join('')), batch + 1);
    }
    if (page.cursor === cursor) {
      throw new Error('Sitemap pagination did not advance');
    }
    cursor = page.cursor;
  }
  throw new Error('Sitemap batch limit exceeded');
}

function xmlResponse(body: string, queries = 0): Response {
  return new Response(body, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff',
      'X-Public-Metadata-Queries': String(queries),
    },
  });
}

/** Each collection has its own cache and bounded scan, independent of catalogue page requests. */
export async function handlePublicDiscovery(
  request: Request,
  env: Pick<Env, 'CONVEX_CLOUD_BASE_URL'>,
  cache?: PublicCache,
  load: LoadPage = loadFromConvex(env)
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith('/sitemap')) {
    return null;
  }
  const headers = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' };
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response(null, { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }
  const collection = /^\/sitemap-(.+)\.xml$/.exec(url.pathname)?.[1];
  if (url.pathname !== '/sitemap.xml' && collection !== 'pages' && !SITEMAP_COLLECTIONS.includes(collection ?? '')) {
    return new Response(null, { status: 404, headers });
  }
  /* Tracking parameters and visitor credentials do not change discovery. */
  url.search = '';
  const response = await publicCachedResponse(
    cache,
    url,
    'sitemap',
    async () => {
      if (url.pathname === '/sitemap.xml') {
        return xmlResponse(
          document(
            'sitemapindex',
            ['pages', ...SITEMAP_COLLECTIONS]
              .map((name) => `<sitemap>${location(`/sitemap-${name}.xml`)}</sitemap>`)
              .join('')
          )
        );
      }
      if (collection === 'pages') {
        return xmlResponse(
          document(
            'urlset',
            [
              '/',
              '/factions',
              '/rulesets',
              '/faq',
              '/profiles',
              '/assets',
              ...SITEMAP_ASSET_COLLECTIONS.map((type) => `/assets/${type}`),
              ...RECORDLESS_PUBLIC_PAGES,
              ...TUTORIAL_PAGES,
              ...TOOL_PAGES,
              ...LISTED_BLOG_POST_PAGES,
              ...MEDIA_PUBLIC_PAGES,
              ...VIDEO_LANDING_PAGES,
            ]
              .map((path) => `<url>${location(path)}</url>`)
              .join('')
          )
        );
      }
      try {
        return await runWithDeadline(
          Date.now() + 30_000,
          async (signal) => await collectionXml(collection!, load, signal)
        );
      } catch {
        /* Never publish a truncated sitemap or log document contents and cursors. */
        console.error(JSON.stringify({ event: 'public_sitemap_failed' }));
        return new Response('Sitemap temporarily unavailable', {
          status: 503,
          headers: { ...headers, 'Retry-After': '300' },
        });
      }
    },
    () => PUBLIC_CACHE_SECONDS.html
  );
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
