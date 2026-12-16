/*
 * Captures one shard of the visual stories in both Storybook builds and keeps what differs.
 * `bun scripts/visual-review/shard.ts --base <dir> --head <dir> --shard <i>/<n> --out <dir> [--media public]`
 *
 * A story that differs is captured once more on both sides before it counts.
 * When the retake matches, the first difference was noise and the story is unchanged.
 * When either side differs from its own first capture, the story renders differently each time and is reported as unstable rather than changed.
 * Only stories that are not unchanged leave files behind: `results.json` and, per story, JPEG `before` and `after` images and a PNG `diff` mask, cut to REPORT_MAX_HEIGHT.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

import { chromium } from 'playwright';
import type { Page } from 'playwright';
import sharp from 'sharp';

import { captureStory, newCapturePage, serveStorybook } from './capture';
import type { Capture } from './capture';
import { diffScreenshots } from './diff';
import { parseShard, pickShard, readVisualStories, unionById } from './stories';
import type { StoryEntry } from './stories';

const REPORT_MAX_HEIGHT = 3000;

export type StoryStatus = 'added' | 'removed' | 'changed' | 'unstable' | 'failed';

export type StoryResult = StoryEntry & {
  status: StoryStatus;
  changedPixels?: number;
  width?: number;
  height?: number;
  message?: string;
  images: { before?: string; after?: string; diff?: string };
};

export type ShardSummary = {
  shard: string;
  compared: number;
  unchanged: number;
  skipped: number;
  results: StoryResult[];
};

const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    head: { type: 'string' },
    shard: { type: 'string', default: '1/1' },
    out: { type: 'string', default: 'visual-results' },
    concurrency: { type: 'string', default: '4' },
    media: { type: 'string' },
  },
});
if (!values.base || !values.head) {
  throw new Error('Pass --base and --head, each a built storybook-static directory.');
}

const { index, count } = parseShard(values.shard);
const outDirectory = values.out;
const [baseStories, headStories] = await Promise.all([readVisualStories(values.base), readVisualStories(values.head)]);
const baseIds = new Set(baseStories.map((story) => story.id));
const headIds = new Set(headStories.map((story) => story.id));
const stories = pickShard(unionById(baseStories, headStories), index, count);
console.log(`visual review shard ${index}/${count}: ${stories.length} stories`);

const baseServer = serveStorybook(values.base, values.media);
const headServer = serveStorybook(values.head, values.media);
/* CHROMIUM_PATH points at another Chromium build, for a machine whose Playwright browser download differs from the lockfile's. */
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const results: StoryResult[] = [];
let unchanged = 0;
let skipped = 0;

async function jpeg(png: Buffer): Promise<Buffer> {
  const image = sharp(png);
  const { width, height } = await image.metadata();
  return image
    .extract({ left: 0, top: 0, width, height: Math.min(height, REPORT_MAX_HEIGHT) })
    .flatten({ background: '#000000' })
    .jpeg({ quality: 72, mozjpeg: true })
    .toBuffer();
}

async function cutMask(png: Buffer): Promise<Buffer> {
  const image = sharp(png);
  const { width, height } = await image.metadata();
  return image
    .extract({ left: 0, top: 0, width, height: Math.min(height, REPORT_MAX_HEIGHT) })
    .png({ palette: true })
    .toBuffer();
}

async function keep(
  story: StoryEntry,
  result: Omit<StoryResult, keyof StoryEntry | 'images'>,
  files: { before?: Buffer; after?: Buffer; diff?: Buffer | null }
) {
  const directory = join(outDirectory, story.id);
  await mkdir(directory, { recursive: true });
  const images: StoryResult['images'] = {};
  if (files.before) {
    await writeFile(join(directory, (images.before = 'before.jpg')), await jpeg(files.before));
  }
  if (files.after) {
    await writeFile(join(directory, (images.after = 'after.jpg')), await jpeg(files.after));
  }
  if (files.diff) {
    await writeFile(join(directory, (images.diff = 'diff.png')), await cutMask(files.diff));
  }
  for (const [name, file] of Object.entries(images)) {
    images[name as keyof typeof images] = `${story.id}/${file}`;
  }
  results.push({ ...story, ...result, images });
  console.log(`  ${result.status.padEnd(8)} ${story.id}${result.message ? `: ${result.message}` : ''}`);
}

