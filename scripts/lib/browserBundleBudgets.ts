import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { Plugin, Rolldown } from 'vite-plus';

const DEFAULT_BYTES = 500_000;
const WEBGPU_BYTES = 1_175_000;
const DRACO_BYTES = 740_000;
const SQLITE_BYTES = 1_400_000;
/*
 * The browser-local Convex worker that tutorials and Storybook run, measured at 1.16 MB.
 * Rolldown 1.5 folds the worker's ineffective dynamic imports (convex-test's glob loaders) into its entry, so it ships as
 * one file instead of 81 chunks of 1.18 MB in all; a worker bundle shares no chunk with the page either way.
 */
const CONVEX_WORKER_BYTES = 1_200_000;
const CONVEX_WORKER = /^public\/convexStorybook_worker-[\w-]+\.js$/u;
/**
 * Three's prebuilt WebGPU modules, which `vite.config.ts` also groups into the one chunk this budget recognises.
 * Three 0.188 moved the node classes out of `three.webgpu.js` into `three.nodes.js`, which leaves `three.tsl.js` a bare re-export that the bundler can drop.
 */
export const THREE_BUILD = /\/node_modules\/three\/build\/three\.(core|webgpu|nodes|tsl)\.js$/u;
/** sql.js's asm.js build with a growing heap, SQLite as plain JavaScript for a page's own game session; `vite.config.ts` gives it a chunk of its own. */
export const SQLITE_BUILD = /\/node_modules\/sql\.js\/dist\/sql-asm-memory-growth\.js$/u;
const digest = (source: string | Uint8Array) => createHash('sha256').update(source).digest('hex');
/* Vite rewrites a direct import.meta.resolve call to a virtual module when Bun loads the dev config. */
const meta = import.meta;
const dracoDigests = new Set(
  ['draco_decoder.js', 'gltf/draco_decoder.js'].map((name) =>
    digest(readFileSync(fileURLToPath(meta.resolve(`three/examples/jsm/libs/draco/${name}`))))
  )
);

type OutputFile = Rolldown.OutputChunk | Rolldown.OutputAsset;
type Budget = { limit: number; identity: string };
const defaultBudget: Budget = { limit: DEFAULT_BYTES, identity: 'browser JavaScript' };

function isThreeWebGpuChunk(file: Rolldown.OutputChunk): boolean {
  const modules = Object.keys(file.modules).map((id) => THREE_BUILD.exec(id)?.[1]);
  return (
    modules.every((kind) => kind !== undefined) &&
    new Set(modules).size === modules.length &&
    ['core', 'webgpu', 'nodes'].every((kind) => modules.includes(kind))
  );
}

/* The largest helper the bundler adds beside sql.js; a virtual module bigger than this is code, and counts as such. */
const STUB_BYTES = 4096;

/* Vite's empty stand-ins for the Node built-ins sql.js names but never loads in a browser, and the bundler's own small helpers. */
function isBrowserStub(id: string, module: Rolldown.RenderedModule | undefined) {
  return id.includes('__vite-browser-external') || (id.startsWith('\0') && (module?.renderedLength ?? 0) <= STUB_BYTES);
}

/* The chunk holds sql.js alone, so nothing else grows under its larger budget. */
function isSqliteChunk(file: Rolldown.OutputChunk): boolean {
  const modules = Object.keys(file.modules).filter((id) => !isBrowserStub(id, file.modules[id]));
  return modules.length === 1 && SQLITE_BUILD.test(modules[0]!);
}

function payloadBudget(file: OutputFile): Budget {
  if (CONVEX_WORKER.test(file.fileName)) {
    return { limit: CONVEX_WORKER_BYTES, identity: 'browser-local Convex worker' };
  }
  if (file.type === 'chunk') {
    if (isThreeWebGpuChunk(file)) {
      return { limit: WEBGPU_BYTES, identity: 'Three WebGPU/core/nodes/TSL vendor modules' };
    }
    return isSqliteChunk(file) ? { limit: SQLITE_BYTES, identity: 'sql.js asm.js build' } : defaultBudget;
  }
  return dracoDigests.has(digest(file.source))
    ? { limit: DRACO_BYTES, identity: 'unchanged Three Draco decoder' }
    : defaultBudget;
}

