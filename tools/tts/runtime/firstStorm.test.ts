import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createFirstStorm } from './firstStorm';
import * as prompt from './prompt';

afterEach(() => {
  prompt.clear();
  vi.unstubAllGlobals();
});

function fixture(vacant = new Set<PlayerSeatColor>(), draws = [0]) {
  let xml = '';
  let land: (() => void) | undefined;
  const setValue = vi.fn<typeof UI.setValue>();
  vi.stubGlobal('UI', {
    setXml: (content: string) => {
      xml = content;
    },
    setValue,
  });
  const seats: PlayerSeatColor[] = ['Red', 'Blue', 'Orange', 'White'];
  const initial = vi.fn((seat: number) => [1, 17, 0, 9][seat - 1]);
  const hold = vi.fn();
  const spin = vi.fn((_play: unknown, _sectors: number, done: () => void) => {
    land = done;
    return true;
  });
  const control = createFirstStorm({
    seats: () => seats,
    initial,
    occupant: (color) => !vacant.has(color) && color,
    random: () => draws.shift() ?? 0,
    table: { participating: () => true, notify: vi.fn() },
    storm: { hold, spin },
  });
  const play = { storm: 0, count: 4, opening: { index: 2 } };
  const medal = { isDestroyed: () => false, setLock: vi.fn(), setDescription: vi.fn() } as unknown as GObject;
  return { control, medal, play, seats, initial, hold, spin, setValue, land: () => land?.(), xml: () => xml };
}

const actions = ['minus', 'plus', 'random', 'confirm'] as const;
type Action = (typeof actions)[number];

function openPrompts() {
  const table = fixture();
  const { control, medal, play, xml, setValue } = table;
  const done = vi.fn();
  control.start(play, medal, done);
  function button(color: PlayerSeatColor, action: Action) {
    const id = xml().match(new RegExp(`id="(storm_\\d+_${color}_${action})"`))?.[1];
    expect.assert(id);
    return id;
  }
  function click(color: PlayerSeatColor, action: Action) {
    control.choose({ color }, button(color, action));
  }
  function draft(color: PlayerSeatColor, value: number) {
    expect(xml()).toMatch(new RegExp(`id="stormValue_${color}"[^>]*>10</Text>`));
    const id = button(color, value > 10 ? 'plus' : 'minus');
    for (let i = 0; i < Math.abs(value - 10); i++) {
      control.choose({ color }, id);
    }
    if (value !== 10) {
      expect(setValue).toHaveBeenLastCalledWith('stormValue_' + color, String(value));
    }
  }
  return { ...table, done, button, click, draft };
}

test('confirm submits every displayed number from zero to twenty', () => {
  const { control, medal, play, click, draft, spin, land, done } = openPrompts();
  for (let value = 0; value <= 20; value++) {
    if (value > 0) {
      play.opening.index++;
      control.start(play, medal, done);
    }
    draft('Orange', value);
    click('Orange', 'confirm');
    draft('Blue', 0);
    click('Blue', 'confirm');
    expect(spin).toHaveBeenLastCalledWith(play, value, expect.any(Function));
    land();
  }
  expect(spin).toHaveBeenCalledTimes(21);
  expect(done).toHaveBeenCalledTimes(21);
});

test.each([0, 20])('two choices of %i start one spin, even if a player submits twice', (value) => {
  const { control, medal, play, button, draft, hold, spin, land, xml, done } = openPrompts();
  const orange = button('Orange', 'confirm');
  const plus = button('Orange', 'plus');
  const blue = actions.map((action) => button('Blue', action));
  draft('Orange', value);
  control.choose({ color: 'Orange' }, orange);
  expect(xml()).not.toContain('stormPad_Orange');
  expect(actions.map((action) => button('Blue', action))).toEqual(blue);
  control.choose({ color: 'Orange' }, plus);
  control.choose({ color: 'Orange' }, orange);
  draft('Blue', value);
  const confirm = button('Blue', 'confirm');
  control.choose({ color: 'Blue' }, confirm);
  expect(xml()).toBe('');
  control.choose({ color: 'Blue' }, confirm);
  expect(spin).toHaveBeenCalledExactlyOnceWith(play, 2 * value, expect.any(Function));
  expect(play.opening).toEqual({ index: 2, spinning: true });
  expect(done).not.toHaveBeenCalled();
  land();
  land();
  expect(done).toHaveBeenCalledTimes(1);
  expect(hold.mock.calls).toEqual([
    [play, true],
    [play, false],
  ]);
  expect(medal.setLock).toHaveBeenCalledWith(false);
  expect(play.opening).toEqual({ index: 2 });
});

