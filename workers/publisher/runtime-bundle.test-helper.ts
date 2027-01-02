import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { build } from 'esbuild';

type RuntimeModule = { type: 'ESModule' | 'CompiledWasm' | 'Data'; path: string; contents: Uint8Array };

/**
 * Bundles a small Worker entry the way Wrangler does, for a Miniflare runtime test: WASM and font imports stay separate modules, and the entry comes first in the list.
 * Callers remove the returned directory when done.
 */
export async function bundleRuntimeWorker(
  contents: string,
  prefix: string
): Promise<{ directory: string; modules: RuntimeModule[] }> {
  const directory = await mkdtemp(path.join(tmpdir(), prefix));
  const binaryModules: RuntimeModule[] = [];
  const output = await build({
    stdin: { contents, resolveDir: import.meta.dirname, sourcefile: `${prefix}entry.ts` },
    bundle: true,
    format: 'esm',
    platform: 'browser',
    /* Match Wrangler's package conditions. */
    conditions: ['workerd', 'worker', 'browser'],
    target: 'es2022',
    write: false,
    outdir: directory,
    entryNames: 'index',
    external: ['node:*'],
    jsx: 'automatic',
    plugins: [
      {
        name: 'worker-binary-modules',
        setup(builder) {
          builder.onResolve({ filter: /\.(wasm|woff)$/ }, async (args) => {
            if (args.pluginData?.binary) {
              return undefined;
            }
            const { path: source, errors } = await builder.resolve(args.path, {
              resolveDir: args.resolveDir,
              kind: args.kind,
              pluginData: { binary: true },
            });
            if (errors.length > 0) {
              return { errors };
            }
            const name = path.basename(source);
            binaryModules.push({
              type: source.endsWith('.wasm') ? 'CompiledWasm' : 'Data',
              path: path.join(directory, name),
              contents: await readFile(source),
            });
            return { path: './' + name, external: true };
          });
        },
      },
    ],
  });
  const modules: RuntimeModule[] = [
    ...output.outputFiles.map((file) => ({ type: 'ESModule' as const, path: file.path, contents: file.contents })),
    ...binaryModules,
  ];
  /* The entry must be first when the module list is explicit. */
  modules.sort((a, b) => Number(b.path.endsWith('index.js')) - Number(a.path.endsWith('index.js')));
  return { directory, modules };
}
