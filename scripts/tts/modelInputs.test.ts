import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';

import { describe, expect, test } from 'vite-plus/test';

import { globToRegExp } from '../lib/hosted-play-closure';
import { importedFiles } from '../lib/import-graph';
import { MODEL_CODE, MODEL_FILES, MODEL_INPUTS } from './modelInputs';

/*
 * A tree property no type can say (ADR-0001's narrow exception): which repository files the model build reads.
 * The import graph and the paths its code opens decide that, and a local stamp or CI key that misses one reuses a stale build.
 */
const root = resolve(import.meta.dirname, '../..');
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
const trackedFiles = new Set(tracked);
const inputs = MODEL_INPUTS.map(globToRegExp);

/*
 * The tracked files a quoted string in the file names, read from the file's directory or the repository root.
 * A path the code builds from parts, such as a font chosen by name, is not seen here: a directory entry covers it.
 */
function namedFiles(file: string): string[] {
  /* Comments name files in code spans that the code never opens; a `//` after a colon is a URL, not a comment. */
  const text = readFileSync(resolve(root, file), 'utf8').replaceAll(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*$/gmu, '');
  /* Quoted strings, and template literals without a placeholder. */
  const literals = [...text.matchAll(/'([^'\\\n]+)'|"([^"\\\n]+)"|`([^`\\$\n]+)`/gu)].map(
    (match) => match[1] ?? match[2] ?? match[3]
  );
  return literals.flatMap((literal) =>
    [resolve(root, dirname(file), literal), resolve(root, literal)]
      .map((candidate) => relative(root, candidate))
      .filter((path) => trackedFiles.has(path))
  );
}

function ignored(path: string): boolean {
  try {
    execFileSync('git', ['check-ignore', '--quiet', '--no-index', path], { cwd: root });
    return true;
  } catch {
    return false;
  }
}

describe('the model build inputs', () => {
  test('name every module the model build and the texture encoder import, and no other', async () => {
    const graph = await importedFiles(
      root,
      ['scripts/generate-objs.ts', 'scripts/generate-images.ts'],
      /^\//,
      'test-results/model-inputs'
    );
    expect(MODEL_CODE).toEqual(graph);
  }, 60_000);

  test('cover every repository file the build code names', () => {
    /* The list itself names every input, so reading it would prove nothing. */
    const code = MODEL_CODE.filter((file) => file !== 'scripts/tts/modelInputs.ts');
    const named = [...new Set(code.flatMap(namedFiles))].sort();
    expect(named).toContain('public/web/logo.svg');
    expect(named.filter((path) => !inputs.some((input) => input.test(path)))).toEqual([]);
  });

  /* The paper texture is the one input generate:images writes, so git ignores it; CI keys on the lock it is encoded from. */
  test.each(MODEL_FILES)('%s is tracked, or written by the image generator', (input) => {
    const pattern = globToRegExp(input);
    expect(tracked.some((file) => pattern.test(file)) || (input.startsWith('public/image/') && ignored(input))).toBe(
      true
    );
  });
});
