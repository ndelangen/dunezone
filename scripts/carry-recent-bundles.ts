/**
 * Copies the browser files of each release that was live within the last day into this deploy's Static Assets, so a tab opened before the deploy can still load its own chunks (see scripts/lib/recent-bundles.ts).
 *
 * It reads them back from the live site, which serves them because the deploy before carried them too.
 * A file or list the site cannot give is skipped with a warning: a tab that needed it falls back to reloading, as it did before, and the deploy goes on.
 *
 * Usage: bun run ./scripts/carry-recent-bundles.ts <release> [origin]
 */
import { existsSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import {
  RELEASE_BUNDLES_PATH,
  isBundleFile,
  parseReleaseBundleHistory,
  planCarriedBundles,
} from './lib/recent-bundles';

const FETCH_TIMEOUT_MS = 20_000;
const CONCURRENCY = 16;

const [release, origin = 'https://dune.zone'] = process.argv.slice(2);
if (!release) {
  throw new Error('Usage: carry-recent-bundles.ts <release> [origin]');
}
const assets = path.resolve(import.meta.dir, '../workers/publisher/dist');
const publicDirectory = path.join(assets, 'public');
if (!existsSync(publicDirectory)) {
  throw new Error(`The assembled release has no public directory: ${publicDirectory}`);
}

function warn(message: string) {
  console.log(`::warning::${message}`);
}

async function get(url: string): Promise<Response | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    return response.ok ? response : null;
  } catch {
    return null;
  }
}

const listed = await get(new URL(`/${RELEASE_BUNDLES_PATH}`, origin).href);
let published = null;
if (listed) {
  published = parseReleaseBundleHistory(await listed.json().catch(() => null));
}
if (!published) {
  warn(`No earlier release list at ${origin}/${RELEASE_BUNDLES_PATH}; this deploy carries only its own files`);
}

const own = readdirSync(publicDirectory).filter(isBundleFile);
const plan = planCarriedBundles(published, { release, files: own }, Date.now());

let carried = 0;
const missing: string[] = [];
const queue = [...plan.carry];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
      const response = await get(new URL(`/public/${file}`, origin).href);
      if (!response) {
        missing.push(file);
        continue;
      }
      writeFileSync(path.join(publicDirectory, file), new Uint8Array(await response.arrayBuffer()));
      carried += 1;
    }
  })
);
if (missing.length > 0) {
  warn(`${missing.length} earlier files were not served by ${origin}, for example ${missing.slice(0, 3).join(', ')}`);
}
writeFileSync(path.join(assets, RELEASE_BUNDLES_PATH), JSON.stringify(plan.history));

console.log(
  JSON.stringify({
    ok: true,
    release,
    ownFiles: own.length,
    carriedReleases: plan.history.releases.length - 1,
    carriedFiles: carried,
    missingFiles: missing.length,
  })
);
