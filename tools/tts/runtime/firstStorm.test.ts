import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createFirstStorm } from './firstStorm';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fixture() {
  let xml = '';
  let land: (() => void) | undefined;
  vi.stubGlobal('UI', {
    setXml: (content: string) => {
      xml = content;
    },
    setValue: vi.fn(),
  });
  const seats: PlayerSeatColor[] = ['Red', 'Blue', 'Orange', 'White'];
  const initial = vi.fn((seat: number) => [1, 17, 0, 9][seat - 1]);
  const spin = vi.fn((_play: unknown, _sectors: number, done: () => void) => {
    land = done;
    return true;
  });
  const control = createFirstStorm({
    seats: () => seats,
    initial,
    occupant: (color) => color,
    random: () => 0,
    table: { participating: () => true, notify: vi.fn() },
    storm: { hold: vi.fn(), spin },
  });
  const play = { storm: 0, count: 4, opening: { index: 2 } };
  const medal = { isDestroyed: () => false, setLock: vi.fn(), setDescription: vi.fn() } as unknown as GObject;
  return { control, medal, play, seats, initial, spin, land: () => land?.(), xml: () => xml };
}

test('the opening storm counts the marker sector as zero, then breaks ties in the direction of travel', () => {
  const { control, medal, play, seats, xml, initial } = fixture();
  control.start(play, medal, vi.fn());
  expect(initial.mock.calls).toEqual([
    [1, 4],
    [2, 4],
    [3, 4],
    [4, 4],
  ]);
  expect(xml()).toContain('stormPad_Orange');
  expect(xml()).toContain('stormPad_Blue');
  expect(xml()).not.toContain('stormPad_Red');
  seats[1] = 'Green';
  control.again(play, 'Grey');
  expect(xml()).toContain('stormPad_Green');
  expect(xml()).not.toContain('stormPad_Blue');
});

test('a replaced setup medallion keeps the outstanding choice and completes once through its new callback', () => {
  const { control, medal, play, spin, land, xml } = fixture();
  const old = vi.fn();
  const done = vi.fn();
  let destroyed = false;
  control.start(play, { ...medal, isDestroyed: () => destroyed }, old);
  control.choose({ color: 'Blue' }, 'storm_1_Blue_minus');
  control.choose({ color: 'Blue' }, 'storm_1_Blue_confirm');
  const pending = xml();
  destroyed = true;
  control.start(play, medal, done);
  expect(xml()).toBe(pending);
  control.choose({ color: 'Orange' }, 'storm_1_Orange_confirm');
  expect(spin).toHaveBeenCalledWith(play, 19, expect.any(Function));
  expect(play.opening).toEqual({ index: 2, spinning: true });
  land();
  land();
  expect(done).toHaveBeenCalledTimes(1);
  expect(old).not.toHaveBeenCalled();
});
