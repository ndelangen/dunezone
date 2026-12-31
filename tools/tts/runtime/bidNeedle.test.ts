import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createBidNeedle } from './bidNeedle';

afterEach(() => {
  vi.unstubAllGlobals();
});

function part(data: GObjectData) {
  const { posY, rotY } = data.Transform;
  return {
    height: posY,
    yaw: rotY,
    setPosition([, height]: VectorTuple) {
      this.height = height;
    },
    setRotation([, yaw]: VectorTuple) {
      this.yaw = yaw;
    },
    getRotation() {
      return { y: this.yaw };
    },
    setScale: vi.fn(),
    setVectorLines: vi.fn(),
    isDestroyed: () => false,
    destruct: vi.fn(),
  };
}

function setup() {
  const seats: PlayerSeatColor[] = ['Red', 'White'];
  const pieces: Record<string, ReturnType<typeof part>> = {};
  const frames: (() => void)[] = [];
  const objects: GObject[] = [];
  const scan = vi.fn(() => objects);
  vi.stubGlobal('getObjects', scan);
  vi.stubGlobal('Player', { White: { host: true } });
  vi.stubGlobal('Time', {});
  vi.stubGlobal('Wait', {
    frames: (f: () => void, delay: number) => {
      expect(delay).toBe(12);
      frames.push(f);
    },
  });
  vi.stubGlobal('spawnObjectData', ({ data }: { data: GObjectData }) => {
    const key = data.GMNotes?.slice('dz:auction:'.length) ?? '';
    pieces[key] = part(data);
    return pieces[key];
  });
  const needle = createBidNeedle({
    pointer: { start: 2, slope: 0.1, tip: 10, depth: 0.2, timerArcs: [180, 90] },
    duration: 30,
    seatTint: '#ffffff',
    seats: () => seats,
    model: (path) => path,
    url: (path) => path,
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
    ring: () => [0],
    initial: (seat) => seat + 2,
    snap: (sector) => [[0, 0, 0], 100 + 20 * sector] as LuaMultiReturn<[VectorTuple, number]>,
    seatYaw: (_, seat) => 180 * (seat - 1),
  });
  return { needle, pieces, seats, frames, objects, scan };
}

const play = { count: 2 };

test('the idle face follows the host after a seat swap, while both hands use crest sectors', () => {
  const { needle, pieces, seats } = setup();
  needle.show(play, {});
  expect(pieces.face.yaw).toBe(180);
  seats.reverse();
  needle.show(play, {});
  expect(pieces.face.yaw).toBe(0);
  needle.show(play, { turn: 1, high: 2 }, 30);
  expect(pieces.hand.yaw).toBe(100);
  expect(pieces.high.yaw).toBe(180);
});

test('the handoff cover waits one eighth of a second after the first actual repaint', () => {
  const { needle, pieces } = setup();
  needle.show(play, { turn: 1 }, 15);
  expect(pieces.timer1.height).toBe(-15);
  needle.show(play, { turn: 2 }, 30);
  expect(pieces.reset.height).toBe(pieces.clock.height);
  expect(pieces.timer1.height).toBe(-15);
  needle.time(29.5);
  expect(pieces.timer1.height).toBe(pieces.clock.height);
  needle.time(29.376);
  expect(pieces.reset.height).toBe(pieces.clock.height);
  needle.time(29.375);
  expect(pieces.reset.height).toBe(-15);
});

function stack() {
  return {
    type: 'Stack',
    resting: false,
    getGMNotes: () => '',
    isDestroyed: () => false,
    getPosition: () => ({ x: 6, z: 8 }),
    getBounds: () => ({ size: { x: 2, y: 3, z: 2 }, center: { y: 4 } }),
  } as GObject;
}

test('a later drop replaces the old measurement and raises only visible pieces as the stack settles', () => {
  const { needle, pieces, objects, frames, scan } = setup();
  needle.show(play, { turn: 1 }, 3);
  const troop = stack();
  objects.push(troop);
  scan.mockClear();
  needle.stack(troop);
  needle.stack(troop);
  frames.shift()?.();
  expect(scan).not.toHaveBeenCalled();
  frames.shift()?.();
  expect(pieces.face.height).toBeCloseTo(0.68 + 3 + 0.18 + 1 - 10);
  troop.resting = true;
  frames.shift()?.();
  expect(pieces.face.height).toBeCloseTo(4 + 1.5 + 0.18 + 1 - 10);
  expect(pieces.tip.height).toBe(pieces.face.height);
  expect(pieces.timer2.height).toBe(-15);
  expect(frames).toHaveLength(0);
});

test('a moving stack has ten chances to settle, and clearing the dial cancels pending measurements', () => {
  const { needle, objects, frames, scan } = setup();
  needle.show(play, {});
  const troop = stack();
  objects.push(troop);
  scan.mockClear();
  needle.stack(troop);
  for (let i = 0; i < 10; i++) {
    frames.shift()?.();
  }
  expect(frames).toHaveLength(0);
  expect(scan).toHaveBeenCalledTimes(10);
  needle.stack(troop);
  needle.clear();
  frames.shift()?.();
  expect(scan).toHaveBeenCalledTimes(10);
});
