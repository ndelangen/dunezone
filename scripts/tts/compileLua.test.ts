import { expect, test } from 'vite-plus/test';

import * as rules from '../../src/shared/play/battleDialing';
import { runtimeLua } from '../../tools/tts/compileLua';

test('the save embeds all Play dialing rules in the table bundle', { timeout: 30_000 }, () => {
  const lua = runtimeLua();
  for (const name of Object.keys(rules)) {
    expect(lua).toContain('.' + name);
  }
  expect(lua).not.toMatch(/\b(dofile|loadfile|loadstring|goto|__TS__Map)\b/);
});
