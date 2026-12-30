import type { Point } from '../../src/shared/boards/schema';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import type { ResolveTableArt } from './table-resolve';
import { cancelBody } from './tts-media';

/* Leave room for cold image reads, conversion, and storage within one Worker invocation. */
export const TTS_FILE_PAGE_SIZE = 96;
export type TtsFileSources = {
  page?: number;
  resolve: ResolveTableArt;
  shield: (path: string) => Promise<Response>;
};
type FileMap = Record<string, string>;

function addImage(paths: Set<string>, path: string, faction: boolean, prediction: unknown) {
  if (path.startsWith('skins/')) {
    paths.add('/api/tts/v1/' + path);
  } else if (path.startsWith('/user-images/')) {
    paths.add(path);
  } else if (path.startsWith('/published/') && /\.jpg(?:\?|$)/.test(path)) {
    const png = path.replace('/published/', '/api/tts/v1/images/').replace(/\.jpg(?=\?|$)/, '.png');
    const skin = /^\/published\/(?:custom-)?board-skins\//.test(path);
    paths.add(skin ? png : path);
    /* Only seated factions need transparent battle portraits, never the entire draft. */
    if (faction && (path === prediction || /^\/published\/faction-(?:troops|tokens)\//.test(path))) {
      paths.add(png + (png.includes('?') ? '&' : '?') + 'shape=plan');
    }
  }
}

function artworkPaths(data: Record<string, unknown>) {
  const paths = new Set<string>();
  const collect = (value: unknown) => {
    if (typeof value === 'string') {
      addImage(paths, value, Boolean(data.faction), data.prediction);
    } else if (value && typeof value === 'object') {
      for (const item of Object.values(value)) {
        collect(item);
      }
    }
  };
  collect(data);
  return [...paths];
}

async function shieldFiles(
  bucket: TableFileStore,
  sources: TtsFileSources,
  id: string,
  revision: string,
  files: FileMap
) {
  const base = '/api/tts/v1/';
  const paths = ['shield.obj', 'shield-foot.obj', 'shields/' + id + '.png?v=' + revision];
  for (const name of paths) {
    const path = base + name;
    const result = await sources.shield(path);
    if (!result.ok) {
      await cancelBody(result);
      continue;
    }
    files[path] = await storeTableFile(bucket, await result.bytes(), name.endsWith('.obj') ? 'obj' : 'png');
  }
}

/** Keep all references in the catalogue stable. Only newly built tables opt into the additional map. */
export async function withTtsFiles(value: unknown, bucket: TableFileStore, sources: TtsFileSources) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return value;
  }
  const data = value as Record<string, unknown>;
  const paths = artworkPaths(data);
  const page = sources.page ?? 1;
  const end = page * TTS_FILE_PAGE_SIZE;
  const files: FileMap = {};
  try {
    Object.assign(files, await sources.resolve(paths.slice(end - TTS_FILE_PAGE_SIZE, end)));
    const faction = data.faction as { id?: string } | undefined;
    if (page === 1 && faction?.id && typeof data.shieldRevision === 'string') {
      await shieldFiles(bucket, sources, faction.id, data.shieldRevision, files);
    }
  } catch {
    /* A failed lookup must leave the original URLs usable for this game. */
    console.warn(JSON.stringify({ event: 'tts_file_resolution_failed' }));
  }
  return {
    ...(page === 1 ? data : {}),
    files,
    ...(end < paths.length && page < 32 ? { nextFilePage: page + 1 } : {}),
  };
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
