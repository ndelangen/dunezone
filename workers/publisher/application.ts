import { PUBLIC_SITE_ORIGIN } from '../../src/shared/publicDiscovery';
import {
  PRERENDERED_PAGE_NONCE,
  RECORDLESS_PUBLIC_PAGES,
  prerenderedPageFile,
} from '../../src/shared/recordlessPublicPages';
import { CACHED_NONCE_HEADER, secureApplicationResponse } from './application-security';
import { handlePlayDocumentRequest } from './play-document';
import { PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';

/** A deployed version owns its HTML, including the client chunk URLs in that HTML. */
export function applicationReleaseIdentity(env: Pick<Env, 'CF_VERSION_METADATA' | 'GIT_SHA'>): string {
  return env.CF_VERSION_METADATA?.id ?? env.GIT_SHA;
}

/*
 * Only these browser routes receive index.html.
 * A catch-all fallback would also return 200 and the app shell for missing files and unknown pages.
 * Play fetches the same shell in handlePlayDocumentRequest to add its preview tags.
 */
const BROWSER_PAGES = [
  /^\/admin(?:\/(?:accounts|discord|faction-merge|game-debugger|jobs|migrations|presets))?$/,
  /^\/admin\/account\/[^/]+$/,
  /^\/auth(?:\/(?:error|login|oauth|steam))?$/,
  /^\/imports$/,
  /^\/preview\/sheet\/[^/]+$/,
  /^\/media\/(?:topics|lucide)$/,
  /^\/(?:factions|groups|rulesets)\/create$/,
  /^\/(?:factions|groups|rulesets)\/[^/]+\/edit$/,
  /^\/assets\/[^/]+\/create$/,
  /^\/assets\/[^/]+\/[^/]+\/(?:edit|convert-to-spice)$/,
  /^\/profiles\/[^/]+\/(?:connect|delete|edit)$/,
  /^\/rulesets\/[^/]+\/(?:faq|rulebooks)\/create$/,
  /^\/rulesets\/[^/]+\/rulebooks\/[^/]+\/(?:edit|editions)$/,
];

function applicationPage(pathname: string): 'public' | 'browser' | null {
  if (pathname === '/') {
    return 'public';
  }
  let path: string;
  try {
    path = decodeURIComponent(pathname).replace(/\/$/, '').toLowerCase();
  } catch {
    return null;
  }
  const segments = path.split('/').slice(1);
  if (segments.some((segment) => !segment || segment.includes('\\'))) {
    return null;
  }
  if (BROWSER_PAGES.some((pattern) => pattern.test(path))) {
    return 'browser';
  }
  const [root = '', , section] = segments;
  /* Tools and tutorials keep tile pictures beside the pages. */
  if (root === 'tools') {
    return segments.at(-1)!.includes('.') ? null : 'public';
  }
  if (root === 'tutorial') {
    return segments.length <= 2 && !segments.at(-1)!.includes('.') ? 'public' : null;
  }
  if (root === 'rulesets') {
    return segments.length <= 2 ||
      (segments.length === 3 && section === 'faq') ||
      (segments.length === 4 && (section === 'rulebooks' || section === 'faq'))
      ? 'public'
      : null;
  }
  if (root === 'profiles') {
    return segments.length <= 2 ? 'public' : null;
  }
  if (root === 'groups') {
    return segments.length === 2 ? 'public' : null;
  }
  if (root === 'faq') {
    return segments.length === 1 ? 'public' : null;
  }
  /* These routes render their own 404 for unknown descendants. */
  return RECORDLESS_PUBLIC_PAGES.includes(`/${root}`) || ['assets', 'media', 'create', 'factions'].includes(root)
    ? 'public'
    : null;
}

/**
 * A page with no stored data as the build prerendered it (`prerenderedPageFile`), marked with its placeholder nonce for delivery to replace.
 * Only the canonical address with no query is served from the build;
 * any other spelling goes to the server render, which renders or canonicalizes it.
 * A missing file or one without the placeholder nonce falls back to a server render.
 * The Worker looks for the file rather than consulting `STATIC_PAGES`, which would pull the blog's post list into the hosted play flows' import graph;
 * a page with stored data pays one Static Assets lookup that misses.
 */
async function prerenderedPage(url: URL, assets: Fetcher | undefined): Promise<Response | null> {
  const buildFile = prerenderedPageFile(url.pathname);
  if (!assets || url.search || !buildFile) {
    return null;
  }
  const file = await assets.fetch(new Request(new URL(buildFile, url)));
  const html = file.ok ? await file.text() : (await file.body?.cancel(), '');
  if (!html.includes(`nonce="${PRERENDERED_PAGE_NONCE}"`)) {
    return null;
  }
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Public-Renders': '0',
      [CACHED_NONCE_HEADER]: PRERENDERED_PAGE_NONCE,
    },
  });
}

