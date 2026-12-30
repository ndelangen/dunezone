import type { Point } from '../../src/shared/boards/schema';
import { runWithDeadline } from './http';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import type { ResolveTableArt } from './table-resolve';
import { cancelBody, TTS_HEADERS } from './tts-media';

/* Leave room for cold image reads, conversion, and storage within one Worker invocation. */
const TTS_FILE_PAGE_SIZE = 96;
export type TtsFileSources = {
  resolve: ResolveTableArt;
  shield: (path: string, signal: AbortSignal) => Promise<Response>;
};
type FilePage = {
  page: number;
  snapshot: string;
  deadline: number;
  geometry?: { hash: string; read: () => Promise<Uint8Array> };
};
type FileMap = Record<string, string>;
type Catalogue = Record<string, unknown>;

function isObject(value: unknown): value is Catalogue {
  return value !== null && typeof value === 'object';
}

/* Only seated factions need transparent battle portraits, never the entire draft. */
function needsPlanPreview(data: Catalogue, path: string) {
  if (!data.faction) {
    return false;
  }
  /* Token backs never appear on a dial. The renderer only rounds the crest. */
  return path === data.prediction || path === data.token || path.startsWith('/published/faction-troops/');
}

function publishedImages(data: Catalogue, path: string) {
  const png = path.replace('/published/', '/api/tts/v1/images/').replace(/\.jpg(?=\?|$)/, '.png');
  const skin = /^\/published\/(?:custom-)?board-skins\//.test(path);
  const images = [skin ? png : path];
  if (needsPlanPreview(data, path)) {
    images.push(png + (png.includes('?') ? '&' : '?') + 'shape=plan');
  }
  return images;
}

function imagePaths(data: Catalogue, path: string) {
  if (path.startsWith('skins/')) {
    return ['/api/tts/v1/' + path];
  }
  if (path.startsWith('/user-images/')) {
    return [path];
  }
  if (path.startsWith('/published/') && /\.jpg(?:\?|$)/.test(path)) {
    return publishedImages(data, path);
  }
  return [];
}

function artworkPaths(data: Catalogue) {
  const paths = new Set<string>();
  const collect = (value: unknown) => {
    if (typeof value === 'string') {
      imagePaths(data, value).forEach((path) => paths.add(path));
    } else if (isObject(value)) {
      Object.values(value).forEach(collect);
    }
  };
  collect(data);
  return [...paths];
}

function shieldPaths(data: Catalogue) {
  const faction = data.faction as { id?: string } | undefined;
  if (!faction?.id || typeof data.shieldRevision !== 'string') {
    return [];
  }
  return ['shield.obj', 'shield-foot.obj', 'shields/' + faction.id + '.png?v=' + data.shieldRevision];
}

async function shieldFiles(
  bucket: TableFileStore,
  sources: TtsFileSources,
  models: string[],
  files: FileMap,
  signal: AbortSignal
) {
  for (const name of models) {
    signal.throwIfAborted();
    const path = '/api/tts/v1/' + name;
    const result = await sources.shield(path, signal);
    if (!result.ok || signal.aborted) {
      await cancelBody(result);
      continue;
    }
    files[path] = await storeTableFile(bucket, await result.bytes(), name.endsWith('.obj') ? 'obj' : 'png');
  }
}

function artworkPage(data: Catalogue, page: number) {
  const paths = artworkPaths(data);
  const end = page * TTS_FILE_PAGE_SIZE;
  return {
    paths: paths.slice(end - TTS_FILE_PAGE_SIZE, end),
    more: end < paths.length && page < 32,
  };
}

/* Setup needs the catalogue even when some files take too long to prepare. Preserve every
 * completed download for this table and let the next host retry an incomplete page. */
export async function withTtsFiles(
  value: Catalogue,
  bucket: TableFileStore,
  sources: TtsFileSources,
  { page, snapshot, deadline, geometry }: FilePage
) {
  const data = page === 1 ? value : {};
  const { paths, more } = artworkPage(geometry ? { front: value.front } : value, page);
  const models = shieldPaths(data);
  const files: FileMap = {};
  const start = Date.now();
  const fileDeadline = Math.min(deadline, start + 8000);
  let complete = false;
  let timedOut = false;
  try {
    await runWithDeadline(fileDeadline, async (signal) => {
      const printed = await sources.resolve(paths, signal, (path, file) => {
        files[path] = file;
      });
      signal.throwIfAborted();
      Object.assign(files, printed);
      await shieldFiles(bucket, sources, models, files, signal);
      if (geometry) {
        signal.throwIfAborted();
        await territoryFiles(bucket, geometry, files, signal);
      }
    });
    complete = paths.every((path) => files[path]) && models.every((name) => files['/api/tts/v1/' + name]);
  } catch {
    timedOut = Date.now() >= fileDeadline;
    console.warn(
      JSON.stringify({
        event: 'tts_file_resolution_failed',
        reason: timedOut ? 'deadline' : 'error',
        page,
        elapsedMs: Date.now() - start,
        resolved: Object.keys(files).length,
      })
    );
  }
  const headers = complete ? TTS_HEADERS : { ...TTS_HEADERS, 'Cache-Control': 'no-store' };
  /* A failed lookup can leave later pages usable. Stop at the deadline so setup can finish. */
  const nextFilePage = more && !timedOut ? page + 1 : undefined;
  const fileSnapshot = page > 1 || nextFilePage ? snapshot : undefined;
  return Response.json({ ...data, files, nextFilePage, fileSnapshot }, { headers });
}

/** A redraw can change one territory. Keep the others addressable by their own exported OBJ bytes. */
async function territoryFiles(
  bucket: TableFileStore,
  geometry: NonNullable<FilePage['geometry']>,
  files: FileMap,
  signal: AbortSignal
) {
  const { terrainObj } = await import('./tts-terrain');
  const shapes = JSON.parse(new TextDecoder().decode(await geometry.read())) as Point[][][];
  const encoder = new TextEncoder();
  const base = '/api/tts/v1/boards/' + geometry.hash + '/';
  for (let index = 0; index < shapes.length; index += 3) {
    signal.throwIfAborted();
    await Promise.all(
      shapes.slice(index, index + 3).flatMap((rings, offset) =>
        [false, true].map(async (skin) => {
          const name = base + (index + offset) + (skin ? '-skin.obj' : '.obj');
          files[name] = await storeTableFile(bucket, encoder.encode(terrainObj(rings, skin)), 'obj');
        })
      )
    );
  }
}
