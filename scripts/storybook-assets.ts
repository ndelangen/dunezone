/**
 * Brings every generated asset Storybook serves up to date before it starts, so no story shows a blank icon or a grey card.
 *
 * Bun run storybook:assets
 *
 * public/m and public/image come from generate:images, which keeps its own stamp (`--if-stale`).
 * public/vector and public/obj come from generate:vectors and generate:objs;
 * each is regenerated when its tree is missing or its inputs changed since the stamp this script left beside the images' one.
 * A fresh worktree therefore gets all four, and a branch that changes a vector gets it redrawn, while a start with nothing changed only hashes the inputs.
 * Any generator that fails stops here with a non-zero exit, so Storybook never starts on missing art.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..');

type Generated = Readonly<{ script: string; output: string; stamp: string; inputs: readonly string[] }>;

const VECTOR_INPUTS = ['media/vector', 'src/shared/vectorRules.ts', 'src/shared/vectorNormalize.ts'];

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
    inputs: [...VECTOR_INPUTS, 'scripts/generate-vectors.ts', 'scripts/generate-objs.ts', 'src/shared/svgToObj.ts'],
  },
];

function isDirectory(input: string): boolean {
  return existsSync(path.join(repoRoot, input)) && statSync(path.join(repoRoot, input)).isDirectory();
}

/* An input's files by path from the checkout, in a stable order: a directory's every file, or the file itself. */
function filesOf(input: string): string[] {
  if (!isDirectory(input)) {
    return [input];
  }
  return readdirSync(path.join(repoRoot, input), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.relative(repoRoot, path.join(entry.parentPath, entry.name)))
    .sort();
}

function digestOf(inputs: readonly string[]): string {
  const hash = createHash('sha256');
  for (const input of inputs) {
    for (const file of filesOf(input)) {
      hash
        .update(`${file}\0`)
        .update(readFileSync(path.join(repoRoot, file)))
        .update('\0');
    }
  }
  return hash.digest('hex');
}

function run(args: readonly string[]): void {
  const result = spawnSync('bun', ['run', ...args], { cwd: repoRoot, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`Storybook assets: bun run ${args.join(' ')} failed, so Storybook would show missing art.`);
    process.exit(result.status ?? 1);
  }
}

run(['generate:images', '--if-stale']);
for (const generated of GENERATED) {
  const digest = digestOf(generated.inputs);
  const stamp = path.join(repoRoot, generated.stamp);
  const current =
    existsSync(path.join(repoRoot, generated.output)) &&
    existsSync(stamp) &&
    readFileSync(stamp, 'utf8').trim() === digest;
  if (current) {
    continue;
  }
  run([generated.script]);
  mkdirSync(path.dirname(stamp), { recursive: true });
  writeFileSync(stamp, digest);
}
