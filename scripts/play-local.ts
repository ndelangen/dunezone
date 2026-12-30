import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { constants, tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

import { loadProfileSchema } from '../src/shared/play/loadProfile';
import { LOCAL_ISOLATED_GIT_SHA } from '../workers/game/localRuntime';
import { loopbackOrigin } from './lib/isolated-stack';
import { nodeExecutable } from './node-executable';
import { runnerProfiles } from './play-load/profiles';

const root = path.resolve(import.meta.dirname, '..');
const { values } = parseArgs({
  options: {
    'convex-url': { type: 'string' },
    'convex-site-url': { type: 'string' },
    'game-convex-url': { type: 'string' },
    port: { type: 'string', default: '8787' },
    'skip-build': { type: 'boolean', default: false },
    'skip-generate': { type: 'boolean', default: false },
    /* Builds for these origins and exits, so a launcher can build while it boots the backend and start the Worker later with --skip-build. */
    'build-only': { type: 'boolean', default: false },
    'load-profile': { type: 'string' },
  },
});
/*
 * A load run on an expanded profile starts the game Worker from its load entry, which lays out every fixture on that profile.
 * The baseline keeps the production Worker, and production never runs the entry.
 */
const requested = values['load-profile'];
if (requested !== undefined && !runnerProfiles.includes(requested as (typeof runnerProfiles)[number])) {
  throw new Error(`--load-profile must be one of ${runnerProfiles.join(', ')}.`);
}
const loadProfile =
  requested === undefined || requested === 'baseline' ? undefined : loadProfileSchema.parse(requested);

const convexUrl = loopbackOrigin(values['convex-url'], '--convex-url');
const convexSiteUrl = loopbackOrigin(values['convex-site-url'], '--convex-site-url');
const gameConvexUrl = loopbackOrigin(values['game-convex-url'] ?? convexUrl, '--game-convex-url');
const port = Number(values.port);
if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) {
  throw new Error('--port must be between 1 and 65535.');
}
if (values['build-only'] && values['skip-build']) {
  throw new Error('Choose --build-only or --skip-build, not both.');
}
const origin = `http://127.0.0.1:${port}`;
if ([convexUrl, convexSiteUrl, gameConvexUrl].includes(origin)) {
  throw new Error('The publisher needs its own port.');
}
const node = nodeExecutable();

const environment: NodeJS.ProcessEnv = { ...process.env, VITE_CONVEX_URL: convexUrl, VITE_E2E_LOCAL_AUTH: 'true' };
for (const key of Object.keys(environment)) {
  if (/^(CLOUDFLARE_|CF_|CONVEX_)/u.test(key)) {
    delete environment[key];
  }
}
environment.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV = 'false';
environment.CLOUDFLARE_INCLUDE_PROCESS_ENV = 'false';
environment.WRANGLER_SEND_METRICS = 'false';

/** A child's exit as a shell reports it: its code, or 128 plus the signal that killed it, so a crash never reads as success. */
function exitStatus(code: number | null, signal: NodeJS.Signals | null) {
  return code ?? (signal ? 128 + (constants.signals[signal] ?? 0) : 1);
}

/** Runs one build step, passing a stop on to it so a launcher that gives up on the build leaves nothing writing to the outputs. */
async function command(args: string[]) {
  const child = spawn(process.execPath, args, { cwd: root, env: environment, stdio: 'inherit' });
  const stop = (signal: NodeJS.Signals) => child.kill(signal);
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
  try {
    await new Promise<void>((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (code, signal) =>
        code === 0 ? resolve() : reject(new Error(`bun ${args.join(' ')} exited ${exitStatus(code, signal)}`))
      );
    });
  } finally {
    process.removeListener('SIGINT', stop);
    process.removeListener('SIGTERM', stop);
  }
}

/**
 * Sets each asset's access time a millisecond after its modification time, before Wrangler starts watching the directory.
 * On macOS Wrangler's asset watcher runs on FSEvents, which can report the build's writes, above all each file of a directory tree that `cpSync` clones, seconds after the watcher has started.
 * The watcher counts a reported file as changed when its modification time moved or when its access time is not after its modification time, and each change reloads the local server, which drops every socket (#1343).
 * With every access time after its modification time, a late report of a build write meets neither condition and changes nothing.
 * The time is set rather than left to a read, because APFS keeps an access time that equals the modification time through a read.
 */
function markAssetsRead(directory: string) {
  for (const entry of readdirSync(directory, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const file = path.join(entry.parentPath, entry.name);
      const { mtimeMs } = statSync(file);
      utimesSync(file, (mtimeMs + 1) / 1000, mtimeMs / 1000);
    }
  }
}

if (!values['skip-build']) {
  if (values['skip-generate']) {
    const generated = ['public/m', 'public/image', 'public/vector'];
    const missing = generated.filter((relative) => !existsSync(path.join(root, relative)));
    if (missing.length > 0) {
      throw new Error(
        `--skip-generate needs generate:images and generate:vectors output; missing ${missing.join(', ')}.`
      );
    }
  } else {
    await command(['run', 'generate:images', '--if-stale']);
    await command(['run', 'generate:vectors']);
  }
  await command(['run', 'generate:objs']);
  await command(['run', 'publisher:assets']);
}
if (values['build-only']) {
  process.exit(0);
}
const assets = path.join(root, 'workers/publisher/dist');
const renderer = path.join(root, 'workers/publisher/runtime-generated/rulebook-html-renderer.mjs');
if (!existsSync(path.join(assets, 'index.html')) || !existsSync(renderer)) {
  throw new Error('Publisher assets are missing. Run without --skip-build to create the local-auth build.');
}
markAssetsRead(assets);

