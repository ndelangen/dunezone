/* What a capture shard writes to `results-<index>.json` and the report reads back. */
import type { StoryEntry } from './stories';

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
  index: number;
  count: number;
  /* The commits the two builds came from, which the report prints. */
  baseSha?: string;
  headSha?: string;
  compared: number;
  unchanged: number;
  skipped: number;
  results: StoryResult[];
};