function javascriptBytes(file: OutputFile): number {
  const source = file.type === 'chunk' ? file.code : file.source;
  return typeof source === 'string' ? Buffer.byteLength(source) : source.byteLength;
}

function inspectJavaScriptFile(file: OutputFile): string[] {
  const bytes = javascriptBytes(file);
  const { limit, identity } = payloadBudget(file);
  if (bytes > limit) {
    throw new Error(`${file.fileName}: ${bytes} bytes exceeds ${limit} bytes for ${identity}.`);
  }
  return limit === DEFAULT_BYTES ? [] : [`${file.fileName}: ${bytes}/${limit} bytes, ${identity}`];
}

/*
 * Script every page loads before it hydrates: the browser entry and every chunk it imports statically.
 * Measured at 1.16 MB once route loaders split with their pages, the root stopped importing the profile and faction
 * data modules, and the theme stopped importing the components it styles; the limit leaves room for ordinary growth only.
 */
const STARTUP_BYTES = 1_250_000;
/* Libraries only a lazy page needs; one in the startup closure means an import leaked into the entry's graph. */
const LAZY_ONLY = /\/node_modules\/(?:\.bun\/[^/]+\/node_modules\/)?(jsts|three|sql\.js)\//u;
/*
 * Page data modules: only a page's own chunks use them. In the startup closure one means a route definition or the
 * root kept an import (a loader left in the definition, or a local function a type names). The listed ones serve the root.
 */
const PAGE_ONLY = /\/src\/app\/db\/(?!core\/|accountBan\.ts$|playTables\.ts$|accounts\.ts$|steamSignIn\.ts$)[^?]*$/u;

function inspectStartup(bundle: Rolldown.OutputBundle): string[] {
  const chunks = new Map(
    Object.values(bundle)
      .filter((file): file is Rolldown.OutputChunk => file.type === 'chunk')
      .map((file) => [file.fileName, file])
  );
  const entries = [...chunks.values()].filter((file) => file.isEntry);
  if (!entries.length) {
    return [];
  }
  const closure = new Set<Rolldown.OutputChunk>();
  const visit = (file: Rolldown.OutputChunk | undefined) => {
    if (file && !closure.has(file)) {
      closure.add(file);
      file.imports.forEach((name) => visit(chunks.get(name)));
    }
  };
  entries.forEach(visit);
  for (const file of closure) {
    const leaked = Object.keys(file.modules).find((id) => LAZY_ONLY.test(id) || PAGE_ONLY.test(id));
    if (leaked) {
      throw new Error(`${file.fileName}: ${leaked} loads on every page; only a lazy chunk may import it.`);
    }
  }
  const bytes = [...closure].reduce((sum, file) => sum + javascriptBytes(file), 0);
  if (bytes > STARTUP_BYTES) {
    throw new Error(
      `Startup JavaScript: ${bytes} bytes exceeds ${STARTUP_BYTES} bytes, which every page loads before it hydrates.`
    );
  }
  return [`startup JavaScript: ${bytes}/${STARTUP_BYTES} bytes in ${closure.size} files`];
}

/**
 * Fail browser JavaScript growth;
 * only verified Three vendor payloads and the sql.js build have larger budgets.
 * With `startup`, the script every page loads before hydrating has a budget of its own.
 */
export function inspectBrowserJavaScript(bundle: Rolldown.OutputBundle, { startup = false } = {}): string[] {
  return [
    ...Object.values(bundle)
      .filter((file) => /\.[cm]?js$/u.test(file.fileName))
      .flatMap(inspectJavaScriptFile),
    ...(startup ? inspectStartup(bundle) : []),
  ];
}

/** `startup` budgets the app's page-load closure too; the publisher's capture bundle loads as one page and has no such split. */
export function browserBundleBudgets({ startup = false }: { startup?: boolean } = {}): Plugin {
  return {
    name: 'dunezone:browser-bundle-budgets',
    apply: 'build',
    applyToEnvironment({ name, config, logger }) {
      if (name !== 'client') {
        return false;
      }
      if (config.build.minify === false) {
        logger.info('[bundle-budget] Skipping minified delivery budgets for this unminified client build.');
        return false;
      }
      return true;
    },
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const report of inspectBrowserJavaScript(bundle, { startup })) {
          this.info(`[bundle-budget] ${report}`);
        }
      },
    },
  };
}