test('the storm can finish after someone opens Options without discarding their edits', () => {
  const { click, land, xml } = openPrompts();
  click('Orange', 'confirm');
  click('Blue', 'confirm');
  const options = '<Panel id="setupOptions">Custom</Panel>';
  prompt.mount(options);
  const pending = xml();
  land();
  expect(xml()).toBe(pending);
  expect(prompt.owns('setupOptions')).toBe(true);
});

test('the two drafts stop at zero and twenty until their owners confirm', () => {
  const { play, click, draft, setValue, spin, xml } = openPrompts();
  draft('Orange', 0);
  click('Orange', 'minus');
  expect(setValue).toHaveBeenLastCalledWith('stormValue_Orange', '0');
  draft('Blue', 20);
  click('Blue', 'plus');
  expect(setValue).toHaveBeenLastCalledWith('stormValue_Blue', '20');
  expect(spin).not.toHaveBeenCalled();
  click('Blue', 'confirm');
  expect(xml()).toMatch(/id="stormValue_Orange"[^>]*>0<\/Text>/);
  click('Orange', 'confirm');
  expect(spin).toHaveBeenCalledExactlyOnceWith(play, 20, expect.any(Function));
});

test('a number or unknown button name cannot submit a choice', () => {
  const { control, play, button, click, draft, spin, xml } = openPrompts();
  draft('Blue', 2);
  click('Blue', 'confirm');
  const confirm = button('Orange', 'confirm');
  const pending = xml();
  for (const action of ['', '0', '10', '20', 'confirm_again', 'word']) {
    control.choose({ color: 'Orange' }, confirm.replace('confirm', action));
    expect(xml()).toBe(pending);
    expect(spin).not.toHaveBeenCalled();
  }
  draft('Orange', 20);
  control.choose({ color: 'Orange' }, confirm);
  expect(spin).toHaveBeenCalledExactlyOnceWith(play, 22, expect.any(Function));
});

test('only the owner can edit or submit a draft, even after the other player confirms', () => {
  const { control, play, button, click, draft, spin, xml, setValue } = openPrompts();
  draft('Orange', 3);
  draft('Blue', 14);
  setValue.mockClear();
  const both = xml();
  for (const [color, owner] of [
    ['Blue', 'Orange'],
    ['Orange', 'Blue'],
  ] as const) {
    for (const action of actions) {
      control.choose({ color }, button(owner, action));
      expect(xml()).toBe(both);
      expect(setValue).not.toHaveBeenCalled();
    }
  }
  click('Orange', 'confirm');
  expect(xml()).not.toContain('stormPad_Orange');
  control.choose({ color: 'Orange' }, button('Blue', 'confirm'));
  expect(spin).not.toHaveBeenCalled();
  click('Blue', 'confirm');
  expect(spin).toHaveBeenCalledExactlyOnceWith(play, 17, expect.any(Function));
});

test('reopening keeps the remaining draft and its original buttons', () => {
  const { control, play, button, click, draft, spin, xml } = openPrompts();
  const confirm = button('Blue', 'confirm');
  const buttons = actions.map((action) => button('Blue', action));
  draft('Blue', 1);
  draft('Orange', 11);
  click('Orange', 'confirm');
  UI.setXml('');
  control.again(play, 'Blue');
  expect(actions.map((action) => button('Blue', action))).toEqual(buttons);
  expect(xml()).not.toContain('stormPad_Orange');
  expect(xml()).toMatch(/id="stormValue_Blue"[^>]*>1<\/Text>/);
  control.choose({ color: 'Blue' }, confirm);
  expect(spin).toHaveBeenCalledExactlyOnceWith(play, 12, expect.any(Function));
});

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

