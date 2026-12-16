/*
 * Which stories the visual review captures, and how a capture run splits them into shards.
 * A story opts in with the `visual-review` tag, which Storybook writes to index.json (ADR-0008).
 */
import { readFile } from 'node:fs/promises';
import { join, relative, resolve, isAbsolute } from 'node:path';

/* A directory argument, resolved inside the working directory: the scripts only ever read and write the job's own checkout. */
export function insideDirectory(directory: string, path: string): boolean {
  const fromDirectory = relative(directory, path);
  return !fromDirectory.startsWith('..') && !isAbsolute(fromDirectory);
}

export function workspacePath(value: string): string {
  const path = resolve(value);
  if (!insideDirectory(process.cwd(), path)) {
    throw new Error(`${value} is outside the working directory.`);
  }
  return path;
}

export type StoryEntry = {
  id: string;
  title: string;
  name: string;
  importPath: string;
};

const VISUAL_REVIEW_TAG = 'visual-review';

type IndexEntry = StoryEntry & { type: string; tags?: string[] };

export function isVisualStory(entry: { type: string; tags?: string[] }): boolean {
  return entry.type === 'story' && (entry.tags ?? []).includes(VISUAL_REVIEW_TAG);
}

export async function readVisualStories(storybookDirectory: string): Promise<StoryEntry[]> {
  const index = JSON.parse(await readFile(join(storybookDirectory, 'index.json'), 'utf8')) as {
    entries: Record<string, IndexEntry>;
  };
  return Object.values(index.entries)
    .filter(isVisualStory)
    .map(({ id, title, name, importPath }) => ({ id, title, name, importPath }));
}

/*
 * The union of both builds' stories, sorted by id so every shard job computes the same split.
 * A story only the head has is new, a story only the base has was removed.
 */
export function unionById(base: readonly StoryEntry[], head: readonly StoryEntry[]): StoryEntry[] {
  const byId = new Map<string, StoryEntry>();
  for (const story of base) {
    byId.set(story.id, story);
  }
  for (const story of head) {
    byId.set(story.id, story);
  }
  return [...byId.values()].sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
}

/*
 * Shard `index` of `count`, both 1-based as the workflow matrix writes them.
 * Round robin rather than contiguous ranges, because the slow Play page stories sit next to each other by id.
 */
function isShardOf(index: number, count: number): boolean {
  const whole = Number.isInteger(index) && Number.isInteger(count);
  return whole && index >= 1 && index <= count;
}

export function pickShard<T>(items: readonly T[], index: number, count: number): T[] {
  if (!isShardOf(index, count)) {
    throw new Error(`Shard ${index}/${count} is not a valid shard.`);
  }
  return items.filter((_, position) => position % count === index - 1);
}

export function parseShard(value: string | undefined): { index: number; count: number } {
  const match = /^(\d+)\/(\d+)$/.exec(value ?? '');
  if (!match) {
    throw new Error(`Expected --shard <index>/<count>, got ${value ?? 'nothing'}.`);
  }
  return { index: Number(match[1]), count: Number(match[2]) };
}
