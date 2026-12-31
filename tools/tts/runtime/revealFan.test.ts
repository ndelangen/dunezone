import { afterEach, expect, test, vi } from 'vite-plus/test';

import type { RevealSpot } from './revealFan';
import { createRevealFan } from './revealFan';
import type { Kind } from './revealPose';

afterEach(() => {
  vi.unstubAllGlobals();
});

function pieceAt(id: string, kind: Kind, memo: string) {
  const piece = {
    type: kind === 'card' ? 'Card' : 'Tile',
    memo,
    spawning: false,
    loading_custom: false,
    locked: false,
    trigger: false,
    use_gravity: true,
    interactable: true,
    held_by_color: '',
    pos: [30, 0.8, 30] as VectorTuple,
    rot: [0, 0, 0] as VectorTuple,
    dimensions: [0.9, 1, 0.9] as VectorTuple,
    getGUID: () => id,
    getGMNotes: () => '',
    isDestroyed: () => false,
    getComponentsInChildren: (name: string) => {
      expect(name).toBe('Collider');
      return [
        {
          set: (key: string, value: boolean) => {
            expect(key).toBe('isTrigger');
            piece.trigger = value;
          },
        },
      ];
    },
    setLock: (locked: boolean) => {
      piece.locked = locked;
    },
    setPosition: (pos: VectorTuple) => {
      if (pos[1] >= 0) {
        expect(piece).toMatchObject({ spawning: false, loading_custom: false, trigger: true });
      }
      piece.pos = pos;
    },
    setRotation: (rot: VectorTuple) => {
      piece.rot = rot;
    },
    setScale: (scale: VectorTuple) => {
      piece.dimensions = scale;
    },
    getScale: () => ({ x: piece.dimensions[0], y: piece.dimensions[1], z: piece.dimensions[2] }),
    getPosition: () => ({ x: piece.pos[0], y: piece.pos[1], z: piece.pos[2] }),
    getBounds: () => ({ center: piece.getPosition(), size: { x: 1, z: 1 } }),
  };
  return piece as typeof piece & GObject;
}

type Piece = ReturnType<typeof pieceAt>;

function table() {
  const pieces: Piece[] = [];
  let queue: (() => void)[] = [];
  const spot: RevealSpot = {
    x: -3.312,
    y: 1.76,
    z: -6,
    sx: 0.907,
    cards: Array.from({ length: 6 }, (_, i) => ({ x: -5 + i * 2.12, z: 1, yaw: 0 })),
  };
  vi.stubGlobal('getObjects', () => pieces);
  vi.stubGlobal('getObjectFromGUID', (id: string) => pieces.find((piece) => piece.getGUID() === id));
  vi.stubGlobal('JSON', { parse: JSON.parse, stringify: JSON.stringify, encode: JSON.stringify, decode: JSON.parse });
  vi.stubGlobal('Wait', {
    frames: (callback: () => void, frames: number) => {
      expect(frames).toBe(2);
      queue.push(callback);
    },
  });
  function reload() {
    queue = [];
    return createRevealFan({
      seats: () => [],
      tint: () => ({}),
    });
  }
  const fan = reload();

  function tick() {
    const current = queue;
    queue = [];
    for (const call of current) {
      call();
    }
  }

  function flush() {
    for (let i = 0; i < 10 && queue.length > 0; i++) {
      tick();
    }
    expect(queue).toHaveLength(0);
  }

  function spawn(kind: Kind, memo = '') {
    const piece = pieceAt(String(pieces.length), kind, memo);
    pieces.push(piece);
    return piece;
  }

  function take(kind: Kind, count = 1, memo = '') {
    return Array.from({ length: count }, (_, i) => {
      const piece = spawn(kind, memo);
      const id = piece.getGUID();
      fan.take(piece, spot, { kind, index: i + 1, count });
      expect(spot.fan?.[id]).toBeDefined();
      expect(piece.getGUID()).toBe(id);
      return piece;
    });
  }

  function block(index: number) {
    const target = spot.cards[index];
    const blocker = spawn('leader');
    blocker.pos = [target.x, 0.8, target.z];
    return blocker;
  }
  return { fan, spot, pieces, reload, tick, flush, take, block };
}

