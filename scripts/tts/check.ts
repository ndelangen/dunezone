import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [checkout, ...extra] = process.argv.slice(2);
if (!checkout || extra.length) {
  throw new Error('Usage: bun run tts:check /path/to/tts-simulator');
}
const simulator = resolve(checkout);
const python = join(simulator, '.venv/bin/python3');
if (!existsSync(python) || !existsSync(join(simulator, 'run_scenarios.py'))) {
  throw new Error(`Install tts-simulator and its Python environment in ${simulator} first.`);
}

/* Run each TypeScript entry with the Bun executable that started this check. */
execFileSync(process.execPath, ['run', 'typecheck'], { stdio: 'inherit' });
execFileSync(
  process.execPath,
  [
    'run',
    'test',
    /* Cold workers each hash the starter assets and compile the mod. Limit concurrent builds. */
    '--maxWorkers=3',
    'tools/tts/runtime',
    'tools/tts/integration',
    'scripts/tts/',
    'src/shared/play',
    'src/shared/boards/contains.test.ts',
  ],
  { stdio: 'inherit' }
);

/* The Python suites and the simulator must see the same starter, even during a local edit. */
const { buildTtsStarter } = await import('../../tools/tts/build');
const results = resolve('test-results/tts');
mkdirSync(results, { recursive: true });
const folder = mkdtempSync(join(results, 'run-'));
const save = join(folder, 'Dune Zone.json');
writeFileSync(save, buildTtsStarter().ttsStarter);
console.log(`Testing ${save}`);

const cwd = resolve('tools/tts');
const env = { ...process.env, DUNE_TTS_TEST_SAVE: save };
const tests = readdirSync(cwd)
  .filter((file) => file.startsWith('test-') && file.endsWith('.py'))
  .sort();
execFileSync(python, ['-B', 'test.py'], { cwd, env, stdio: 'inherit' });
execFileSync(python, ['-B', '-m', 'unittest', '-f', ...tests], { cwd, env, stdio: 'inherit' });
execFileSync(
  process.execPath,
  ['tools/tts/scenarios/run.ts', simulator, save, '--seed', '42', '--output', join(folder, 'scenarios')],
  { stdio: 'inherit' }
);
