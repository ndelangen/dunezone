/*
 * Serves a built Storybook and screenshots its stories in Chromium.
 * The server answers requests the way the Storybook Worker does (workers/storybook/index.ts): media paths by `isMediaPath` go to https://dune.zone, every other path to the build's files after its `_redirects` rules.
 * Media is looked up in `mediaDirectory` first when given, so both builds of a comparison show the same art and a capture rarely reaches production.
 * Every capture runs in a fresh browser context with reduced motion at a 1200 by 900 viewport, the size the Vitest story run and Storybook's own canvas use.
 */
import { readFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';

import type { Browser, Page } from 'playwright';

import { isMediaPath } from '../../workers/storybook/mediaPaths';

const MEDIA_ORIGIN = 'https://dune.zone';
const RENDER_TIMEOUT_MS = 60_000;
const SETTLE_TIMEOUT_MS = 10_000;
const TABLE_TIMEOUT_MS = 30_000;
const STABLE_ATTEMPTS = 12;
const STABLE_GAP_MS = 250;

const VIEWPORT = { width: 1200, height: 900 } as const;

export type StaticServer = { origin: string; stop: () => void };

type Redirect = { pattern: RegExp; target: string; status: number };

/*
 * The subset of Cloudflare's `_redirects` the build writes: `:name` placeholders for one path segment, `*` for the rest, and the first matching rule wins.
 */
export function parseRedirects(text: string): Redirect[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => {
      const [from, target, status = '302'] = line.split(/\s+/);
      const source = from
        .split(/(:[A-Za-z]\w*|\*)/)
        .map((part) =>
          part === '*' ? '(.*)' : part.startsWith(':') ? '([^/]+)' : part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        )
        .join('');
      return { pattern: new RegExp(`^${source}$`), target, status: Number(status) };
    });
}

function readRedirects(root: string): Redirect[] {
  try {
    return parseRedirects(readFileSync(join(root, '_redirects'), 'utf8'));
  } catch {
    return [];
  }
}

function inside(root: string, path: string): string | null {
  const file = resolve(root, `.${path}`);
  return file === root || file.startsWith(root + sep) ? file : null;
}

async function localFile(root: string, path: string): Promise<Response | null> {
  const file = inside(root, path);
  if (!file) {
    return null;
  }
  const local = Bun.file(file);
  return (await local.exists()) ? new Response(local) : null;
}

