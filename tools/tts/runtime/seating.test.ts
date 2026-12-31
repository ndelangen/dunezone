import { afterEach, expect, test, vi } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import { createSeating } from './seating';
import { preferredSeats, resize, schedule } from './seatPlan';

const white = { r: 1, g: 1, b: 1, a: 1 };
const blue = { r: 0, g: 0, b: 1, a: 1 };
const palette = {
  rgb: (color: PlayerSeatColor) => (color === 'Blue' ? blue : white),
  tint: () => blue,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

test('old saves fill gaps in palette order without displacing later valid seats', () => {
  expect(resize(3)).toEqual(['White', 'Red', 'Orange']);
  expect(resize(6, ['Grey', 'Plum', 'Plum', 'Black', 'Red', 'White'])).toEqual([
    'Orange',
    'Plum',
    'Green',
    'Blue',
    'Red',
    'White',
  ]);
});

test('contested first choices go to the faction with no listed alternative, regardless of deal order', () => {
  const flexible = { preferredColors: ['Grey', 'Green', 'Green', 'Teal', 'Blue'], color: '#0000ff' };
  const fixed = { preferredColors: ['Green'] };
  const seats = ['Green', 'Blue'] as const;
  expect(preferredSeats(seats, [flexible, fixed], seatColors, palette)).toEqual(['Teal', 'Green']);
  expect(preferredSeats(seats, [fixed, flexible], seatColors, palette)).toEqual(['Green', 'Teal']);
});

test('theme colors use the first six hex digits and ignore invalid prefixes', () => {
  const seats = ['Red', 'White'] as const;
  const colors = ['White', 'Red', 'Blue'] as const;
  const picks = [{ color: '#0000Ff88' }, { color: '#0000Xf' }];
  expect(preferredSeats(seats, picks, colors, palette)).toEqual(['Blue', 'White']);
  expect(preferredSeats(seats, [{ color: '#0000Xf' }, {}], colors, palette)).toEqual(seats);
});

test('when the first choice is taken its tint guides the fallback', () => {
  const picks = [{ preferredColors: ['Blue'] }];
  const rgb = (color: PlayerSeatColor) => (color === 'Red' ? white : blue);
  expect(preferredSeats(['Red'], picks, ['Red', 'Navy'], { ...palette, rgb })).toEqual(['Navy']);
});

test('open chains free a spare for cycles before anyone changes a contested color', () => {
  const seats = ['White', 'Red', 'Orange', 'Green'] as const;
  expect(schedule(seats, ['Red', 'White', 'Green', 'Blue'], seatColors, [true, 'guest', true, true])).toEqual({
    spare: 'Orange',
    moves: [
      { seat: 4, from: 'Green', to: 'Blue' },
      { seat: 3, from: 'Orange', to: 'Green' },
      { seat: 1, from: 'White', to: 'Orange' },
      { seat: 2, from: 'Red', to: 'White' },
      { seat: 1, from: 'Orange', to: 'Red' },
    ],
  });
});

test('a cycle needs a spare only when both chairs have players', () => {
  const seats = ['White', 'Red'] as const;
  const target = ['Red', 'White'] as const;
  expect(schedule(seats, target, seats, [true, true])).toBeUndefined();
  expect(schedule(seats, target, seats, [false, true])?.moves).toEqual([{ seat: 2, from: 'Red', to: 'White' }]);
});

function table(seats: PlayerSeatColor[]) {
  const assignHands = vi.fn();
  const seating = createSeating({
    seats: () => seats,
    table: { assignHands, handHasItems: () => false, prepareHands: () => true },
    tint: palette.tint,
  });
  return { seating, assignHands };
}

test('vacant chairs, anonymous guests and identified players remain distinct', () => {
  const { seating } = table(['White']);
  const player: { seated: boolean; steam_id?: string | number } = { seated: true };
  vi.stubGlobal('Player', { White: player });
  expect(seating.occupant('Red')).toBe(false);
  for (const id of [undefined, '', '0', 0]) {
    player.steam_id = id;
    expect(seating.occupant('White')).toBe(true);
  }
  for (const id of ['one', 42]) {
    player.steam_id = id;
    expect(seating.occupant('White')).toBe(id);
  }
  player.seated = false;
  expect(seating.occupant('White')).toBe(false);
});

test('cancel records a silent arrival before retiring the queued poll', () => {
  const seats: PlayerSeatColor[] = ['White', 'Red'];
  const { seating, assignHands } = table(seats);
  const frames: (() => void)[] = [];
  const done = vi.fn();
  const changeColor = vi.fn(() => true);
  const player = { color: 'White', seated: true, host: true, steam_id: 'one', changeColor };
  const arriving = { ...player, color: 'Blue', seated: false };
  vi.stubGlobal('Player', { White: player, Red: { seated: false }, Blue: arriving });
  vi.stubGlobal('Wait', { frames: (callback: () => void) => frames.push(callback) });
  vi.stubGlobal('stringColorToRGB', palette.rgb);

  seating.assign([{ preferredColors: ['Blue'] }, {}], done);
  frames[0]();
  expect(changeColor).toHaveBeenCalledWith('Blue');
  player.seated = false;
  arriving.seated = true;
  seating.cancel();
  frames[1]();
  expect(seating.busy()).toBe(false);
  expect(seats).toEqual(['Blue', 'Red']);
  expect(assignHands).toHaveBeenCalledTimes(1);
  expect(done).not.toHaveBeenCalled();
});
