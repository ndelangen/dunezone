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
/* All downloads together stop after this, so a slow live site costs the deploy minutes, not its two-hour job limit. */
const CARRY_DEADLINE_MS = 10 * 60_000;
const deadline = Date.now() + CARRY_DEADLINE_MS;

function pastDeadline() {
  return Date.now() >= deadline;
}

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

const ATTEMPTS = 3;

/* A body read is part of the attempt, so a connection that drops mid-file is retried like one that never connected. */
async function get(url: string): Promise<{ status: number; bytes: Uint8Array | null }> {
  let status = 0;
  for (let attempt = 1; attempt <= ATTEMPTS; attempt += 1) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) {
      break;
    }
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(Math.min(FETCH_TIMEOUT_MS, remaining)) });
      status = response.status;
      if (response.ok) {
        return { status, bytes: new Uint8Array(await response.arrayBuffer()) };
      }
      await response.body?.cancel();
      if (status === 404) {
        return { status, bytes: null };
      }
    } catch {
      status = 0;
    }
    await new Promise((resolve) => setTimeout(resolve, Math.min(attempt * 1000, Math.max(0, deadline - Date.now()))));
  }
  return { status, bytes: null };
}

const listed = await get(new URL(`/${RELEASE_BUNDLES_PATH}`, origin).href);
let published = null;
if (listed.bytes) {
  try {
    published = parseReleaseBundleHistory(JSON.parse(new TextDecoder().decode(listed.bytes)));
  } catch {
    published = null;
  }
}
if (!published) {
  /* A deploy must still be able to ship a fix while the live site misbehaves, so this warns rather than fails. */
  warn(
    `No earlier release list at ${origin}/${RELEASE_BUNDLES_PATH} (status ${listed.status}); ` +
      'this deploy carries only its own files, so tabs on earlier releases will reload'
  );
}

const own = readdirSync(publicDirectory, { withFileTypes: true })
  .filter((entry) => entry.isFile() && isBundleFile(entry.name))
  .map((entry) => entry.name);
const plan = planCarriedBundles(published, { release, files: own }, Date.now());

let carried = 0;
const missing: string[] = [];
const queue = [...plan.carry];
await Promise.all(
  Array.from({ length: CONCURRENCY }, async () => {
    for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
      if (pastDeadline()) {
        missing.push(file);
        continue;
      }
      const { bytes } = await get(new URL(`/public/${file}`, origin).href);
      if (!bytes) {
        missing.push(file);
        continue;
      }
      writeFileSync(path.join(publicDirectory, file), bytes);
      carried += 1;
    }
  })
);
if (missing.length > 0) {
  warn(
    `${missing.length} earlier files were not carried from ${origin} (not served, or past the ${CARRY_DEADLINE_MS / 60_000} min limit), for example ${missing.slice(0, 3).join(', ')}`
  );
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
