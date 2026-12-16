/*
 * Serves a built Storybook and screenshots its stories in Chromium.
 * The server answers the build's own files.
 * Media under /m, /image, /web and /published comes from `mediaDirectory` when given, so both builds of a comparison show the same art, and otherwise from https://dune.zone, as the Storybook Worker does (workers/storybook/index.ts).
 * Every capture runs with reduced motion at a 1200 by 900 viewport, the size the Vitest story run and Storybook's own canvas use.
 */
import { join, normalize } from 'node:path';

import type { Browser, BrowserContext, Page } from 'playwright';

const MEDIA_ORIGIN = 'https://dune.zone';
const MEDIA_PREFIX = /^\/(m|image|web|published)\//;
const RENDER_TIMEOUT_MS = 60_000;
const SETTLE_TIMEOUT_MS = 10_000;
const TABLE_TIMEOUT_MS = 30_000;
const STABLE_ATTEMPTS = 12;
const STABLE_GAP_MS = 250;

const VIEWPORT = { width: 1200, height: 900 } as const;

export type StaticServer = { origin: string; stop: () => void };

async function localFile(root: string, path: string): Promise<Response | null> {
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    return null;
  }
  const local = Bun.file(file);
  return (await local.exists()) ? new Response(local) : null;
}

export function serveStorybook(directory: string, mediaDirectory?: string): StaticServer {
  const root = normalize(directory);
  const media = mediaDirectory ? normalize(mediaDirectory) : null;
  const server = Bun.serve({
    port: 0,
    hostname: '127.0.0.1',
    async fetch(request) {
      const url = new URL(request.url);
      let path = decodeURIComponent(url.pathname);
      if (path.endsWith('/')) {
        path += 'index.html';
      }
      if (MEDIA_PREFIX.test(path)) {
        const own = (await localFile(root, path)) ?? (media ? await localFile(media, path) : null);
        return own ?? fetch(`${MEDIA_ORIGIN}${url.pathname}${url.search}`, { method: request.method });
      }
      return (await localFile(root, path)) ?? new Response('Not found', { status: 404 });
    },
  });
  return { origin: `http://127.0.0.1:${server.port}`, stop: () => server.stop(true) };
}

/*
 * The shell background turns its planet and stars by the wall clock, so every capture would catch them at another angle.
 * Each page sees the same fixed date instead; timers keep running, so plays that wait still finish.
 */
const FIXED_TIME = new Date('2026-01-01T12:00:00Z');

export async function newCapturePage(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: VIEWPORT, reducedMotion: 'reduce', deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_TIME);
  return { context, page };
}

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
  | { status: 'skipped'; ms: number }
  | { status: 'failed'; message: string; ms: number };

/*
 * Opens one story, waits for its play and afterEach to finish, then for the network, a Play table's opening, fonts and images, and screenshots the whole document once it holds still.
 * Elements marked `data-visual-ignore` are masked, for parts that change from run to run such as a ticking clock.
 */
export async function captureStory(page: Page, origin: string, storyId: string): Promise<Capture> {
  const started = Date.now();
  try {
    await page.goto(`${origin}/iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, { waitUntil: 'load' });
    const outcome = await page
      .waitForFunction(
        () => {
          const preview = (globalThis as { __STORYBOOK_PREVIEW__?: { storyRenders?: unknown[] } })
            .__STORYBOOK_PREVIEW__;
          const render = preview?.storyRenders?.[0] as
            | { phase?: string; story?: { parameters?: { visual?: { skip?: boolean } } } }
            | undefined;
          if (render?.story?.parameters?.visual?.skip === true) {
            return 'skip';
          }
          return render?.phase === 'finished' || render?.phase === 'errored' ? render.phase : false;
        },
        null,
        { timeout: RENDER_TIMEOUT_MS, polling: 100 }
      )
      .then((handle) => handle.jsonValue());
    if (outcome === 'skip') {
      return { status: 'skipped', ms: Date.now() - started };
    }
    await page.waitForLoadState('networkidle', { timeout: SETTLE_TIMEOUT_MS }).catch(() => undefined);
    /* A Play table draws for up to ten seconds in software WebGL behind its opening screen, which itself holds still. */
    await page
      .waitForFunction(
        () => {
          const stage = document.querySelector('.dune-play-stage');
          return !stage || stage.getAttribute('data-arrival') === 'open';
        },
        null,
        { timeout: TABLE_TIMEOUT_MS, polling: 200 }
      )
      .catch(() => undefined);
    await page.evaluate(async (timeout) => {
      const settled = Promise.all([
        document.fonts.ready,
        ...[...document.images].map((image) => (image.complete ? undefined : image.decode().catch(() => undefined))),
      ]);
      await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, timeout))]);
    }, SETTLE_TIMEOUT_MS);
    const png = await stableScreenshot(page);
    return { status: 'captured', png, ms: Date.now() - started };
  } catch (error) {
    const message = error instanceof Error ? error.message.split('\n')[0] : String(error);
    return { status: 'failed', message, ms: Date.now() - started };
  }
}
