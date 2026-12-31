import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createRing, taggedSeat } from './ring';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fixture() {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const notify = vi.fn();
  const ring = createRing({
    top: 0.67,
    radius: 16.5,
    version: 'test',
    tints: { body: '', bevel: '', brass: '', seat: '' },
    tint: () => ({ r: 1, g: 1, b: 1, a: 1 }),
    model: (path) => path,
    sizes: [{ seatSectors: [4, 13] }, { seatSectors: [4, 16, 10] }],
    table: {
      ring: { inner: 15.16, outer: 17.84 },
      station: () => ({ x: 0, z: 0 }),
      participating: (color) => color !== 'Grey',
      notify,
    },
  });
  return { ring, notify };
}

test('sector dividers tolerate Unity rounding on both sides of zero', () => {
  const { ring } = fixture();
  for (let i = 0; i < 18; i++) {
    const angle = ((i - 0.00000005) * Math.PI) / 9;
    expect(ring.sectorAt({ x: Math.cos(angle), z: -Math.sin(angle) })).toBe(i);
    const [[x, y, z], yaw] = ring.snap(i);
    expect(ring.sectorAt({ x, z })).toBe(i);
    expect(y).toBeCloseTo(0.682);
    expect(Math.hypot(x, z)).toBeCloseTo(16.5);
    expect(yaw).toBe((100 + i * 20) % 360);
  }
});

test('queued crests use the seat count and seat number before any turn has started', () => {
  const { ring } = fixture();
  const data = {
    Name: 'Custom_Tile',
    GMNotes: 'dz:faction:2',
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 180, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
  expect(ring.stage(data, 3)).toBe(true);
  const [[x, y, z], angle] = ring.snap(16);
  expect(data.Transform).toMatchObject({
    posX: x,
    posY: y + 0.45,
    posZ: z,
    rotY: angle,
    rotZ: 180,
    scaleX: 1.3,
    scaleY: 1,
    scaleZ: 1.3,
  });
  expect(taggedSeat('dz:faction:02')).toBe(2);
  expect(taggedSeat('dz:faction:2:extra')).toBeUndefined();
  expect(taggedSeat('dz:faction:2.5')).toBeUndefined();
});

test('a late drop follows the completed roster entry even when its seat number differs', () => {
  const { ring } = fixture();
  const order = [
    { seat: 3, name: 'Guild' },
    { seat: 1, name: 'Emperor' },
  ];
  const play = { order, count: 3, turns: { step: 4, battle: true, done: [1] } };
  expect(ring.faceDown(play, 3, false)).toBe(true);
  expect(ring.faceDown(play, 1, true)).toBe(false);
  expect(ring.faceDown({ ...play, turns: undefined }, 1, true)).toBe(true);
});

function crest(seat: number, position: VectorTuple) {
  const [x, y, z] = position;
  return {
    getGMNotes: () => 'dz:faction:' + seat,
    getGUID: () => String(seat),
    getPosition: () => ({ x, y, z }),
    isDestroyed: () => false,
    getLock: () => false,
    setLock: vi.fn(),
    setPosition: vi.fn(),
    setRotation: vi.fn(),
    setRotationSmooth: vi.fn(),
    setPositionSmooth: vi.fn(),
  } as unknown as GObject;
}

test('off-ring drops return the crest to its sector without changing the order', () => {
  const { ring } = fixture();
  vi.stubGlobal('Time', {});
  const play = { count: 2, ring: [4, 13], order: [] };
  const [home, yaw] = ring.snap(4);
  for (const radius of [0, 12, 13.49, 17.85, 18, 19, 32]) {
    const token = crest(1, [radius, 1, 0]);
    expect(ring.drop(token, play, 'White')).toEqual([]);
    expect(play.ring).toEqual([4, 13]);
    expect(token.setPosition).toHaveBeenCalledExactlyOnceWith(home);
    expect(token.setRotation).toHaveBeenCalledExactlyOnceWith([0, yaw, 0]);
  }
});

test('a swap with a later seat preserves the gap and reports both return values', () => {
  const { ring, notify } = fixture();
  vi.stubGlobal('Time', {});
  const sectors: number[] = [];
  sectors[0] = 4;
  sectors[2] = 0;
  const play = { count: 3, ring: sectors, order: [] };
  const [target] = ring.snap(0);
  const first = crest(1, target);
  const third = crest(3, target);
  vi.stubGlobal('getObjects', () => [first, third]);
  third.held_by_color = 'Red';
  expect(ring.drop(first, play, 'White')).toEqual([]);
  expect(notify).toHaveBeenCalledExactlyOnceWith('Clear both spots and unlock the crests to trade sectors.', 'White');
  third.held_by_color = undefined;
  expect(ring.drop(first, play, 'White')).toEqual([true, true]);
  expect(sectors[0]).toBe(0);
  expect(sectors[1]).toBeUndefined();
  expect(sectors[2]).toBe(4);
  expect(third.setPosition).toHaveBeenCalledExactlyOnceWith(ring.snap(4)[0]);
});
