import { matchPublishedFile } from '@shared/asset-publishing/publicationTargets';
import { isTableFilePath, TABLE_FILE_PREFIX, TABLE_FILE_BATCH_SIZE, TABLE_FILE_RESOLVE_PATH } from '@shared/tableFiles';

type PublicationPath = `/published/${string}`;
type Download = { source: string; file: string };
type FileCache = Map<PublicationPath, string>;
type PendingFile = (file?: string) => void;

/* A page may visit several games. Bound the number of logical names retained between visits. */
const MAX_FILES = 2048;
const files = new Map<PublicationPath, string>();
/* If a retried lookup still names a broken file, keep the original address for this visit. */
const failedFiles = new Map<PublicationPath, string>();
let loading = new Map<PublicationPath, Promise<string | undefined>>();
const queued = new Map<PublicationPath, PendingFile>();
const readers = new Set<object>();
let departing: object | undefined;

/** Only send the publisher paths it serves. A stored game may use the site's absolute address. */
function publication(src: string): PublicationPath | undefined {
  if (!src.includes('/published/')) {
    return undefined;
  }
  const origin = globalThis.location?.origin ?? 'https://dune.zone';
  let url: URL;
  try {
    url = new URL(src, origin);
  } catch {
    return undefined;
  }
  if (![origin, 'https://dune.zone'].includes(url.origin)) {
    return undefined;
  }
  if (url.pathname.startsWith('/published/') && !url.pathname.startsWith(TABLE_FILE_PREFIX)) {
    const path = url.pathname + url.search;
    return path.length <= 512 ? (path as PublicationPath) : undefined;
  }
  return undefined;
}

/* A missing file, or an older server without the resolver, leaves the logical URL usable on this attempt. */
async function resolveBatch(paths: PublicationPath[]) {
  try {
    const response = await fetch(TABLE_FILE_RESOLVE_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paths }),
      /* A slow lookup should give way to the published image while the table opens. */
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const result = (await response.json()) as { files?: Record<string, unknown> };
      return result.files;
    }
  } catch {
    /* The next load can ask again. */
  }
  return undefined;
}

function remember(entries: FileCache, download: { path: PublicationPath; file: string }) {
  entries.set(download.path, download.file);
  if (entries.size > MAX_FILES) {
    entries.delete(entries.keys().next().value!);
  }
}

function acceptFile(path: PublicationPath, file: unknown) {
  loading.delete(path);
  const previousFailure = failedFiles.get(path);
  failedFiles.delete(path);
  if (typeof file !== 'string' || !isTableFilePath(file)) {
    return undefined;
  }
  const href = file === previousFailure ? path : file;
  remember(files, { path, file: href });
  return href;
}

async function flush(entries: [PublicationPath, PendingFile][]) {
  const requests = loading;
  const resolved = await resolveBatch(entries.map(([path]) => path));
  for (const [path, finish] of entries) {
    finish(requests === loading ? acceptFile(path, resolved?.[path]) : undefined);
  }
}

function sendBatches() {
  const entries = [...queued];
  queued.clear();
  for (let index = 0; index < entries.length; index += TABLE_FILE_BATCH_SIZE) {
    void flush(entries.slice(index, index + TABLE_FILE_BATCH_SIZE));
  }
}

function current(src: string, reader?: object) {
  const path = publication(src);
  if (!path) {
    return src;
  }
  /* The first render of a new table can run before React has cleaned up the previous table. */
  return !reader || readers.has(reader) ? files.get(path) : undefined;
}

/**
 * The table, the hand and the deck preload share one lookup per rendition.
 * Only renderers ask for files.
 * The game keeps its own names for comparing backs and identifying cards.
 */
export const tableImageFiles = {
  current: (src: string) => current(src),
  forReader: (reader: object, src: string) => current(src, reader),
  resolve: async (src: string) => {
    const path = publication(src);
    if (!path) {
      return src;
    }
    const known = files.get(path);
    if (known) {
      return known;
    }
    let pending = loading.get(path);
    if (!pending) {
      pending = new Promise((finish) => {
        if (queued.size === 0) {
          queueMicrotask(sendBatches);
        }
        queued.set(path, finish);
      });
      loading.set(path, pending);
    }
    return (await pending) ?? src;
  },
  failed({ source, file }: Download) {
    const path = publication(source);
    if (path && files.get(path) === file) {
      files.delete(path);
      remember(failedFiles, { path, file });
    }
  },
};

function release() {
  if (readers.size) {
    return;
  }
  departing = undefined;
  /* A late reply for the previous game must not replace a fresh lookup. */
  loading = new Map();
  for (const finish of queued.values()) {
    finish();
  }
  queued.clear();
  failedFiles.clear();
  for (const path of files.keys()) {
    if (files.get(path) === path || !matchPublishedFile(path.split('?')[0]!)?.published.immutable) {
      files.delete(path);
    }
  }
}

export function holdTableImageFiles(reader: object = {}) {
  /* Strict Mode reinstalls the same reader. A different game can take its place in the same commit. */
  if (departing && departing !== reader) {
    release();
  }
  departing = undefined;
  readers.add(reader);
  return () => {
    readers.delete(reader);
    if (!readers.size) {
      departing = reader;
      queueMicrotask(release);
    }
  };
}