const runtime = mkdtempSync(path.join(tmpdir(), 'dunezone-play-local-'));
const suffix = randomUUID();
const gameName = `dunezone-game-local-${suffix}`;
const publisher = JSON.parse(readFileSync(path.join(root, 'workers/publisher/wrangler.jsonc'), 'utf8'));
const game = JSON.parse(readFileSync(path.join(root, 'workers/game/wrangler.jsonc'), 'utf8'));
const local = {
  workers_dev: false,
  preview_urls: false,
  routes: [],
  dev: {
    ip: '127.0.0.1',
    port,
    inspector_port: 0,
    local_protocol: 'http',
  },
};
Object.assign(publisher, local, {
  name: `dunezone-publisher-local-${suffix}`,
  main: path.join(root, 'workers/publisher/index.ts'),
  alias: {
    'rulebook-html-renderer-runtime': renderer,
    'application-ssr-runtime': path.join(root, 'dist/server/server.js'),
  },
  assets: { ...publisher.assets, directory: assets },
  services: [{ binding: 'GAME_SERVICE', service: gameName }],
  triggers: { crons: [] },
  vars: {
    ...publisher.vars,
    PUBLIC_BASE_URL: origin,
    USER_IMAGE_PUBLIC_BASE_URL: origin,
    CAPTURE_BASE_URL: origin,
    CONVEX_CLOUD_BASE_URL: convexUrl,
    CONVEX_AUTH_BASE_URL: convexSiteUrl,
    CONVEX_EXECUTOR_BASE_URL: `${convexSiteUrl}/asset-publishing/executor`,
    CONVEX_RENDER_URL: `${convexSiteUrl}/asset-publishing/render`,
    GIT_SHA: LOCAL_ISOLATED_GIT_SHA,
    ASSET_PUBLISHER_EXECUTOR_SECRET: 'isolated-local-executor-not-for-deployment',
  },
});
delete publisher.secrets;
publisher.r2_buckets = publisher.r2_buckets.map((binding: { binding: string }) => ({
  binding: binding.binding,
  bucket_name: `${binding.binding.toLowerCase().replaceAll('_', '-')}-${suffix}`,
  remote: false,
}));
Object.assign(game, local, {
  name: gameName,
  main: path.join(root, loadProfile ? 'workers/game/load-entry.ts' : 'workers/game/index.ts'),
  vars: {
    CONVEX_URL: gameConvexUrl,
    APPLICATION_ORIGIN: origin,
    GIT_SHA: LOCAL_ISOLATED_GIT_SHA,
    ...(loadProfile ? { LOAD_PROFILE: loadProfile } : {}),
  },
});
const publisherConfig = path.join(runtime, 'publisher.json');
const gameConfig = path.join(runtime, 'game.json');
writeFileSync(publisherConfig, JSON.stringify(publisher, null, 2));
writeFileSync(gameConfig, JSON.stringify(game, null, 2));
writeFileSync(
  path.join(runtime, 'runtime.json'),
  JSON.stringify({ origin, convexUrl, convexSiteUrl, gameConvexUrl }, null, 2)
);
environment.WRANGLER_REGISTRY_PATH = path.join(runtime, 'registry');
/*
 * The table models put the build over 10,000 files. On macOS, one watcher per
 * file can leave Wrangler unable to spawn workerd (EBADF). Poll only in this
 * local launcher. Chokidar uses a separate interval for binary assets.
 */
if (process.platform === 'darwin') {
  environment.CHOKIDAR_USEPOLLING = 'true';
  environment.CHOKIDAR_INTERVAL = '5000';
}
console.log(`Isolated Play: ${origin}; Convex ${convexUrl}; game authorization ${gameConvexUrl}`);
console.log(`Local state/configuration: ${runtime}. Removed when this runner stops.`);

const child = spawn(
  node,
  [
    /* Wrangler passes Node's flags on to the process that runs workerd, where this records how workerd exits. */
    '--import',
    pathToFileURL(path.join(root, 'scripts/workerd-exit-record.ts')).href,
    path.join(root, 'node_modules/wrangler/bin/wrangler.js'),
    'dev',
    '--local',
    '--config',
    publisherConfig,
    '--config',
    gameConfig,
    '--persist-to',
    path.join(runtime, 'state'),
    '--ip',
    '127.0.0.1',
    '--port',
    String(port),
    '--inspector-port',
    '0',
  ],
  { cwd: runtime, env: environment, stdio: 'inherit' }
);
const stop = () => child.kill('SIGTERM');
process.once('SIGINT', stop);
process.once('SIGTERM', stop);
try {
  const exitCode = await new Promise<number>((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code, signal) => resolve(exitStatus(code, signal)));
  });
  process.exitCode = exitCode;
} finally {
  process.removeListener('SIGINT', stop);
  process.removeListener('SIGTERM', stop);
  rmSync(runtime, { recursive: true, force: true });
}