test('placing at random keeps a confirmed number and draws the missing one', () => {
  const table = fixture(new Set(), [6]);
  const { control, medal, play, spin, land, xml } = table;
  const done = vi.fn();
  control.start(play, medal, done);
  control.choose({ color: 'Blue' }, 'storm_1_Blue_plus');
  control.choose({ color: 'Blue' }, 'storm_1_Blue_confirm');
  expect(control.place(play)).toBe(1);
  expect(xml()).toBe('');
  expect(spin).toHaveBeenCalledWith(play, 17, expect.any(Function));
  expect(play.opening).toEqual({ index: 2, spinning: true });
  expect(control.place(play)).toBe(0);
  control.choose({ color: 'Orange' }, 'storm_1_Orange_confirm');
  expect(spin).toHaveBeenCalledTimes(1);
  land();
  expect(done).toHaveBeenCalledTimes(1);
});

test('placing at random draws both numbers before anyone chooses', () => {
  const { control, medal, play, spin } = fixture(new Set(), [4, 9]);
  control.start(play, medal, vi.fn());
  expect(control.place(play)).toBe(2);
  expect(spin).toHaveBeenCalledWith(play, 13, expect.any(Function));
});

test('placing at random works with fewer than two seated players', () => {
  const { control, medal, play, spin, land, xml } = fixture(new Set(['Red', 'Blue', 'Orange']), [20, 3]);
  const done = vi.fn();
  control.start(play, medal, done);
  expect(xml()).toBe('');
  prompt.mount('<Panel id="setupOptions">Custom</Panel>');
  expect(control.place(play)).toBe(2);
  expect(prompt.owns('setupOptions')).toBe(true);
  expect(spin).toHaveBeenCalledWith(play, 23, expect.any(Function));
  expect(medal.setDescription).toHaveBeenLastCalledWith('The storm moves a random distance. Watch the storm.');
  land();
  expect(done).toHaveBeenCalledTimes(1);
});

test('a late joiner closer to the storm replaces a chooser and both choose again', () => {
  vi.stubGlobal('Wait', { frames: (task: () => void) => task() });
  const vacant = new Set<PlayerSeatColor>(['Orange']);
  const { control, medal, play, xml } = fixture(vacant);
  control.start(play, medal, vi.fn());
  expect(xml()).toContain('stormPad_Red');
  expect(xml()).toContain('stormPad_Blue');
  vacant.delete('Orange');
  control.changed(play);
  expect(xml()).toContain('stormPad_Orange');
  expect(xml()).toContain('stormPad_Blue');
  expect(xml()).not.toContain('stormPad_Red');
});

test('a random placement waiting for the marker keeps its total through roster changes', () => {
  let wait: (() => void) | undefined;
  vi.stubGlobal('Wait', {
    frames: (task: () => void, frames: number) => {
      if (frames === 15) {
        wait = task;
      } else {
        task();
      }
    },
  });
  const vacant = new Set<PlayerSeatColor>(['Red', 'Blue', 'Orange']);
  const { control, medal, play, spin, xml } = fixture(vacant, [8, 5]);
  let held = true;
  spin.mockImplementation(() => !held);
  control.start(play, medal, vi.fn());
  expect(control.place(play)).toBe(2);
  expect(control.place(play)).toBe(0);
  vacant.delete('Orange');
  vacant.delete('Blue');
  control.changed(play);
  expect(xml()).toBe('');
  held = false;
  wait?.();
  expect(spin).toHaveBeenLastCalledWith(play, 13, expect.any(Function));
  expect(play.opening).toEqual({ index: 2, spinning: true });
});
