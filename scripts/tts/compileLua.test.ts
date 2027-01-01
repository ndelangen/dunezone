import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { expect, test } from 'vite-plus/test';

import * as rules from '../../src/shared/play/battleDialing';
import { compileLua } from '../../tools/tts/compileLua';

test('the save embeds all Play dialing rules in the table bundle', { timeout: 30_000 }, () => {
  /* V8 coverage more than doubled the time to compile the full mod in a local run.
   * Run the compiler separately and inspect its output here.
   */
  const compiler = fileURLToPath(new URL('../../tools/tts/compileLua.ts', import.meta.url));
  const lua = execFileSync(process.execPath, [compiler], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  expect(lua).not.toContain('tools.tts.scenarios');
  for (const name of Object.keys(rules)) {
    expect(lua).toContain('.' + name);
  }
  const unsupported = lua.split('\n').filter((line) => /\b(dofile|loadfile|loadstring|goto|__TS__Map)\b/.test(line));
  expect(unsupported).toEqual([]);
  /* TTS reused a crest from the previous loop as an uninitialized animation delay.
   * TSTL supplies its own precompiled library before our application modules.
   */
  const firstModule = lua.search(/^\["(?:tools\.tts|src\.shared)\./m);
  expect(firstModule).toBeGreaterThan(0);
  expect(lua.slice(firstModule)).not.toMatch(/^ *local [\w, ]+$/m);
  /* TTS stored "no value" from a bare return in a local, and type() on it stopped table setup. */
  expect(lua.slice(firstModule)).not.toMatch(/^ *return$/m);
});

test('every compiled function returns nil instead of nothing', { timeout: 30_000 }, () => {
  const lua = compileLua(new URL('fixtures/voidReturns.ts', import.meta.url), 'single');
  expect(lua).toContain(
    'function ____exports.reveal(label)\n    if not label then\n        return nil\n    end\n    log(label)\n    return nil\nend'
  );
});

test('table observations use the save types without embedding the mod', { timeout: 30_000 }, () => {
  const lua = compileLua(new URL('../../tools/tts/scenarios/table/observe.ts', import.meta.url), 'single');
  expect(lua).toContain('tools.tts.scenarios.table.observe');
  expect(lua).not.toContain('tools.tts.runtime');
});
