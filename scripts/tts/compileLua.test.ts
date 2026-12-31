import { expect, test } from 'vite-plus/test';

import * as rules from '../../src/shared/play/battleDialing';
import { runtimeLua } from '../../tools/tts/compileLua';

test('the save embeds all Play dialing rules in the table bundle', { timeout: 30_000 }, () => {
  const lua = runtimeLua();
  for (const name of Object.keys(rules)) {
    expect(lua).toContain('.' + name);
  }
  expect(lua).not.toMatch(/\b(dofile|loadfile|loadstring|goto|__TS__Map)\b/);
  // TTS reused a crest from the previous loop as an uninitialized animation delay.
  // TSTL supplies its own precompiled library before our application modules.
  const firstModule = lua.search(/^\["(?:tools\.tts|src\.shared)\./m);
  expect(firstModule).toBeGreaterThan(0);
  expect(lua.slice(firstModule)).not.toMatch(/^ *local [\w, ]+$/m);
});
