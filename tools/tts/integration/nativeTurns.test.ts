/* Ported from test-native-turns.py: the shared empty-space menu toggles TTS turns. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createTestSession } from './session';
import type { TestSession } from './session';

let s: TestSession;

beforeEach(() => {
  s = createTestSession();
  s.game.print = (message: string) => {
    s.game.host = message;
  };
});

afterEach(() => {
  s.uninstall();
  delete s.game.host;
});

function toggle(color: PlayerColor = 'White') {
  s.globalMenu['Toggle TTS turns']!(color, { x: 0, y: 0, z: 0 } as Vector);
}

test('one player can toggle TTS turns and another can toggle them back', () => {
  s.load();
  expect(s.game.Turns.enable).toBe(false);
  s.game.Player.Red.seated = true;
  toggle('Red');
  expect(s.game.Turns.enable).toBe(true);
  expect(s.messages.public.at(-1)).toBe('TTS turns are on.');
  toggle('White');
  expect(s.game.Turns.enable).toBe(false);
});

test('a deal and a reload keep the native settings and the phase order', () => {
  const settings = {
    enable: true,
    type: 2,
    order: ['Red', 'White'],
    turn_color: 'Red',
    reverse_order: true,
    skip_empty_hands: true,
    pass_turns: false,
  };
  s.game.Turns = structuredClone(settings);
  const picks = ['a', 'b'].map((letter, i) => ({ id: letter.repeat(32), seat: i + 1, ready: false }));
  s.load(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  for (const key of ['crest:1', 'crest:2']) {
    s.flip(s.find('dz:swap:' + key));
  }
  const saved = s.save();
  expect(JSON.parse(saved)).toHaveProperty('map');
  s.load(saved);
  expect(s.game.Turns).toEqual(settings);
  const play = s.state();
  toggle();
  expect(s.messages.public.at(-1)).toBe('TTS turns are off.');
  expect(s.game.Turns).toEqual({ ...settings, enable: false });
  expect(s.state()).toEqual(play);
});

test.each([false, true])('a refused or ignored change reports the actual state (throws: %s)', (throws) => {
  s.load();
  const published = s.messages.public.length;
  s.game.Turns = new Proxy(
    { enable: true },
    {
      set: () => {
        if (throws) {
          throw new Error('Turns are required');
        }
        return true;
      },
    }
  );
  toggle();
  expect(s.game.Turns.enable).toBe(true);
  expect(s.game.host).toBe('TTS turns stayed on.');
  expect(s.messages.public.length).toBe(published);
});

test('a table without TTS turns says they are unavailable', () => {
  s.load();
  s.game.Turns = undefined;
  toggle();
  expect(s.game.host).toBe('TTS turns are unavailable.');
});
