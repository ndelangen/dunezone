/**
 * Brings every generated asset Storybook serves up to date before it starts, so no story shows a blank icon or a grey card.
 *
 * Bun run generate:storybook-assets
 *
 * public/m and public/image come from generate:images, which keeps its own stamp (`--if-stale`).
 * public/vector and public/obj come from generate:vectors and generate:objs;
 * each regenerates when its output is missing or its recorded inputs change.
 * A fresh worktree therefore gets all four, and a branch that changes a vector gets it redrawn, while a start with nothing changed only hashes the inputs.
 * A generator that fails stops here with a non-zero exit when its art is missing, so Storybook never starts on blank art;
 * with the art of an earlier run present it warns and goes on.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { digestOf, objectsCurrent, VECTOR_INPUTS } from './tts/media';

const repoRoot = path.resolve(import.meta.dirname, '..');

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
  throw new Error('Unreachable');
}

run(['generate:images', '--if-stale'], ['public/m', 'public/image']);
const stamp = path.join(repoRoot, '.cache/media/vector-stamp');
const inputs = [...VECTOR_INPUTS, 'scripts/generate-vectors.ts'];
const current =
  existsSync(path.join(repoRoot, 'public/vector')) &&
  existsSync(stamp) &&
  readFileSync(stamp, 'utf8').trim() === digestOf(inputs);
if (!current && run(['generate:vectors'], ['public/vector'])) {
  /* The vector generator pretty-prints its sources in place. Record the inputs it leaves behind. */
  mkdirSync(path.dirname(stamp), { recursive: true });
  writeFileSync(stamp, digestOf(inputs));
}
if (!objectsCurrent()) {
  run(['generate:objs'], ['public/obj']);
}
