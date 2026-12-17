import { describe, expect, test } from 'vite-plus/test';

import { handleBundleAssetRequest } from './bundle-assets';

const ORIGIN = 'https://dune.zone';

function assets(response: Response) {
  const requests: string[] = [];
  const conditionals: (string | null)[] = [];
  return {
    requests,
    conditionals,
    fetch: async (input: RequestInfo | URL) => {
      const request = new Request(input);
      requests.push(request.url);
      conditionals.push(request.headers.get('If-None-Match'));
      return response.clone();
    },
  } as unknown as Fetcher & { requests: string[]; conditionals: (string | null)[] };
}

async function get(path: string, fetcher: Fetcher) {
  const request = new Request(`${ORIGIN}${path}`);
  return handleBundleAssetRequest(request, new URL(request.url), fetcher);
}

describe('hashed bundle files', () => {
  test('leaves every other path to the rest of the Worker', async () => {
    const fetcher = assets(new Response('x'));
    expect(await get('/play', fetcher)).toBeUndefined();
    expect(await get('/publicity', fetcher)).toBeUndefined();
    expect(fetcher.requests).toEqual([]);
  });

  test('delivers a stored chunk under the year-long immutable header', async () => {
    const fetcher = assets(
      new Response('export {}', { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'max-age=0' } })
    );
    const response = await get('/public/useLocation-BSsE2IVh.js', fetcher);
    expect(response?.status).toBe(200);
    expect(response?.headers.get('Content-Type')).toBe('text/javascript');
    expect(response?.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await response?.text()).toBe('export {}');
  });

  test.each([
    'startup-C2ebsgHi.css',
    'lato_latin_400_normal-BP2wSCML.woff',
    'caladea_latin_400_italic-LV4kG-PE.woff2',
    'band_poster-aBjh2OiY.jpg?v=2',
    'band-0zXUE95F.mp4',
  ])('keeps %s available for rendering and out of search', async (file) => {
    const response = await get(`/public/${file}`, assets(new Response('bytes')));
    expect(response?.status).toBe(200);
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await response?.text()).toBe('bytes');
  });

  test.each(['card-abcdef.jpg', 'storm_marker-BCqd0ytm.webp', 'tutorial-abcdef.mp4'])(
    'leaves %s eligible for search',
    async (file) => {
      const response = await get(`/public/${file}`, assets(new Response('bytes')));
      expect(response?.status).toBe(200);
      expect(response?.headers.get('X-Robots-Tag')).toBeNull();
    }
  );

  test('keeps the header loop out of search on byte ranges', async () => {
    const fetcher = assets(new Response('abc', { status: 206, headers: { 'Content-Range': 'bytes 0-2/8' } }));
    const request = new Request(`${ORIGIN}/public/band-0zXUE95F.mp4`, { headers: { Range: 'bytes=0-2' } });
    const response = await handleBundleAssetRequest(request, new URL(request.url), fetcher);
    expect(response?.status).toBe(206);
    expect(response?.headers.get('Content-Range')).toBe('bytes 0-2/8');
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(await response?.text()).toBe('abc');
  });

  test('turns the single-page fallback for a missing chunk into an uncacheable 404', async () => {
    const fetcher = assets(
      new Response('<!doctype html><html></html>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } })
    );
    const response = await get('/public/useLocation-OLDHASH0.js', fetcher);
    expect(response?.status).toBe(404);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(response?.headers.get('Content-Type')).not.toContain('text/html');
  });

  test('grants WASM only to the stored bidding voice worker', async () => {
    const policy = "default-src 'self'; script-src 'self'";
    const fetcher = assets(
      new Response('export {}', { headers: { 'Content-Type': 'text/javascript', 'Content-Security-Policy': policy } })
    );
    const worker = await get('/public/biddingVoice_worker-abcdef.js', fetcher);
    expect(worker?.headers.get('Content-Security-Policy')).toBe(
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; object-src 'none'"
    );
    const ordinary = await get('/public/route-abcdef.js', fetcher);
    expect(ordinary?.headers.get('Content-Security-Policy')).toBe(policy);
    const similar = await get('/public/biddingVoice_worker-abcdef.js/other', fetcher);
    expect(similar?.headers.get('Content-Security-Policy')).toBe(policy);
  });

  test('never stores a failed asset read', async () => {
    const response = await get('/public/glossary-CMtIjJrP.js', assets(new Response('bad gateway', { status: 502 })));
    expect(response?.status).toBe(404);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
  });

  test('answers a revalidation of a stored chunk from its own ETag', async () => {
    const fetcher = assets(
      new Response('export {}', { headers: { 'Content-Type': 'text/javascript', ETag: '"chunk"' } })
    );
    const request = new Request(`${ORIGIN}/public/Tabs-abc.js`, { headers: { 'If-None-Match': 'W/"chunk"' } });
    const response = await handleBundleAssetRequest(request, new URL(request.url), fetcher);
    expect(response?.status).toBe(304);
    expect(response?.headers.get('Cache-Control')).toBe('public, max-age=31536000, immutable');
    expect(response?.headers.get('X-Robots-Tag')).toBe('noindex');
    expect(fetcher.conditionals).toEqual([null]);
  });

  test('never confirms HTML a browser kept at a missing chunk address', async () => {
    /* The binding would compare the conditional against the fallback document and answer 304; it never sees one. */
    const fetcher = assets(
      new Response('<!doctype html><html></html>', {
        headers: { 'Content-Type': 'text/html; charset=utf-8', ETag: '"index"' },
      })
    );
    const request = new Request(`${ORIGIN}/public/useLocation-OLDHASH0.js`, {
      headers: { 'If-None-Match': '"index"' },
    });
    const response = await handleBundleAssetRequest(request, new URL(request.url), fetcher);
    expect(response?.status).toBe(404);
    expect(response?.headers.get('Cache-Control')).toBe('no-store');
    expect(fetcher.conditionals).toEqual([null]);
  });
});
