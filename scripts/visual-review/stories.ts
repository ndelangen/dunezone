/*
 * Which stories the visual review captures, and how a capture run splits them into shards.
 * A visual story is one outside a `*.testing.stories.*` file (ADR-0004).
 * A story can still opt out at run time with `parameters.visual.skip`, which the capture reads from the rendered story.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export type StoryEntry = {
  id: string;
  title: string;
  name: string;
  importPath: string;
};

type IndexEntry = StoryEntry & { type: string };

export function isVisualStory(entry: { type: string; importPath: string }): boolean {
  return entry.type === 'story' && !entry.importPath.includes('.testing.stories.');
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
export function pickShard<T>(items: readonly T[], index: number, count: number): T[] {
  if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 1 || index > count) {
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