function loose(piece: Piece) {
  expect(piece).toMatchObject({
    use_gravity: true,
    trigger: false,
    interactable: true,
    locked: false,
    dimensions: [0.9, 1, 0.9],
  });
}

function hovering(piece: Piece) {
  expect(piece).toMatchObject({ use_gravity: false, trigger: true, interactable: true, locked: false });
  expect(piece.memo).toMatch(/^dz:fan:/);
}

function hidden(piece: Piece) {
  expect(piece.pos[1]).toBeLessThan(0);
  expect(piece).toMatchObject({ locked: true, interactable: false, trigger: true });
}

const radians = Math.PI / 180;

/* Rotate Unity's local axes around Z, X and then Y. */
function axes(piece: Piece) {
  const [a, b, c] = piece.rot.map((angle) => angle * radians);
  return [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ].map(([x, y, z]) => {
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    return [x * Math.cos(b) + z * Math.sin(b), y, z * Math.cos(b) - x * Math.sin(b)];
  });
}

function expectTurn(angle: number, snapshot: number[][], final: number[][]) {
  const a = (angle - 180) * radians;
  final.forEach(([x, y, z], i) => {
    const [u, v, w] = snapshot[i];
    expect(
      Math.hypot(u - (x * Math.cos(a) - y * Math.sin(a)), v - (x * Math.sin(a) + y * Math.cos(a)), w - z)
    ).toBeLessThan(1e-6);
  });
}

test('the original cards and leaders turn together around the wheel axis', () => {
  const { fan, spot, pieces, take, flush } = table();
  take('card', 3);
  const leaders = take('leader', 2);
  pieces.forEach(hidden);
  flush();
  pieces.forEach(hidden);
  function capture(angle: number) {
    const lift = 0.907 * 2.25 * Math.sin(angle * radians);
    fan.pose(spot, angle, lift);
    return pieces.flatMap((piece) => {
      expect(piece).toMatchObject({ locked: true, interactable: false, trigger: true });
      const [x, y, z] = piece.pos;
      return [[x - spot.x, y - spot.y - lift, z - spot.z], ...axes(piece)];
    });
  }
  const snapshots = [90, 119, 135, 174].map((angle) => ({ angle, pose: capture(angle) }));
  const final = capture(180);
  for (const { angle, pose } of snapshots) {
    expectTurn(angle, pose, final);
  }
  fan.finish(spot);
  leaders.forEach((piece, i) => {
    hovering(piece);
    expect(piece.dimensions[0]).toBeCloseTo(0.6);
    expect(piece.pos[0]).toBeCloseTo(spot.x + 0.79968 + 0.58 * (i - 0.5), 7);
    expect(piece.pos[2]).toBeCloseTo(spot.z - 0.576, 7);
    expect(piece.pos[1]).toBeCloseTo(spot.y + 0.21 + (1 - i) * 0.112, 7);
    fan.pick(piece);
    loose(piece);
  });
});

test.each([
  [1, 1],
  [2, 0.8],
  [3, 1],
])('a fan of %i cards keeps its bottom pivots and face size', (count, ratio) => {
  const { fan, spot, take, flush } = table();
  spot.sx *= ratio;
  const cards = take('card', count);
  fan.finish(spot);
  flush();
  cards.forEach((card, i) => {
    hovering(card);
    const k = i - (count - 1) / 2;
    const a = radians * 14 * k;
    expect(card.rot[1]).toBeCloseTo(180 + 14 * k, 7);
    expect(card.pos[0] - 0.96 * ratio * Math.sin(a)).toBeCloseTo(spot.x + 0.768 * ratio * k, 7);
    expect(card.pos[2] - 0.96 * ratio * Math.cos(a)).toBeCloseTo(spot.z + 1.608 * ratio, 7);
    expect(card.pos[1]).toBeCloseTo(spot.y - 0.16 - 0.034 * (count - 1 - i), 7);
    expect((card.dimensions[2] * 2.75623) / 0.9).toBeCloseTo(1.92 * ratio, 7);
    expect((card.dimensions[0] * 1.9641) / 0.9).toBeCloseTo(1.368 * ratio, 3);
  });
});

