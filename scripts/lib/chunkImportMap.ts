import type { Plugin, Rolldown } from 'vite-plus';

/** The client build's import map, written into every HTML document by the server entry (`src/app/server.ts`). */
export const CHUNK_IMPORT_MAP_MODULE = 'virtual:chunk-import-map';
const RESOLVED = `\0${CHUNK_IMPORT_MAP_MODULE}`;
/** Where Rolldown's `experimental.chunkImportMap` emits the map in the client output; this plugin removes it again. */
export const CHUNK_IMPORT_MAP_FILE = 'importmap.json';

type Bundle = Rolldown.OutputBundle;
type Chunk = Rolldown.OutputChunk & { viteMetadata?: { importedCss: Set<string> } };

/**
 * Stylesheets that nothing loads.
 * A chunk's CSS reaches a page three ways: the Start manifest links the CSS of the chunks the entry imports statically and of each route's split component;
 * a lazy import's preload list in client code names the rest, by file or, with the import map on, by key.
 * Vite writes those lists only when it knows about the import map (`build.chunkImportMap`);
 * with the bare Rolldown flag every lazy chunk's CSS was dropped this way.
 */
export function unreferencedStylesheets(bundle: Bundle, importMap: string): string[] {
  const chunks = Object.values(bundle).filter((file): file is Chunk => file.type === 'chunk');
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
  const linkedChunks = new Set<string>();
  const stack = chunks
    .filter((chunk) => chunk.isEntry || chunk.facadeModuleId?.includes('tsr-split'))
    .map((chunk) => chunk.fileName);
  while (stack.length > 0) {
    const name = stack.pop()!;
    if (linkedChunks.has(name)) {
      continue;
    }
    linkedChunks.add(name);
    stack.push(...(byName.get(name)?.imports ?? []));
  }
  const linked = new Set([...linkedChunks].flatMap((name) => [...(byName.get(name)?.viteMetadata?.importedCss ?? [])]));
  const keyOf = new Map(
    Object.entries((JSON.parse(importMap) as { imports: Record<string, string> }).imports).map(([key, file]) => [
      file.replace(/^\//u, ''),
      key.replace(/^\//u, ''),
    ])
  );
  const code = chunks.map((chunk) => chunk.code).join('\n');
  return Object.values(bundle)
    .filter((file) => file.type === 'asset' && file.fileName.endsWith('.css'))
    .map((file) => file.fileName)
    .filter((name) => !linked.has(name) && !code.includes(name) && !code.includes(keyOf.get(name) ?? name));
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
      if (this.environment?.name !== 'ssr' || this.environment.config.command !== 'build') {
        return 'export default null;';
      }
      if (clientImportMap === null) {
        throw new Error(
          'The server build needs the client build’s chunk import map; build the client environment first.'
        );
      }
      return `export default ${JSON.stringify(clientImportMap)};`;
    },
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        if (this.environment?.name !== 'client') {
          return;
        }
        const asset = bundle[CHUNK_IMPORT_MAP_FILE];
        if (asset?.type !== 'asset') {
          throw new Error(`The client build emitted no ${CHUNK_IMPORT_MAP_FILE}; is build.chunkImportMap on?`);
        }
        const importMap = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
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
