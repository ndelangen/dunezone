import { fileURLToPath } from 'node:url';

import { parseSync, transformWithOxc } from 'vite-plus';
import type { Plugin } from 'vite-plus';

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/;
const WORKER_PACKAGE_PATHS = [
  '/node_modules/@auth/core/',
  '/node_modules/@convex-dev/aggregate/',
  '/node_modules/@convex-dev/auth/',
  '/node_modules/@convex-dev/batch-worker/',
  '/node_modules/@convex-dev/migrations/',
  '/node_modules/@convex-dev/rate-limiter/',
  '/node_modules/@oslojs/',
  '/node_modules/@panva/hkdf/',
  '/node_modules/cookie/',
  '/node_modules/convex/',
  '/node_modules/convex-helpers/',
  '/node_modules/convex-test/',
  '/node_modules/jose/',
  '/node_modules/lucia/',
  '/node_modules/oauth4webapi/',
  '/node_modules/preact/',
  '/node_modules/preact-render-to-string/',
  '/node_modules/unicode-segmenter/',
  '/node_modules/zod/',
];

function containsNativeAsync(value: unknown, seen = new Set<object>()): boolean {
  if (!value || typeof value !== 'object') {
    return false;
  }
  if (seen.has(value)) {
    return false;
  }
  seen.add(value);
  const node = value as Record<string, unknown>;
  if (node.type === 'AwaitExpression' || node.async === true) {
    return true;
  }
  return Object.values(node).some((child) => containsNativeAsync(child, seen));
}

function assertNoNativeAsync(code: string, filename: string) {
  const { program } = parseSync(filename, code, { lang: 'js', sourceType: 'module' });
  if (containsNativeAsync(program)) {
    throw new Error(`The Convex Storybook worker retained native async syntax in ${filename}.`);
  }
}

/* Coverage also transforms the publisher entry, whose batch PDF setup uses top-level await.
   The browser target supports it; the Convex worker closure still lowers async to es2016 below. */
export const convexWorkerOxc = { target: 'es2022' } as const;

export const convexWorkerOptimizeDeps = {
  /* Optimized dependencies bypass Vite's Oxc transform and retain native await.
     Keep the complete Convex server closure on the transform path. */
  exclude: [
    '@auth/core',
    '@auth/core/providers/discord',
    '@auth/core/providers/google',
    '@convex-dev/aggregate',
    '@convex-dev/auth/providers/ConvexCredentials',
    '@convex-dev/auth/providers/Password',
    '@convex-dev/auth/server',
    '@convex-dev/batch-worker',
    '@convex-dev/migrations',
    '@convex-dev/rate-limiter',
    'convex/react',
    'convex/server',
    'convex/values',
    'convex-helpers',
    'convex-helpers/server/customFunctions',
    'convex-helpers/server/triggers',
    'convex-helpers/server/zod4',
    'convex-helpers/validators',
    'convex-test',
  ],
  /* @noble/hashes (src/shared/sha256.ts) signs card identities for the game engine's browser host, which the Play sandbox story loads with the game table. */
  include: [
    '@auth/core > cookie',
    'zone.js',
    '@noble/hashes/hmac.js',
    '@noble/hashes/sha2.js',
    '@noble/hashes/utils.js',
  ],
};

export const convexWorkerAliases = {
  'node:async_hooks': fileURLToPath(new URL('./async-hooks.ts', import.meta.url)),
};

function isolateConvexTestStorageUrls(): Plugin {
  return {
    name: 'dunezone:isolate-convex-test-storage-urls',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('/convex-test/dist/index.js')) {
        return undefined;
      }
      return code
        .replaceAll('https://some-deployment.convex.cloud', 'https://storybook.invalid')
        .replaceAll('https://some.convex.site', 'https://storybook.invalid');
    },
  };
}

/**
 * Convex's client names example deployment addresses in its error messages.
 * A published Storybook must name no Convex deployment, and its clients only reach the story worker, so those words are rewritten to addresses that cannot resolve.
 */
export function isolateConvexClientUrls(): Plugin {
  return {
    name: 'dunezone:isolate-convex-client-urls',
    enforce: 'pre',
    apply: 'build',
    transform(code, id) {
      if (!/[/\\]node_modules[/\\]convex[/\\]dist[/\\]/.test(id)) {
        return undefined;
      }
      if (!code.includes('.convex.cloud') && !code.includes('.convex.site')) {
        return undefined;
      }
      return code
        .replaceAll('.convex.cloud', '.convex-cloud.invalid')
        .replaceAll('.convex.site', '.convex-site.invalid');
    },
  };
}

/**
 * Lowers every async function that can enter the Convex Storybook worker.
 * Storybook itself keeps a modern target so Convex BigInt values remain valid.
 */
function lowerConvexWorkerAsync({
  serveOnly = false,
  verifyBundle = false,
}: { serveOnly?: boolean; verifyBundle?: boolean } = {}): Plugin {
  return {
    name: 'dunezone:lower-convex-worker-async',
    apply: serveOnly ? 'serve' : undefined,
    enforce: 'pre',
    async transform(code, id) {
      const filename = id.split('?', 1)[0];
      const belongsToWorkerClosure =
        filename.includes('/convex/') ||
        filename.includes('/src/shared/') ||
        filename.endsWith('/src/app/db/storybook/convexStorybook.worker.ts') ||
        WORKER_PACKAGE_PATHS.some((packagePath) => filename.includes(packagePath));
      if (!belongsToWorkerClosure || !SCRIPT_FILE.test(filename)) {
        return undefined;
      }
      const result = await transformWithOxc(code, filename, { target: 'es2016' });
      assertNoNativeAsync(result.code, filename);
      return { code: result.code, map: result.map };
    },
    generateBundle(_options, bundle) {
      if (!verifyBundle) {
        return;
      }
      for (const [filename, output] of Object.entries(bundle)) {
        if (output.type === 'chunk') {
          try {
            assertNoNativeAsync(output.code, filename);
          } catch (error) {
            const modules = Object.keys(output.modules).join(', ');
            throw new Error(`${error instanceof Error ? error.message : String(error)} Sources: ${modules}`);
          }
        }
      }
    },
  };
}

export function convexWorkerServePlugins(): Plugin[] {
  return [lowerConvexWorkerAsync({ serveOnly: true })];
}

export function convexWorkerBuildPlugins(): Plugin[] {
  return [lowerConvexWorkerAsync({ verifyBundle: true }), isolateConvexTestStorageUrls()];
}
