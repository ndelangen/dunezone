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
import sharp from 'sharp';

import { captureStory, serveStorybook } from './capture';
import type { Capture } from './capture';
import { diffScreenshots } from './diff';
import { parseShard, pickShard, readVisualStories, unionById, workspacePath } from './stories';
import type { StoryEntry } from './stories';
import type { ShardSummary, StoryResult } from './types';
import { retakeVerdict } from './verdict';

const REPORT_MAX_HEIGHT = 3000;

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
const concurrency = Number(values.concurrency);
if (!Number.isInteger(concurrency) || concurrency < 1) {
  throw new Error(`--concurrency must be a whole number of at least 1, got ${values.concurrency}.`);
}
const outDirectory = workspacePath(values.out);
const baseDirectory = workspacePath(values.base);
const headDirectory = workspacePath(values.head);
const mediaDirectory = values.media === undefined ? undefined : workspacePath(values.media);
const [baseStories, headStories] = await Promise.all([
  readVisualStories(baseDirectory),
  readVisualStories(headDirectory),
]);
const baseIds = new Set(baseStories.map((story) => story.id));
const headIds = new Set(headStories.map((story) => story.id));
const stories = pickShard(unionById(baseStories, headStories), index, count);
console.log(`visual review shard ${index}/${count}: ${stories.length} stories`);

const baseServer = serveStorybook(baseDirectory, mediaDirectory);
const headServer = serveStorybook(headDirectory, mediaDirectory);
/* CHROMIUM_PATH points at another Chromium build, for a machine whose Playwright browser download differs from the lockfile's. */
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const results: StoryResult[] = [];
let unchanged = 0;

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

/* Software WebGL under parallel pages sometimes misses a timeout once; a story only counts as failed when it misses twice. */
async function captureWithRetry(origin: string, storyId: string): Promise<Capture> {
  const first = await captureStory(browser, origin, storyId);
  return first.status === 'failed' ? captureStory(browser, origin, storyId) : first;
}

async function reviewAdded(story: StoryEntry, head: Capture) {
  if (head.status === 'failed') {
    await keep(story, { status: 'failed', message: `This branch: ${head.message}` }, {});
  } else {
    await keep(story, { status: 'added' }, { after: head.png });
  }
}

async function reviewFailure(story: StoryEntry, base: Capture, head: Capture) {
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
}

async function compare(story: StoryEntry, base: Buffer, head: Buffer) {
  const first = await diffScreenshots(base, head);
  if (first.changedPixels === 0) {
    unchanged += 1;
    return;
  }
  const baseAgain = await captureStory(browser, baseServer.origin, story.id);
  const headAgain = await captureStory(browser, headServer.origin, story.id);
  const images = { before: base, after: head, diff: first.mask };
  if (baseAgain.status !== 'captured' || headAgain.status !== 'captured') {
    await keep(story, { status: 'unstable', message: 'The retake did not render.' }, images);
    return;
  }
  const [retake, baseDrift, headDrift] = await Promise.all([
    diffScreenshots(baseAgain.png, headAgain.png),
    diffScreenshots(base, baseAgain.png),
    diffScreenshots(head, headAgain.png),
  ]);
  const status = retakeVerdict(retake.changedPixels > 0, baseDrift.changedPixels > 0 || headDrift.changedPixels > 0);
  if (status === 'unchanged') {
    unchanged += 1;
    return;
  }
  await keep(story, { status, changedPixels: first.changedPixels, width: first.width, height: first.height }, images);
}

async function review(story: StoryEntry) {
  if (!headIds.has(story.id)) {
    await keep(story, { status: 'removed' }, {});
    return;
  }
  const head = await captureWithRetry(headServer.origin, story.id);
  if (!baseIds.has(story.id)) {
    await reviewAdded(story, head);
    return;
  }
  const base = await captureWithRetry(baseServer.origin, story.id);
  if (base.status === 'captured' && head.status === 'captured') {
    await compare(story, base.png, head.png);
  } else {
    await reviewFailure(story, base, head);
  }
}

try {
  let next = 0;
  const workers = Array.from({ length: concurrency }, async () => {
    while (next < stories.length) {
      const story = stories[next];
      next += 1;
      /* A story that breaks the capture itself, such as an image sharp cannot read, is one failed story, not a failed shard. */
      try {
        await review(story);
      } catch (error) {
        await keep(story, { status: 'failed', message: error instanceof Error ? error.message : String(error) }, {});
      }
    }
  });
  await Promise.all(workers);
} finally {
  await browser.close();
  baseServer.stop();
  headServer.stop();
}

const summary: ShardSummary = {
  index,
  count,
  baseSha: process.env.VISUAL_BASE_SHA,
  headSha: process.env.VISUAL_HEAD_SHA,
  compared: stories.length,
  unchanged,
  results,
};
await mkdir(outDirectory, { recursive: true });
await writeFile(join(outDirectory, `results-${index}.json`), `${JSON.stringify(summary, null, 2)}\n`);
console.log(`shard ${index}/${count}: ${stories.length} stories, ${unchanged} unchanged, ${results.length} to report`);