/* fetch() hands back a decoded body, so the encoding and length headers of the original would no longer describe it. */
async function fromProduction(url: URL, method: string): Promise<Response> {
  const upstream = await fetch(`${MEDIA_ORIGIN}${url.pathname}${url.search}`, { method });
  const headers = new Headers(upstream.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');
  return new Response(upstream.body, { status: upstream.status, headers });
}

export function serveStorybook(directory: string, mediaDirectory?: string): StaticServer {
  const root = resolve(directory);
  const media = mediaDirectory ? resolve(mediaDirectory) : null;
  const redirects = readRedirects(root);
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      const url = new URL(request.url);
      const path = decodeURIComponent(url.pathname);
      if (isMediaPath(path)) {
        return (media ? await localFile(media, path) : null) ?? fromProduction(url, request.method);
      }
      const rule = redirects.find(({ pattern }) => pattern.test(path));
      if (rule && rule.status !== 200) {
        return Response.redirect(new URL(rule.target, url).href, rule.status);
      }
      const served = rule ? rule.target : path.endsWith('/') ? `${path}index.html` : path;
      return (await localFile(root, served)) ?? new Response('Not found', { status: 404 });
    },
  });
  return { origin: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

/*
 * The shell background turns its planet and stars by the wall clock, so every capture would catch them at another angle.
 * Each page sees the same fixed date instead; timers keep running, so plays that wait still finish.
 */
const FIXED_TIME = new Date('2026-01-01T12:00:00Z');

/*
 * Screenshots until two in a row match, so a capture never lands on a frame that is still loading or easing in.
 * A story that never holds still within STABLE_ATTEMPTS keeps its last frame, and the retake in shard.ts then reports it as unstable.
 */
async function stableScreenshot(page: Page): Promise<Buffer> {
  const shoot = () =>
    page.screenshot({
      fullPage: true,
      animations: 'disabled',
      caret: 'hide',
      mask: [page.locator('[data-visual-ignore]')],
    });
  let previous = await shoot();
  for (let attempt = 1; attempt < STABLE_ATTEMPTS; attempt += 1) {
    await page.waitForTimeout(STABLE_GAP_MS);
    const next = await shoot();
    if (next.equals(previous)) {
      return next;
    }
    previous = next;
  }
  return previous;
}

export type Capture =
  | { status: 'captured'; png: Buffer; ms: number }
  | { status: 'failed'; message: string; ms: number };

/*
 * Opens one story, waits for its play and afterEach to finish, then for the network, a Play table's opening, fonts and images, and screenshots the whole document once it holds still.
 * Elements marked `data-visual-ignore` are masked, for parts that change from run to run such as a ticking clock.
 * Each capture gets its own context, so local storage a story writes never reaches the next one, and a crashed tab costs one story.
 */
/* Resolves once Storybook has finished the story's render, play and afterEach. */
async function storyOutcome(page: Page): Promise<'finished' | 'errored'> {
  const handle = await page.waitForFunction(
    () => {
      const preview = (globalThis as { __STORYBOOK_PREVIEW__?: { storyRenders?: unknown[] } }).__STORYBOOK_PREVIEW__;
      const render = preview?.storyRenders?.[0] as { phase?: string } | undefined;
      if (render?.phase === 'errored') {
        return 'errored';
      }
      /* Storybook moves a story whose play threw on to finished; its error screen stays on the body. */
      if (render?.phase === 'finished') {
        return document.body.classList.contains('sb-show-errordisplay') ? 'errored' : 'finished';
      }
      return false;
    },
    null,
    { timeout: RENDER_TIMEOUT_MS, polling: 100 }
  );
  return (await handle.jsonValue()) as 'finished' | 'errored';
}

/* A wait that runs out is not a failure: the story is captured as it stands, and the retake judges whether it holds still. */
async function waitUntil(page: Page, condition: () => boolean, timeout: number): Promise<void> {
  await page.waitForFunction(condition, null, { timeout, polling: 200 }).catch(() => undefined);
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: SETTLE_TIMEOUT_MS }).catch(() => undefined);
  /* A Play table draws for up to ten seconds in software WebGL behind its opening screen, which itself holds still. */
  await waitUntil(page, () => !document.querySelector('.dune-play-stage:not([data-arrival="open"])'), TABLE_TIMEOUT_MS);
  /* A page still loading its data marks itself busy (PageState, PublishedImage, LabeledAction). */
  await waitUntil(page, () => !document.querySelector('[aria-busy="true"]'), SETTLE_TIMEOUT_MS);
  await page.evaluate(async (timeout) => {
    const settled = Promise.all([
      document.fonts.ready,
      ...[...document.images].map((image) => (image.complete ? undefined : image.decode().catch(() => undefined))),
    ]);
    await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, timeout))]);
  }, SETTLE_TIMEOUT_MS);
}

export async function captureStory(browser: Browser, origin: string, storyId: string): Promise<Capture> {
  const started = Date.now();
  const elapsed = () => Date.now() - started;
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    await page.clock.setFixedTime(FIXED_TIME);
    await page.goto(`${origin}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, { waitUntil: 'load' });
    const outcome = await storyOutcome(page);
    if (outcome === 'errored') {
      return { status: 'failed', message: 'The story threw while rendering or in its play.', ms: elapsed() };
    }
    await settle(page);
    return { status: 'captured', png: await stableScreenshot(page), ms: elapsed() };
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return { status: 'failed', message, ms: elapsed() };
  } finally {
    await context.close().catch(() => undefined);
  }
}
