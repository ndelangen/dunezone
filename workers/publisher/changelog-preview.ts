import { RELEASES, releaseCardPath } from '../../src/shared/changelog/releases';
import type { Release } from '../../src/shared/changelog/releases';
import { publicCachedResponse, PUBLIC_CACHE_SECONDS } from './public-cache';
import type { PublicCache } from './public-cache';
import { releaseRenderSlot, takeRenderSlot } from './render-slots';

/*
 * The What's new page's link-preview picture (Norbert's pick, 2026-12-12): one card per release, at
 * `/social/changelog/<date>-<revision>.png`, drawn from the changelog bundled with the worker. The page points at the
 * newest release's address, and a release's words are part of it, so chat apps fetch every release and correction afresh.
 */

const RELEASE_IMAGE = /^\/social\/changelog\/(\d{4}-\d{2}-\d{2})-[0-9a-f]{8}\.png$/;
/* A desert that does not arrive in time leaves the card on its plain ground. */
const ARTWORK_DEADLINE_MS = 3000;

type ChangelogEnv = {
  ASSETS?: Pick<Fetcher, 'fetch'>;
  SOCIAL_RENDER_RATE_LIMIT?: Pick<RateLimit, 'limit'>;
};

type RenderRelease = (release: Release, desert: ArrayBuffer | null) => Promise<Uint8Array>;

async function render(...args: Parameters<RenderRelease>) {
  const { renderReleaseCard } = await import('./changelog-renderer');
  return renderReleaseCard(...args);
}

/** The desert's bytes, or null once the deadline passes; the late read is aborted too, rather than left running. */
async function desertBytes(assets: ChangelogEnv['ASSETS'], origin: string): Promise<ArrayBuffer | null> {
  if (!assets) {
    return null;
  }
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, ARTWORK_DEADLINE_MS);
  });
  const read = (async () => {
    try {
      const response = await assets.fetch(
        new Request(new URL('/video/band-poster.jpg', origin), { signal: controller.signal })
      );
      return response.ok ? await response.arrayBuffer() : (await response.body?.cancel(), null);
    } catch {
      return null;
    }
  })();
  return Promise.race([read, late]).finally(() => clearTimeout(timer));
}

/**
 * `/social/changelog/<date>-<revision>.png`: that release's card.
 * An earlier revision leads to the release's current card, and an address naming no release to the newest one's.
 */
export async function handleChangelogImageRequest(
  request: Request,
  env: ChangelogEnv,
  cache?: PublicCache,
  renderer: RenderRelease = render,
  releases: readonly Release[] = RELEASES
): Promise<Response | null> {
  const url = new URL(request.url);
  const match = RELEASE_IMAGE.exec(url.pathname);
  if (!match) {
    return null;
  }
  const headers = { 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
  }
  const release = releases.find((entry) => entry.date === match[1]) ?? releases[0];
  if (!release) {
    return new Response('Not found', { status: 404, headers });
  }
  if (releaseCardPath(release) !== url.pathname) {
    return Response.redirect(new URL(releaseCardPath(release), url.origin).href, 302);
  }
  const response = await publicCachedResponse(
    cache,
    new URL(releaseCardPath(release), url.origin),
    'png',
    async () => {
      if (!takeRenderSlot()) {
        return new Response('Changelog image renderer is busy', {
          status: 503,
          headers: { ...headers, 'Retry-After': '10' },
        });
      }
      try {
        if (
          env.SOCIAL_RENDER_RATE_LIMIT &&
          !(await env.SOCIAL_RENDER_RATE_LIMIT.limit({ key: 'changelog-render' })).success
        ) {
          return new Response('Too many social image renders', {
            status: 429,
            headers: { ...headers, 'Retry-After': '10' },
          });
        }
        const desert = await desertBytes(env.ASSETS, url.origin);
        const png = await renderer(release, desert);
        return new Response(png, {
          headers: {
            ...headers,
            /* A card drawn without its desert is kept briefly, so the next reader gets the real one soon. */
            'X-Public-Fallback': String(desert === null),
            'Cache-Control': 'public',
            'Content-Type': 'image/png',
            'Content-Length': String(png.byteLength),
          },
        });
      } catch {
        console.error(JSON.stringify({ event: 'changelog_image_failed' }));
        return new Response('Changelog image temporarily unavailable', { status: 503, headers });
      } finally {
        releaseRenderSlot();
      }
    },
    (result) =>
      result.headers.get('X-Public-Fallback') === 'true' ? PUBLIC_CACHE_SECONDS.fallback : PUBLIC_CACHE_SECONDS.png
  );
  if (request.method === 'HEAD') {
    await response.body?.cancel();
    return new Response(null, response);
  }
  return response;
}
