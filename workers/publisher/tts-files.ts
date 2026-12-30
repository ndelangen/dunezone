import type { Point } from '../../src/shared/boards/schema';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import type { ResolveTableArt } from './table-resolve';
import { cancelBody } from './tts-media';

/* Leave room for cold image reads, conversion, and storage within one Worker invocation. */
const TTS_FILE_PAGE_SIZE = 96;
export type TtsFileSources = {
  page?: number;
  resolve: ResolveTableArt;
  shield: (path: string) => Promise<Response>;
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
  return path === data.prediction || /^\/published\/faction-(?:troops|tokens)\//.test(path);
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

async function shieldFiles(bucket: TableFileStore, sources: TtsFileSources, data: Catalogue, files: FileMap) {
  for (const name of shieldPaths(data)) {
    const path = '/api/tts/v1/' + name;
    const result = await sources.shield(path);
    if (!result.ok) {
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

/** Keep all references in the catalogue stable. Only newly built tables opt into the additional map. */
export async function withTtsFiles(value: unknown, bucket: TableFileStore, sources: TtsFileSources) {
  if (!isObject(value) || Array.isArray(value)) {
    return value;
  }
  const page = sources.page ?? 1;
  const data = page === 1 ? value : {};
  const { paths, more } = artworkPage(value, page);
  const files: FileMap = {};
  try {
    Object.assign(files, await sources.resolve(paths));
    await shieldFiles(bucket, sources, data, files);
  } catch {
    /* A failed lookup must leave the original URLs usable for this game. */
    console.warn(JSON.stringify({ event: 'tts_file_resolution_failed' }));
  }
  return { ...data, files, ...(more ? { nextFilePage: page + 1 } : {}) };
}

/** A redraw can change one territory. Keep the others addressable by their own exported OBJ bytes. */
export async function territoryFiles(bucket: TableFileStore, geometry: { hash: string; bytes: Uint8Array }) {
  const { terrainObj } = await import('./tts-terrain');
  const shapes = JSON.parse(new TextDecoder().decode(geometry.bytes)) as Point[][][];
  const files: FileMap = {};
  const encoder = new TextEncoder();
  const base = '/api/tts/v1/boards/' + geometry.hash + '/';
  for (let index = 0; index < shapes.length; index += 3) {
    await Promise.all(
      shapes.slice(index, index + 3).flatMap((rings, offset) =>
        [false, true].map(async (skin) => {
          const name = base + (index + offset) + (skin ? '-skin.obj' : '.obj');
          files[name] = await storeTableFile(bucket, encoder.encode(terrainObj(rings, skin)), 'obj');
        })
      )
    );
  }
  return files;
}
