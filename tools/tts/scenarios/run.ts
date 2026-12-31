import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { z } from 'zod';

import { compileLua } from '../compileLua.ts';

const [checkout, save, ...options] = process.argv.slice(2);
const flag = options.indexOf('--upgrade-from');
const legacy = flag < 0 ? undefined : options.splice(flag, 2)[1];
if (
  !checkout ||
  !save ||
  options.includes('--') ||
  options.includes('--upgrade-from') ||
  (flag >= 0 && (!legacy || legacy.startsWith('--')))
) {
  throw new Error(
    'Usage: node tools/tts/scenarios/run.ts <simulator-checkout> <save.json> [--upgrade-from <older.json>] [runner options]'
  );
}

/* Keep the original table settings and objects when replacing its script. */
const starterSchema = z.looseObject({
  GameMode: z.literal('Dune Zone'),
  ObjectStates: z.array(z.unknown()),
  LuaScript: z.string().refine((script) => script.trim().length > 0),
  LuaScriptState: z.literal('').optional(),
});

function starter(path: string) {
  const parsed = starterSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
  if (!parsed.success) {
    throw new Error(`Expected a fresh Dune Zone starter at ${path}`);
  }
  return parsed.data;
}

function upgradeSave(work: string, previous: string, current: string) {
  const old = starter(previous);
  const next = starter(current);
  if (old.LuaScript.trim() === next.LuaScript.trim()) {
    throw new Error('The two starters have identical Lua scripts.');
  }

  /* Only a completed legacy load installs the new script. The simulator runs it on the next reload. */
  const script = `${next.LuaScript}
local loadCurrent = assert(onLoad)
function onLoad(state)
    assert(type(state) == "string" and state ~= "", "Missing saved game state")
    loadCurrent(state)
    __dzUpgraded = true
end`;
  /* Both starters already contain Lua long strings. Choose an unused closing delimiter. */
  let delimiter = '=';
  while (script.includes(`]${delimiter}]`)) {
    delimiter += '=';
  }
  old.LuaScript += `
local loadLegacy = assert(onLoad)
function onLoad(state)
    assert(state == "", "Reload kept the legacy script")
    loadLegacy(state)
    assert(Global.setLuaScript([${delimiter}[${script}]${delimiter}]))
end`;
  const file = join(work, 'upgrade.json');
  writeFileSync(file, JSON.stringify(old));
  return file;
}

/* The runner and the scenarios must resolve the same TypeScript API. */
const simulator = resolve(checkout);
const python = join(simulator, '.venv', 'bin', 'python3');
const work = mkdtempSync(join(tmpdir(), 'dune-scenarios-'));
try {
  const input = legacy ? upgradeSave(work, legacy, save) : save;
  const modules = join(work, 'node_modules');
  mkdirSync(modules);
  symlinkSync(simulator, join(modules, 'tts-simulator'));
  symlinkSync(join(simulator, 'node_modules/@types'), join(modules, '@types'));
  writeFileSync(join(work, 'package.json'), '{"type":"module"}');
  writeFileSync(join(work, 'observe.lua'), compileLua(new URL('./table/observe.ts', import.meta.url), 'single'));
  for (const file of readdirSync(import.meta.dirname)) {
    if (file.endsWith('.ts') && file !== 'run.ts') {
      copyFileSync(join(import.meta.dirname, file), join(work, file));
    }
  }
  const result = spawnSync(
    python,
    [
      '-B',
      join(simulator, 'run_scenarios.py'),
      legacy ? join(work, 'upgrade.ts') : work,
      '--save',
      input,
      ...options,
      '--engine',
      'sim',
    ],
    { stdio: 'inherit' }
  );
  if (result.error) {
    throw result.error;
  }
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