test.each([2, 3, 4, 5])('all %i portraits show their printed strength on the right', (count) => {
  const { fan, spot, take, flush } = table();
  const leaders = take('leader', count);
  fan.finish(spot);
  flush();
  leaders.forEach((leader, i) => {
    expect(leader.rot[1]).toBeCloseTo(180);
    expect(leader.rot[2]).toBeCloseTo(0);
    expect(leader.pos[2]).toBe(leaders[0].pos[2]);
    for (const upper of leaders.slice(0, i)) {
      expect(leader.pos[0]).toBeGreaterThan(upper.pos[0]);
      expect(leader.pos[1]).toBeLessThan(upper.pos[1]);
      /* LeaderToken prints strength at x=276. Keep the strip starting at x=228 visible. */
      const left = leader.pos[0] + ((228 - 150) / 150) * leader.dimensions[0];
      expect(left).toBeGreaterThan(upper.pos[0] + upper.dimensions[0]);
    }
  });
});

test.each([
  ['card', 4],
  ['card', 6],
  ['leader', 3],
  ['leader', 5],
] as const)('large plans keep %s pieces in reach (%i)', (kind, count) => {
  const { fan, spot, take, flush } = table();
  const pieces = take(kind, count);
  fan.pose(spot, 125, 0.9);
  fan.finish(spot);
  flush();
  const offsets = pieces.map((piece) => {
    hovering(piece);
    expect(piece.dimensions[0]).toBeLessThan(0.9);
    if (count === 3) {
      expect(piece.dimensions[0]).toBeCloseTo(0.49);
    }
    fan.pick(piece);
    loose(piece);
    return piece.pos[0] - spot.x;
  });
  expect(offsets).toEqual([...new Set(offsets)].sort((a, b) => a - b));
  const last = offsets[count - 1];
  expect((offsets[0] + last) / 2).toBeCloseTo(kind === 'card' ? 0 : 0.79968, 7);
  expect(last - offsets[0]).toBeLessThan(kind === 'card' ? 2.3 : 1.001);
});

test('reload during the turn and after reveal still allows pickup at the same height', () => {
  const { fan, spot, take, reload, tick, flush } = table();
  const [card] = take('card');
  fan.pose(spot, 112, 1.1);
  reload().finish(savedSpot(spot));
  hovering(card);
  expect(card.pos[1]).toBeCloseTo(1.6);
  const loaded = reload();
  card.use_gravity = true;
  card.trigger = false;
  card.loading_custom = true;
  loaded.restore(card);
  hidden(card);
  tick();
  card.loading_custom = false;
  card.trigger = false;
  flush();
  hovering(card);
  expect(card.pos[1]).toBeCloseTo(1.6);
  loaded.pick(card);
  loose(card);
  expect(card.memo).toBe('');
  loaded.clear();
  expect(card.pos[1]).toBeCloseTo(1.6);
});

function savedSpot(spot: RevealSpot): RevealSpot {
  return JSON.parse(JSON.stringify(spot));
}

test('delayed callbacks leave pieces alone after pickup', () => {
  const { fan, spot, take, flush } = table();
  const [card] = take('card');
  const [leader] = take('leader');
  fan.finish(spot);
  fan.pick(card);
  fan.pick(leader);
  flush();
  loose(card);
  loose(leader);
  expect([card.memo, leader.memo]).toEqual(['', '']);
});

test('legacy saves can identify pieces by marker and preserve their original memos', () => {
  const { pieces, spot, take, reload, flush } = table();
  const [card] = take('card', 1, 'original card');
  const [leader] = take('leader', 1, 'original leader');
  const fan = spot.fan!;
  for (const piece of pieces) {
    const id = piece.getGUID();
    const item = fan[id];
    delete fan[id];
    if (piece === leader) {
      /* Older saves left leaders at full size and stored only the card scale. */
      delete item.scale;
      delete item.target;
      delete item.size;
      piece.dimensions = [0.9, 1, 0.9];
    }
    item.marker = 'dz:fan-draw:old:' + id;
    piece.memo = item.marker;
    fan['old' + id] = item;
  }
  const loaded = reload();
  loaded.finish(savedSpot(spot));
  flush();
  hovering(card);
  expect(card.pos[1]).toBeCloseTo(1.6);
  loose(leader);
  expect(leader.pos[1]).toBeCloseTo(1.97);
  expect(leader.memo).toBe('original leader');
  loaded.pick(card);
  loose(card);
  expect(card.memo).toBe('original card');
  expect(pieces).toHaveLength(2);
});

