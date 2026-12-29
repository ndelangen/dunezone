import type { Plugin, Rolldown } from 'vite-plus';

/** The client build's import map, written into every HTML document by the server entry (`src/app/routes/server.ts`). */
const CHUNK_IMPORT_MAP_MODULE = 'virtual:chunk-import-map';
const RESOLVED = `\0${CHUNK_IMPORT_MAP_MODULE}`;
/** Where Rolldown's `experimental.chunkImportMap` emits the map in the client output; this plugin removes it again. */
export const CHUNK_IMPORT_MAP_FILE = 'importmap.json';

/** Vite's helper for lazy imports, which preloads each import's chunks and stylesheets. */
const PRELOAD_HELPER = '\0vite/preload-helper.js';
/** How the helper turns a preload list's key into a file: by the browser's own import map lookup. */
const NATIVE_RESOLVE = 'if (import.meta.resolve) return new URL(import.meta.resolve(specifier));';
/*
 * Chrome and Edge 89 to 104 apply import maps to imports but have no `import.meta.resolve`,
 * so the helper's fallback asked for the key itself, a file no server has, and every lazy page's stylesheet failed there (DUNEZONE-17).
 * This looks the key up in the document's own import map first.
 */
const MAP_RESOLVE = `${NATIVE_RESOLVE}
			const importMap = (globalThis.__dunezoneImportMap ??= JSON.parse(document.querySelector('script[type="importmap"]')?.textContent || '{}').imports || {});
			if (importMap[specifier]) return new URL(importMap[specifier], location.href);`;

/** The preload helper with the import map lookup added to its fallback; throws when Vite's helper no longer reads as expected. */
export function withImportMapFallback(helper: string): string {
  if (!helper.includes(NATIVE_RESOLVE)) {
    throw new Error(
      "Vite's preload helper changed: it no longer resolves preload keys with import.meta.resolve as chunkImportMap.ts expects."
    );
  }
  return helper.replace(NATIVE_RESOLVE, MAP_RESOLVE);
}

type Bundle = Rolldown.OutputBundle;
type Chunk = Rolldown.OutputChunk & { viteMetadata?: { importedCss: Set<string> } };

/**
 * Stylesheets that nothing loads.
 * A chunk's CSS reaches a page three ways: the Start manifest links the CSS of the chunks the entry imports statically and of each route's split component;
 * a lazy import's preload list in client code names the rest, by file or, with the import map on, by key.
 * Vite writes those lists only when it knows about the import map (`build.chunkImportMap`);
 * with the bare Rolldown flag every lazy chunk's CSS was dropped this way.
 */
function unreferencedStylesheets(bundle: Bundle, importMap: string): string[] {
  const chunks = Object.values(bundle).filter((file): file is Chunk => file.type === 'chunk');
  const linked = linkedStylesheets(chunks);
  const keyOf = importMapKeys(importMap);
  const code = chunks.map((chunk) => chunk.code).join('\n');
  return Object.values(bundle)
    .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
    .map((file) => file.fileName)
    .filter((name) => !linked.has(name) && !code.includes(name) && !code.includes(keyOf.get(name) ?? name));
}

/** The CSS of every chunk the entries and the route components import statically, which the Start manifest links. */
function linkedStylesheets(chunks: Chunk[]): Set<string> {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const seen = new Set<string>();
  const stack = chunks.filter(isLinkedRoot).map((chunk) => chunk.fileName);
  for (let name = stack.pop(); name !== undefined; name = stack.pop()) {
    if (!seen.has(name)) {
      seen.add(name);
      stack.push(...(byName.get(name)?.imports ?? []));
    }
  }
  return new Set([...seen].flatMap((name) => [...(byName.get(name)?.viteMetadata?.importedCss ?? [])]));
}

function isLinkedRoot(chunk: Chunk): boolean {
  return chunk.isEntry || Boolean(chunk.facadeModuleId?.includes('tsr-split'));
}

/** Each file the import map points at, by output path, with the key client code imports it by. */
function importMapKeys(importMap: string): Map<string, string> {
  const { imports } = JSON.parse(importMap) as { imports: Record<string, string> };
  return new Map(Object.entries(imports).map(([key, file]) => [file.replace(/^\//u, ''), key.replace(/^\//u, '')]));
}

/** The import map Rolldown emitted into the client bundle. */
function emittedImportMap(bundle: Bundle): string {
  const asset = bundle[CHUNK_IMPORT_MAP_FILE];
  if (asset?.type !== 'asset') {
    throw new Error(`The client build emitted no ${CHUNK_IMPORT_MAP_FILE}; is build.chunkImportMap on?`);
  }
  return typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
}

/**
 * Hands the client build's chunk import map to the server build.
 *
 * With the import map on, chunks import each other by a key that names the chunk without its content hash, and the document's import map points each key at the deployed file.
 * A release then renames only the files whose code changed, instead of every file that imports one of them (one change to the Play table renamed 237 of 735 files).
 * Googlebot's renderer keeps the files it fetched by URL, so unchanged names cost it nothing on the next crawl.
 *
 * The client environment builds first.
 * This plugin runs after Vite's own (which reads the map to write lazy-import preload lists), takes the map out of the bundle, and serves it to the server build as a string.
 * The client bundle itself gets `null`;
 * dev has no map.
 */
export function chunkImportMap(): Plugin {
  let clientImportMap: string | null = null;
  return {
    name: 'dunezone:chunk-import-map',
    enforce: 'post',
    resolveId(id) {
      return id === CHUNK_IMPORT_MAP_MODULE ? RESOLVED : null;
    },
    load(id) {
      if (id !== RESOLVED) {
        return null;
      }
      if (!isServerBuild(this.environment)) {
        return 'export default null;';
      }
      if (clientImportMap === null) {
        throw new Error(
          'The server build needs the client build’s chunk import map; build the client environment first.'
        );
      }
      return `export default ${JSON.stringify(clientImportMap)};`;
    },
    transform(code, id) {
      if (id !== PRELOAD_HELPER || this.environment?.name !== 'client' || this.environment.config.command !== 'build') {
        return null;
      }
      return { code: withImportMapFallback(code), map: null };
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        if (this.environment?.name !== 'client') {
          return;
        }
        const importMap = emittedImportMap(bundle);
        const orphans = unreferencedStylesheets(bundle, importMap);
        if (orphans.length > 0) {
          throw new Error(`No page would load these stylesheets: ${orphans.join(', ')}`);
        }
        clientImportMap = importMap;
        delete bundle[CHUNK_IMPORT_MAP_FILE];
      },
    },
  };
}

function isServerBuild(environment: { name: string; config: { command: string } } | undefined): boolean {
  return environment?.name === 'ssr' && environment.config.command === 'build';
}
