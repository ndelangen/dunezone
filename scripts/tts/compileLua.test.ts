import { expect, test } from 'vite-plus/test';

import * as rules from '../../src/shared/play/battleDialing';
import { battleDialingLua, runtimeLua } from '../../tools/tts/compileLua';

test('the save embeds every Play dialing export without a runtime module loader', () => {
  const lua = battleDialingLua();
  for (const name of Object.keys(rules)) {
    expect(lua).toContain('.' + name);
  }
  expect(lua).not.toMatch(/\b(require|dofile|loadfile|loadstring|goto|Map|__TS__Map)\b/);
});

test('the TTS bundle avoids dynamic loading and goto', () => {
  const lua = runtimeLua();
  expect(lua).not.toMatch(/\b(dofile|loadfile|loadstring|goto)\b/);
});
