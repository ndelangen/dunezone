import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createCrestMenu } from './crestMenu';
import { chatText, createWhispers, privateCommand } from './crestMenuWhispers';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the whisper prefix stays private even without a valid message', () => {
  for (const command of ['!whisper', '!whisper  ', '!whisper:secret', ' \t!WhiSPERsecret']) {
    expect(privateCommand(command)).toEqual({ cancel: false, text: undefined });
  }
  expect(privateCommand('  !WHISPER\t  Keep My Case  ')).toEqual({ cancel: false, text: 'Keep My Case  ' });
  expect(privateCommand(' \v!cAnCeL\r\n')).toEqual({ cancel: true });
  expect(privateCommand('!cancel a trade')).toBeUndefined();
  expect(privateCommand('say !whisper')).toBeUndefined();
});

test('whispers preserve accents and replace TTS markup and control characters', () => {
  expect(chatText('[b]Béné\n<red>\u007f🪱')).toBe('［b］Béné ‹red› 🪱');
});

test('a change of recipient clears every selection, even if the same player returns', () => {
  const notify = vi.fn();
  const print = vi.fn();
  vi.stubGlobal('printToColor', print);
  vi.stubGlobal('Time', { time: 0 });
  const whisper = createWhispers(
    { seats: () => ['White', 'Red', 'Orange'], table: { notify }, seating: { occupant: (color) => color } },
    (seat) => String(seat)
  );
  whisper.whisper(1, 3);
  whisper.whisper(2, 3);
  whisper.changed('Orange');
  for (const color of ['White', 'Red'] as const) {
    expect(whisper.chat('!whisper private', { color, steam_id: color })).toBe(true);
    expect(notify).toHaveBeenLastCalledWith(expect.stringContaining('Whisper not sent.'), color);
  }
  expect(print).not.toHaveBeenCalled();
});

test('a spectator can never trigger a seat lookup for a personal menu action', () => {
  const menu = new Map<string, (color: PlayerColor) => void>();
  const token = {
    getGMNotes: () => 'dz:faction:1',
    isDestroyed: () => false,
    clearContextMenu: () => menu.clear(),
    addContextMenuItem: (label: string, run: (color: PlayerColor) => void) => menu.set(label, run),
  };
  vi.stubGlobal('getObjects', () => [token]);
  vi.stubGlobal('Player', {
    get Grey() {
      throw new Error('TTS has no Grey seat');
    },
  });
  const notify = vi.fn();
  const crest = createCrestMenu(
    {
      seats: () => ['White'],
      table: { notify, participating: () => true },
      order: { seats: () => [1] },
      seating: { occupant: () => false },
      sheets: { show: vi.fn() },
      shield: { sheetPose: vi.fn() },
    },
    { toggleSort: vi.fn() }
  );
  crest.start({ count: 1 });
  for (const label of ['Read faction sheet', 'Whisper', 'Ping player']) {
    menu.get(label)!('Grey');
  }
  expect(notify).not.toHaveBeenCalled();
  expect(crest.chat('!whisper private', { color: 'Grey', steam_id: undefined })).toBe(true);
});