function decodedPathname(pathname: string): string {
  try {
    return decodeURIComponent(pathname);
  } catch {
    return pathname;
  }
}

/** Only anonymous public document reads cross into the application server. */
export async function handleApplicationRequest(
  request: Request,
  env: Pick<Env, 'CF_VERSION_METADATA' | 'GIT_SHA' | 'CONVEX_CLOUD_BASE_URL'> & Partial<Pick<Env, 'ASSETS'>>,
  render: (request: Request, nonce: string) => Promise<Response>,
  cache?: PublicCache
): Promise<Response | null> {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return null;
  }
  const url = new URL(request.url);
  if (url.protocol === 'http:' && url.host === new URL(PUBLIC_SITE_ORIGIN).host) {
    /* Keep the original URL intact, even if its path begins with two slashes. */
    url.protocol = 'https:';
    return Response.redirect(url.href, 308);
  }
  if (url.pathname === '/favicon.ico' && env.ASSETS) {
    return env.ASSETS.fetch(new Request(new URL('/dune-zone-favicon.svg', url), request));
  }
  /* A prerendered page is only ever delivered at its own address, with its security headers and a fresh nonce. */
  const prerenderedFile = /^(\/[^?#]+)\/index\.html$/i.exec(decodedPathname(url.pathname))?.[1];
  if (prerenderedFile && applicationPage(prerenderedFile) === 'public') {
    return Response.redirect(new URL(prerenderedFile + url.search, url).href, 301);
  }
  /* Play's pages stay browser-only; the shell they are served from gains link-preview tags. */
  const play = await handlePlayDocumentRequest(request, env.ASSETS);
  if (play) {
    return play;
  }
  const page = applicationPage(url.pathname);
  if (page === 'browser' && env.ASSETS) {
    return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
  }
  if (page !== 'public') {
    return null;
  }
  const response = await publicCachedResponse(
    cache,
    url,
    'html',
    async () => {
      const prerendered = await prerenderedPage(url, env.ASSETS);
      if (prerendered) {
        return prerendered;
      }
      const nonce = crypto.randomUUID().replaceAll('-', '');
      const result = await render(
        new Request(request.url, {
          headers: { Accept: 'text/html', 'X-Application-Nonce': nonce },
          signal: request.signal,
        }),
        nonce
      );
      const publicResult = new Response(result.body, result);
      publicResult.headers.set('X-Public-Renders', '1');
      publicResult.headers.set(CACHED_NONCE_HEADER, nonce);
      return publicResult;
    },
    () => PUBLIC_CACHE_SECONDS.html
  );
  const headers = new Headers(response.headers);
  headers.delete('Set-Cookie');
  headers.set('X-Frame-Options', 'SAMEORIGIN');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Strict-Transport-Security', 'max-age=31536000');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Application-Release', applicationReleaseIdentity(env));
  if (request.method === 'HEAD') {
    await response.body?.cancel();
  }
  return secureApplicationResponse(
    new Response(request.method === 'HEAD' ? null : response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    }),
    env.CONVEX_CLOUD_BASE_URL,
    request.url
  );
}
