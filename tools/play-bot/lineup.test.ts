import { expect, it } from 'vite-plus/test';

import { parseLineup } from './harness';
import { wakeText } from './sessions';

const fallback = { brain: 'claude-session' as const, model: 'sonnet' };

it('gives each bot of the line its own agent and model, or the chosen ones', () => {
  expect(parseLineup('atreides=opus, guild=gpt-6.2-sol, fremen, bene-gesserit=codex:, harkonnen=claude:haiku', fallback)).toEqual([
    { faction: 'atreides', brain: 'claude-session', model: 'opus' },
    { faction: 'guild', brain: 'codex-session', model: 'gpt-6.2-sol' },
    { faction: 'fremen', brain: 'claude-session', model: 'sonnet' },
    { faction: 'bene-gesserit', brain: 'codex', model: '' },
    { faction: 'harkonnen', brain: 'claude', model: 'haiku' },
  ]);
  expect(parseLineup('fremen=gpt-6-luna', { brain: 'claude', model: 'sonnet' })[0]?.brain).toBe('codex');
  expect(() => parseLineup('fremen=llama:x', fallback)).toThrow(/not a brain/u);
  expect(() => parseLineup('fremen=$(rm)', fallback)).toThrow(/not a model/u);
});

it('sends a session only the wake, unless its opening changed since the session began', () => {
  const parts = { opening: 'You play Fremen.', wake: 'Your turn to bid.' };
  expect(wakeText('whole', parts, undefined)).toBe('Your turn to bid.');
  expect(wakeText('whole', parts, 'You play Fremen.')).toBe('Your turn to bid.');
  expect(wakeText('whole', parts, 'You play Atreides.')).toContain('You play Fremen.\n\n---\n\nYour turn to bid.');
  expect(wakeText('whole', undefined, 'x')).toBe('whole');
});
