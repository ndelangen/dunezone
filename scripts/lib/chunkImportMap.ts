import type { Plugin } from 'vite';

/** The client build's import map, rendered into the document by the root route (`src/app/routes/__root.tsx`). */
export const CHUNK_IMPORT_MAP_MODULE = 'virtual:chunk-import-map';
const RESOLVED = `\0${CHUNK_IMPORT_MAP_MODULE}`;
/** Where Rolldown's `experimental.chunkImportMap` emits the map in the client output; this plugin removes it again. */
export const CHUNK_IMPORT_MAP_FILE = 'importmap.json';

/**
 * Hands the client build's chunk import map to the server build.
 *
 * With `experimental.chunkImportMap`, chunks import each other by a key that hashes only their own code, and the document's import map points each key at the file that is deployed.
 * A release then renames only the files whose code changed, instead of every file that imports one of them (one change to the Play table renamed 237 of 735 files).
 * Googlebot's renderer keeps the files it fetched by URL, so unchanged names cost it nothing on the next crawl.
 *
 * The client environment builds first;
 * its map is captured from the bundle here and served to the server build as a string.
 * The client bundle itself gets `null`: the browser reads the map back from the document it hydrates.
 */
export function chunkImportMap(): Plugin {
  let clientImportMap: string | null = null;
  return {
    name: 'dunezone:chunk-import-map',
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
    generateBundle(_options, bundle) {
      if (this.environment?.name !== 'client') {
        return;
      }
      const asset = bundle[CHUNK_IMPORT_MAP_FILE];
      /* Builds that reuse this config without the import map, such as Storybook's, have nothing to hand over. */
      if (asset?.type !== 'asset') {
        return;
      }
      clientImportMap = typeof asset.source === 'string' ? asset.source : new TextDecoder().decode(asset.source);
      delete bundle[CHUNK_IMPORT_MAP_FILE];
    },
  };
}
