import { createServerEntry, createStartHandler, defaultStreamHandler } from '@tanstack/react-start/server';
import importMap from 'virtual:chunk-import-map';

import { withImportMap } from './serverImportMap';

const handler = createStartHandler(defaultStreamHandler);

/**
 * TanStack Start's default server entry, plus the client build's chunk import map at the top of every HTML document
 * (scripts/lib/chunkImportMap.ts).
 * Prerendered pages and the SPA shell pass through here too.
 */
export default createServerEntry({
  fetch: async (...args: Parameters<typeof handler>) =>
    withImportMap(await handler(...args), importMap, args[0].headers.get('X-Application-Nonce')),
});
