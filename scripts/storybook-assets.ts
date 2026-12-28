/**
 * Brings every generated asset Storybook serves up to date before it starts, so no story shows a blank icon or a grey card.
 *
 * Bun run generate:storybook-assets
 *
 * public/m and public/image come from generate:images, which keeps its own stamp (`--if-stale`).
 * public/vector and public/obj come from generate:vectors and generate:objs;
 * each is regenerated when its tree is missing or its inputs changed since the stamp this script left beside the images' one.
 * A fresh worktree therefore gets all four, and a branch that changes a vector gets it redrawn, while a start with nothing changed only hashes the inputs.
 * A generator that fails stops here with a non-zero exit when its art is missing, so Storybook never starts on blank art;
 * with the art of an earlier run present it warns and goes on.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { digestOf, OBJ_INPUTS, VECTOR_INPUTS } from './tts/media';

const repoRoot = path.resolve(import.meta.dirname, '..');

type Generated = Readonly<{ script: string; output: string; stamp: string; inputs: readonly string[] }>;

const GENERATED: readonly Generated[] = [
  {
    script: 'generate:vectors',
    output: 'public/vector',
    stamp: '.cache/media/vector-stamp',
    inputs: [...VECTOR_INPUTS, 'scripts/generate-vectors.ts'],
  },
  {
    script: 'generate:objs',
    output: 'public/obj',
    stamp: '.cache/media/obj-stamp',
    inputs: OBJ_INPUTS,
  },
];

/**
 * Runs one generator.
 * A failure stops Storybook only when the art it makes is missing;
 * art from an earlier run (offline, say) is shown with a warning rather than none at all.
 */
function run(args: readonly string[], outputs: readonly string[]): boolean {
  const result = spawnSync(process.execPath, ['run', ...args], { cwd: repoRoot, stdio: 'inherit' });
  if (result.status === 0) {
    return true;
  }
  const missing = outputs.filter((output) => !existsSync(path.join(repoRoot, output)));
  if (missing.length === 0) {
    console.warn(
      `Storybook assets: bun run ${args.join(' ')} failed; showing the art from its last run, which may be out of date.`
    );
    return false;
  }
  console.error(
    `Storybook assets: bun run ${args.join(' ')} failed and ${missing.join(', ')} is missing, so Storybook would show blank art.`
  );
  process.exit(result.status ?? 1);
}

run(['generate:images', '--if-stale'], ['public/m', 'public/image']);
for (const generated of GENERATED) {
  const stamp = path.join(repoRoot, generated.stamp);
  const current =
    existsSync(path.join(repoRoot, generated.output)) &&
    existsSync(stamp) &&
    readFileSync(stamp, 'utf8').trim() === digestOf(generated.inputs);
  if (current || !run([generated.script], [generated.output])) {
    continue;
  }
  /* Taken after the run: generate:vectors pretty-prints its sources in place, so the inputs it leaves are the ones to stamp. */
  mkdirSync(path.dirname(stamp), { recursive: true });
  writeFileSync(stamp, digestOf(generated.inputs));
}