test('a replacement collider becomes a trigger before the first visible pose', () => {
  const { fan, spot, take } = table();
  const [card] = take('card');
  card.loading_custom = true;
  expect(fan.loading(spot)).toBe(true);
  fan.pose(spot, 90, 2);
  hidden(card);
  card.trigger = false;
  card.loading_custom = false;
  expect(fan.loading(spot)).toBe(false);
  fan.pose(spot, 120, 1);
  expect(card.pos[1]).toBeGreaterThan(0);
  expect(card.trigger).toBe(true);
  expect(card.locked).toBe(true);
});

test('imports survive a reload mid-flip and a second one after the turn', () => {
  const { fan, spot, take, reload, tick, flush, pieces } = table();
  const [card] = take('card', 1, 'card');
  const [leader] = take('leader', 1, 'leader');
  fan.pose(spot, 121, 1);
  const first = reload();
  card.spawning = true;
  leader.loading_custom = true;
  card.trigger = false;
  leader.trigger = false;
  const landing = savedSpot(spot);
  first.pose(landing, 180, 0);
  first.finish(landing);
  expect(landing.fan).toBeUndefined();
  for (const piece of pieces) {
    first.restore(piece);
    hidden(piece);
  }
  tick();
  const second = reload();
  for (const piece of pieces) {
    second.restore(piece);
    hidden(piece);
  }
  card.trigger = false;
  card.spawning = false;
  tick();
  hovering(card);
  expect(card.pos[1]).toBeCloseTo(1.6);
  hidden(leader);
  leader.trigger = false;
  leader.loading_custom = false;
  flush();
  hovering(leader);
  expect(leader.pos[1]).toBeCloseTo(1.97);
  second.pick(leader);
  loose(leader);
  expect(leader.memo).toBe('leader');
  second.pick(card);
  loose(card);
  expect(card.memo).toBe('card');
});

test('settlement leaves blocked and held cards hovering until their slots are free', () => {
  const { fan, spot, take, block, flush, pieces } = table();
  const [first, second, third] = take('card', 3);
  fan.finish(spot);
  flush();
  const blocker = block(0);
  second.held_by_color = 'White';
  fan.clear();
  hovering(first);
  hovering(second);
  loose(third);
  expect(third.pos).toEqual([spot.cards[2].x, 2, 1]);
  expect(blocker.pos).toEqual([spot.cards[0].x, 0.8, 1]);
  pieces.pop();
  Object.assign(second, { held_by_color: '' });
  fan.clear();
  loose(first);
  loose(second);
  expect(pieces).toHaveLength(3);
});

test('three leaders stack at different heights even when the last one loads late', () => {
  const { fan, spot, take, flush } = table();
  const leaders = take('leader', 3, 'portrait');
  leaders[2].loading_custom = true;
  fan.finish(spot);
  fan.clear();
  hidden(leaders[2]);
  leaders[2].loading_custom = false;
  flush();
  for (const leader of leaders) {
    loose(leader);
    expect(leader.memo).toBe('portrait');
    expect(leader.pos[0]).toBeCloseTo(spot.x);
    expect(leader.pos[2]).toBeCloseTo(spot.z);
  }
  expect(new Set(leaders.map((leader) => leader.pos[1])).size).toBe(3);
});

test('a slot can fill while the battle closes and cards are still importing', () => {
  const { fan, spot, take, block, reload, tick, flush } = table();
  const [first, second] = take('card', 2, 'prior card memo');
  first.loading_custom = true;
  second.loading_custom = true;
  fan.finish(spot);
  fan.clear();
  tick();
  hidden(first);
  hidden(second);
  const loaded = reload();
  block(1);
  for (const piece of [first, second]) {
    loaded.restore(piece);
    piece.trigger = false;
    piece.loading_custom = false;
  }
  flush();
  loose(first);
  expect(first.memo).toBe('prior card memo');
  expect(first.pos).toEqual([spot.cards[0].x, 2, 1]);
  hovering(second);
  expect(second.pos[1]).toBeCloseTo(1.6);
});
