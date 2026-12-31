import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const [checkout, save, ...options] = process.argv.slice(2);
if (!checkout || !save || options.includes('--')) {
  throw new Error('Usage: node tools/tts/scenarios/run.ts <simulator-checkout> <save.json> [runner options]');
}

/* The runner and the scenarios must resolve the same TypeScript API. */
const simulator = resolve(checkout);
const python = join(simulator, '.venv', 'bin', 'python3');
const work = mkdtempSync(join(tmpdir(), 'dune-scenarios-'));
try {
  const modules = join(work, 'node_modules');
  mkdirSync(modules);
  symlinkSync(simulator, join(modules, 'tts-simulator'));
  symlinkSync(join(simulator, 'node_modules/@types'), join(modules, '@types'));
  writeFileSync(join(work, 'package.json'), '{"type":"module"}');
  for (const file of readdirSync(import.meta.dirname)) {
    if (file.endsWith('.ts') && file !== 'run.ts') {
      copyFileSync(join(import.meta.dirname, file), join(work, file));
    }
  }
  const fixtures = execFileSync(
    python,
    ['-B', '-c', 'import json, smoke_table; print(json.dumps(smoke_table.responses()))'],
    {
      cwd: join(import.meta.dirname, '..'),
    }
  );
  writeFileSync(join(work, 'smoke.json'), fixtures);
  const result = spawnSync(
    python,
    ['-B', join(simulator, 'run_scenarios.py'), work, '--save', save, ...options, '--engine', 'sim'],
    { stdio: 'inherit' }
  );
  if (result.error) {
    throw result.error;
  }
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
