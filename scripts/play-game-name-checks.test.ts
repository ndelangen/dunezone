import { realpathSync } from 'node:fs';

import RELEASE_SYNC from '@jitl/quickjs-wasmfile-release-sync';
import { build } from 'esbuild';
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import { expect, test } from 'vite-plus/test';

/* QuickJS reproduces the capture limit that stopped game creation in production. V8 accepts the old patterns. */
test('QuickJS loads the game name checks and evaluates names and address suffixes', async () => {
  const { outputFiles } = await build({
    entryPoints: [realpathSync(new URL('../convex/lib/playGameNameChecks.ts', import.meta.url))],
    bundle: true,
    format: 'iife',
    globalName: 'checks',
    write: false,
  });
  const quickJS = await newQuickJSWASMModuleFromVariant(RELEASE_SYNC);
  const result = quickJS.evalCode(`${outputFiles[0]!.text}
    ({
      ordinaryName: checks.hasLocalPlayGameProfanity("Spice harvest"),
      disguisedWord: checks.hasLocalPlayGameProfanity("sh...it"),
      numberedAddress: checks.acceptsPlayGameAddress("dune", "dune-2"),
      offensiveSuffix: checks.acceptsPlayGameAddress("dune", "dune-xshitx"),
    })
  `);
  expect(result).toEqual({ ordinaryName: false, disguisedWord: true, numberedAddress: true, offensiveSuffix: false });
});