/* Software WebGL under four parallel pages sometimes misses a timeout once; a story only counts as failed when it misses twice. */
async function captureWithRetry(page: Page, origin: string, storyId: string): Promise<Capture> {
  const first = await captureStory(page, origin, storyId);
  return first.status === 'failed' ? captureStory(page, origin, storyId) : first;
}

async function review(story: StoryEntry, basePage: Page, headPage: Page) {
  const inBase = baseIds.has(story.id);
  const inHead = headIds.has(story.id);
  if (!inHead) {
    await keep(story, { status: 'removed' }, {});
    return;
  }
  const head = await captureWithRetry(headPage, headServer.origin, story.id);
  if (head.status === 'skipped') {
    skipped += 1;
    return;
  }
  if (!inBase) {
    if (head.status === 'failed') {
      await keep(story, { status: 'failed', message: `This branch: ${head.message}` }, {});
    } else {
      await keep(story, { status: 'added' }, { after: head.png });
    }
    return;
  }
  const base = await captureWithRetry(basePage, baseServer.origin, story.id);
  if (base.status === 'skipped') {
    skipped += 1;
    return;
  }
  if (base.status === 'failed' || head.status === 'failed') {
    const message = [
      base.status === 'failed' && `main: ${base.message}`,
      head.status === 'failed' && `This branch: ${head.message}`,
    ]
      .filter(Boolean)
      .join('; ');
    await keep(
      story,
      { status: 'failed', message },
      {
        before: base.status === 'captured' ? base.png : undefined,
        after: head.status === 'captured' ? head.png : undefined,
      }
    );
    return;
  }
  const first = await diffScreenshots(base.png, head.png);
  if (first.changedPixels === 0) {
    unchanged += 1;
    return;
  }
  const [baseAgain, headAgain] = [
    await captureStory(basePage, baseServer.origin, story.id),
    await captureStory(headPage, headServer.origin, story.id),
  ];
  if (baseAgain.status !== 'captured' || headAgain.status !== 'captured') {
    await keep(
      story,
      { status: 'unstable', message: 'The retake did not render.' },
      { before: base.png, after: head.png, diff: first.mask }
    );
    return;
  }
  if ((await diffScreenshots(baseAgain.png, headAgain.png)).changedPixels === 0) {
    unchanged += 1;
    return;
  }
  const [baseDrift, headDrift] = await Promise.all([
    diffScreenshots(base.png, baseAgain.png),
    diffScreenshots(head.png, headAgain.png),
  ]);
  const status: StoryStatus = baseDrift.changedPixels > 0 || headDrift.changedPixels > 0 ? 'unstable' : 'changed';
  await keep(
    story,
    { status, changedPixels: first.changedPixels, width: first.width, height: first.height },
    { before: base.png, after: head.png, diff: first.mask }
  );
}

try {
  let next = 0;
  const workers = Array.from({ length: Math.max(1, Number(values.concurrency)) }, async () => {
    const [{ context: baseContext, page: basePage }, { context: headContext, page: headPage }] = await Promise.all([
      newCapturePage(browser),
      newCapturePage(browser),
    ]);
    while (next < stories.length) {
      const story = stories[next];
      next += 1;
      await review(story, basePage, headPage);
    }
    await Promise.all([baseContext.close(), headContext.close()]);
  });
  await Promise.all(workers);
} finally {
  await browser.close();
  baseServer.stop();
  headServer.stop();
}

const summary: ShardSummary = { shard: `${index}/${count}`, compared: stories.length, unchanged, skipped, results };
await mkdir(outDirectory, { recursive: true });
await writeFile(join(outDirectory, `results-${index}.json`), `${JSON.stringify(summary, null, 2)}\n`);
console.log(
  `shard ${index}/${count}: ${stories.length} stories, ${unchanged} unchanged, ${skipped} skipped, ${results.length} to report`
);
