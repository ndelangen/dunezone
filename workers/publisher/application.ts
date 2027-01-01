import { PUBLIC_SITE_ORIGIN } from '../../src/shared/publicDiscovery';
import {
  PRERENDERED_PAGE_NONCE,
  RECORDLESS_PUBLIC_PAGES,
  prerenderedPageFile,
} from '../../src/shared/recordlessPublicPages';
import { isEncodedTextLocator } from '../../src/shared/rulebooks/textLocator';
import { isVideoCategoryPage, isVideoPageId } from '../../src/shared/videos/videoPages';
import { CACHED_NONCE_HEADER, secureApplicationResponse } from './application-security';
import { handlePlayDocumentRequest, isPlayDocumentPath } from './play-document';
import { PUBLIC_CACHE_SECONDS, publicCachedResponse } from './public-cache';
import type { PublicCache } from './public-cache';

/** A deployed version owns its HTML, including the client chunk URLs in that HTML. */
export function applicationReleaseIdentity(env: Pick<Env, 'CF_VERSION_METADATA' | 'GIT_SHA'>): string {
  return env.CF_VERSION_METADATA?.id ?? env.GIT_SHA;
}

/*
 * Only these browser routes receive index.html, besides public pages whose query their server render does not read (`serverRenderedQuery`).
 * A catch-all fallback would also return 200 and the app shell for missing files and unknown pages.
 * Play fetches the same shell in handlePlayDocumentRequest to add its preview tags.
 */
const BROWSER_PAGES = [
  /^\/admin(?:\/(?:accounts|discord|faction-merge|game-debugger|jobs|migrations|presets))?$/,
  /^\/admin\/account\/[^/]+$/,
  /^\/auth(?:\/(?:error|login|oauth|steam))?$/,
  /^\/imports$/,
  /^\/videos\/(?:add-channel|review|suggest)$/,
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
  if (root === 'videos') {
    return /^\/videos(?:\/(?:channels|watch))?$/.test(path) ? 'public' : null;
  }
  /* These routes render their own 404 for unknown descendants. */
  return RECORDLESS_PUBLIC_PAGES.includes(`/${root}`) || ['assets', 'media', 'create', 'factions'].includes(root)
    ? 'public'
    : null;
}

/**
 * A page with no stored data as the build prerendered it (`prerenderedPageFile`), marked with its placeholder nonce for delivery to replace.
 * Only the canonical address with no query is served from the build;
 * any other spelling the server render reads goes to it, which renders or canonicalizes it.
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

/**
 * A tracking parameter that sites, search engines and newsletters append to a shared link.
 * No page reads one;
 * `ref` and `si` are generic names, so a page that ever reads either must leave this list.
 */
function isTrackingParameter(key: string): boolean {
  return /^(?:utm_.+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|twclid|igshid|mibextid|srsltid|yclid|ttclid|li_fat_id|_gl|_hsenc|_hsmi|mkt_tok|mc_cid|mc_eid|ref|ref_src|si)$/i.test(
    key
  );
}

/**
 * A page or Edition number as the site's own links spell it: no sign, no leading zero, no fraction.
 * Four digits cover nearly ten thousand pages of 24, far past any catalogue, and bound how many spellings can reach a render.
 */
const PAGE_NUMBER = /^[1-9][0-9]{0,3}$/;

/**
 * Which query parameters a public page's server render reads, and the values it accepts.
 * Every other parameter (a search, a filter, an order, a notice, a tool setting) only changes what the browser draws, and none of those variants is a search result.
 * Each new spelling would otherwise miss the HTML cache and cost a server render, so the Worker hands those addresses the browser shell, which says noindex.
 * The parsers these mirror are the routes' own: `parseCataloguePage`, `parseProfileFaqPages` and `parseReaderSearch`.
 */
function serverRenderedQuery(path: string): Record<string, (value: string) => boolean> {
  const [root = '', , section] = path.split('/').slice(1);
  const length = path.split('/').length - 1;
  const page = (value: string) => PAGE_NUMBER.test(value);
  if (length === 1 && ['factions', 'rulesets', 'profiles'].includes(root)) {
    return { page };
  }
  if (length === 2 && root === 'assets') {
    return { page };
  }
  if (root === 'rulesets' && length === 3 && section === 'faq') {
    return { page };
  }
  if (root === 'profiles' && length === 2) {
    return { askedPage: page, answeredPage: page };
  }
  if (root === 'rulesets' && length === 4 && section === 'rulebooks') {
    /*
     * A shared quotation keeps its locator, so the link still previews.
     * The server renders the reader's notice about the locator, so it is read on the server, spelled as the reader writes it.
     */
    return { edition: page, loc: isEncodedTextLocator };
  }
  if (path === '/videos') {
    return { category: isVideoCategoryPage };
  }
  if (path === '/videos/watch') {
    return { v: isVideoPageId };
  }
  return {};
}

/** Whether every parameter is one the page's server render reads, once, with a value it accepts. */
function rendersOnServer(path: string, query: URLSearchParams): boolean {
  const accepted = serverRenderedQuery(path);
  const keys = [...query.keys()];
  return (
    new Set(keys).size === keys.length &&
    keys.every((key) => Object.hasOwn(accepted, key) && accepted[key]!(query.get(key)!))
  );
}

/** The path as `applicationPage` reads it: decoded, without a trailing slash, in lower case. */
function normalizedPath(pathname: string): string {
  try {
    return decodeURIComponent(pathname).replace(/\/$/, '').toLowerCase();
  } catch {
    return pathname;
  }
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
  const page = applicationPage(url.pathname);
  /*
   * The publisher's workers.dev address keeps the capture pages and health check, but its pages belong to the site.
   * Cloudflare's zone rules, such as rate limiting, never see that address, so it sends visitors to the site instead of rendering.
   * Play's pages go too: their game connections are only accepted on the site's own address.
   */
  if ((page || isPlayDocumentPath(url.pathname)) && url.hostname.endsWith('.workers.dev')) {
    return Response.redirect(new URL(url.pathname + url.search, PUBLIC_SITE_ORIGIN).href, 301);
  }
  /* Play's pages stay browser-only; the shell they are served from gains link-preview tags. */
  const play = await handlePlayDocumentRequest(request, env.ASSETS);
  if (play) {
    return play;
  }
  if (page === 'browser' && env.ASSETS) {
    return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
  }
  if (page !== 'public') {
    return null;
  }
  if (url.search) {
    const tracking = [...url.searchParams.keys()].filter(isTrackingParameter);
    if (tracking.length > 0) {
      /* The same page without its tracking, which the cache already holds and which previews the same. */
      const clean = new URL(url);
      for (const key of tracking) {
        clean.searchParams.delete(key);
      }
      return Response.redirect(clean.href, 301);
    }
    if (!rendersOnServer(normalizedPath(url.pathname), url.searchParams) && env.ASSETS) {
      /* The header outlasts hydration, which may swap the shell's noindex for the route's own head. */
      const shell = await env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
      const response = new Response(shell.body, shell);
      response.headers.set('X-Robots-Tag', 'noindex');
      return response;
    }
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
    (result) => (result.status === 404 ? PUBLIC_CACHE_SECONDS.missingHtml : PUBLIC_CACHE_SECONDS.html),
    /* A missing page is kept briefly, so refreshing one address does not ask the database each time; its message says to wait a minute. */
    { missing: true }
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
