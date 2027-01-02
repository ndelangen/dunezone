import { build } from 'esbuild';
import { expect, test } from 'vite-plus/test';

/*
 * The first read of a game's address loads this whole module inside Convex's time limit, and CI holds it to that on a slowed backend (`verify-cold-directory-read.ts`).
 * `import { z } from 'zod'` keeps every Zod export, its 50 locales included, which more than doubled the module and timed that read out (#1045).
 * `import * as z from 'zod'` lets the bundler drop what nothing uses.
 */
test('opening a game address loads no unused Zod code', async () => {
  const { metafile } = await build({
    entryPoints: ['convex/playGameDirectory.ts'],
    bundle: true,
    write: false,
    metafile: true,
    format: 'esm',
    logLevel: 'silent',
  });
  const [output] = Object.values(metafile.outputs);
  const loaded = Object.entries(output!.inputs)
    .filter(([path, { bytesInOutput }]) => path.includes('/zod/v4/locales/') && bytesInOutput > 0)
    .map(([path]) => path.split('/').at(-1));
  expect(loaded).toEqual(['en.js']);
});
