import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { ClockPlay } from './moveClock';
import { createMoveClock } from './moveClock';

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup() {
  const turns: NonNullable<ClockPlay['turns']> = {
    step: 4,
    movement: true,
    done: [],
    elapsed: { '1': 42, '2': 89.75 },
  };
  const play: ClockPlay = {
    order: [
      { name: ' [House]\n  Élysée ', seat: 2 },
      { name: '<> \x7f[]', seat: 1 },
    ],
    phaseStep: 4,
    count: 2,
    turns,
  };
  const setRotation = vi.fn<(rotation: VectorTuple) => void>();
  const announce = vi.fn<typeof printToAll>();
  vi.stubGlobal('printToAll', announce);
  vi.stubGlobal('spawnObjectData', () => ({
    isDestroyed: () => false,
    setVectorLines: vi.fn(),
    setRotation,
    destruct: vi.fn(),
  }));
  const notify = vi.fn();
  const clock = createMoveClock({
    seats: () => ['White', 'Red'],
    radius: 16.5,
    top: 0.67,
    table: { phaseHeadingZ: 20.36, notify, participating: (color) => color !== 'Grey' },
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
    snap: () => [[0, 0, 0], 100] as LuaMultiReturn<[VectorTuple, number]>,
    rotation: (_, seat) => (seat === 1 ? 180 : 60),
    short: (text) => text,
  });
  return { clock, play, turns, announce, notify, setRotation };
}

test('the clock charges the saved seat and expires the roster entry even when their numbers differ', () => {
  const { clock, play, turns, announce, notify } = setup();
  clock.show(play, 1);
  clock.tick(play, 0.25);
  expect(notify).toHaveBeenCalledExactlyOnceWith(
    'Half your movement time remains. Flip your faction crest when you finish.',
    'Red',
    expect.anything()
  );
  expect(clock.tick(play, 90.5)).toBe(1);
  expect(turns.elapsed).toEqual({ '1': 42, '2': 180.5 });
  expect(announce).toHaveBeenCalledExactlyOnceWith(
    'House Élysée ran out of time. Flip the crest back up for another three minutes.',
    expect.anything()
  );
});

test('the last timeout uses the seat color for an empty name and omits the reopening hint', () => {
  const { clock, play, turns, announce, notify } = setup();
  turns.done = [1];
  clock.show(play, 2);
  expect(clock.tick(play, 138)).toBe(2);
  expect(announce).toHaveBeenCalledExactlyOnceWith('White ran out of time.', expect.anything());
  expect(notify).not.toHaveBeenCalled();
});

test('a queue, battle, result or standalone auction pauses the clock until play resumes', () => {
  const { clock, play, turns } = setup();
  clock.show(play, 2);
  for (const interruption of [{ queue: [] }, { battle: {} }, { result: {} }, { auction: { standalone: {} } }]) {
    clock.tick({ ...play, ...interruption }, 3);
    expect(turns.elapsed?.['1']).toBe(42);
  }
  clock.tick(play, 1);
  expect(turns.elapsed?.['1']).toBe(43);
  clock.tick({ ...play, auction: {} }, 2);
  expect(turns.elapsed?.['1']).toBe(45);
});

test('menu actions follow the active crest and ignore spectators, queues and stale phases', () => {
  const { clock, play, turns } = setup();
  const menu: Record<string, (color: PlayerColor) => void> = {};
  const coin = {
    addContextMenuItem(label: string, callback: (color: PlayerColor) => void) {
      menu[label] = callback;
    },
  };
  const refresh = vi.fn();
  clock.controls(play, coin as GObject, refresh);
  clock.show(play, 1);
  menu['Reset timer']('Grey');
  play.queue = [];
  menu['Pause timer']('Red');
  play.queue = undefined;
  clock.show(play, 2);
  menu['Reset timer']('Red');
  play.phaseStep = 5;
  menu['Pause timer']('Red');
  expect(turns.elapsed).toEqual({ '1': 0, '2': 89.75 });
  expect(turns.paused).toBeUndefined();
  expect(refresh).toHaveBeenCalledExactlyOnceWith(play);
});

test.each([
  [0, 48.772947904],
  [undefined, 73.529013366],
] as const)('storm sector %s puts the dial at %f degrees after the first quarter second', (storm, degrees) => {
  const { clock, play, setRotation } = setup();
  play.storm = storm;
  clock.show(play, 1);
  clock.show(play, 2);
  clock.tick(play, 0.25);
  expect(setRotation).toHaveBeenCalledExactlyOnceWith([0, expect.closeTo(degrees, 7), 0]);
});

test('reload removes only the five saved dial tags', () => {
  const { clock } = setup();
  const removed: string[] = [];
  const tags = [
    'dz:movement:active',
    'dz:movement:stroke',
    'dz:movement:rim',
    'dz:battleTurn:active',
    'dz:battleTurn:rim',
  ];
  const pieces = [...tags, 'dz:battleTurn:stroke', 'dz:movement:rim:copy', 'dz:faction:2'].map((tag) => ({
    getGMNotes: () => tag,
    destruct: () => removed.push(tag),
  }));
  vi.stubGlobal('getObjects', () => pieces);
  clock.restore();
  expect(removed).toEqual(tags);
});
