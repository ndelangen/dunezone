import { afterEach, expect, test, vi } from 'vite-plus/test';

import { loaded, run, sweep } from './animation';
import * as motion from './motion';

afterEach(() => {
  vi.unstubAllGlobals();
});

function clock() {
  const time = { time: 0 };
  const frames: (() => void)[] = [];
  vi.stubGlobal('Time', time);
  vi.stubGlobal('Wait', { frames: (f: () => void) => frames.push(f) });
  return (seconds: number) => {
    time.time += seconds;
    for (const f of frames.splice(0)) {
      f();
    }
  };
}

function token(id: string) {
  vi.stubGlobal('JSON', { encode: JSON.stringify, decode: JSON.parse, stringify: JSON.stringify, parse: JSON.parse });
  let locked = false;
  const piece: Partial<GObject> = {
    getGUID: () => id,
    getLock: () => locked,
    setLock: (value) => (locked = value),
    interactable: true,
    isDestroyed: () => false,
    isSmoothMoving: () => true,
    getPosition: () => ({ x: 0, y: 1, z: 2 }) as Vector,
    setPosition: vi.fn(),
    setPositionSmooth: vi.fn(),
    setRotation: vi.fn(),
    setRotationSmooth: vi.fn(),
  };
  return piece as GObject;
}

test('retargeting a pile changes the saved destination and cancels the previous landing', () => {
  const tick = clock();
  const pile = token('retarget');
  const first = vi.fn();
  const last = vi.fn();
  motion.arc(pile, [2, 1, 4], 0, 1, 3, first);
  tick(0.5);
  expect(pile.setPosition).toHaveBeenLastCalledWith([1, 4, 3]);
  motion.interactive(pile, false);
  let ready = false;
  motion.home(pile, [6, 1, 8], [0, 90, 0], last, () => ready);
  expect(motion.save()).toEqual({
    retarget: { position: [6, 1, 8], rotation: [0, 90, 0], locked: false, interactive: false },
  });
  tick(5);
  expect(first).not.toHaveBeenCalled();
  expect(last).not.toHaveBeenCalled();
  expect(pile.getLock()).toBe(true);
  ready = true;
  tick(0.1);
  expect(last).toHaveBeenCalledOnce();
  expect(pile.getLock()).toBe(false);
  expect(pile.interactable).toBe(false);
  expect(motion.save()).toBeUndefined();
});

test('a pending move follows the piece from its spawn callback to its permanent GUID', () => {
  const tick = clock();
  const piece = token('land');
  piece.memo = 'receipt';
  Object.assign(piece, { spawning: true });
  motion.stage(piece, [1, 2, 3], true);
  expect(piece.memo).toBe('dz:landing:[1,2,3,"receipt",true]');
  expect(motion.save()).toBeUndefined();
  Object.assign(piece, { spawning: false });
  expect(motion.busy(piece)).toBe(true);
  motion.home(piece, undefined, [0, 60, 0]);
  expect(piece.memo).toBe('receipt');
  const pending = motion.save();
  motion.cancel(piece);
  tick(5);
  expect(piece.setPosition).not.toHaveBeenCalled();
  vi.stubGlobal('getObjectFromGUID', () => undefined);
  vi.stubGlobal('getObjects', () => [piece]);
  motion.restore(pending);
  expect(piece.setPosition).toHaveBeenCalledExactlyOnceWith([1, 2, 3]);
  expect(piece.setRotation).toHaveBeenCalledExactlyOnceWith([0, 60, 0]);
  expect(piece.interactable).toBe(true);
  expect(piece.getLock()).toBe(true);
});

test('a damaged stowed coordinate falls back to the deck position and preserves the other axis', () => {
  const deck = Object.assign(token('deck'), {
    type: 'Deck' as const,
    memo: 'dz:stowed:[1,true,"receipt","12","bad",[1,1,1]]',
    setInvisibleTo: vi.fn(),
    setScale: vi.fn(),
  });
  motion.stow(deck);
  expect(deck.setPosition).toHaveBeenLastCalledWith([6, -0.75, 1]);
  motion.unstow(deck, true);
  expect(deck.setPosition).toHaveBeenLastCalledWith([12, 1, 2]);
  expect(deck.memo).toBe('receipt');
});

test('cancelling an update stops the animation without finishing the old flight', () => {
  const tick = clock();
  const finish = vi.fn();
  const update = vi.fn((eased: number) => eased < 0.5);
  run(0, 2, update, finish);
  tick(1);
  tick(2);
  expect(update.mock.calls).toEqual([
    [0, 0],
    [0.5, 0.5],
  ]);
  expect(finish).not.toHaveBeenCalled();
});

test('a lost model download and a normal completion share a single continuation', () => {
  const condition = vi.fn();
  vi.stubGlobal('Wait', { condition });
  const ready = vi.fn();
  const model = Object.assign(token('loading'), { loading_custom: true });
  loaded([model], ready);
  expect(ready).not.toHaveBeenCalled();
  expect(condition).toHaveBeenCalledExactlyOnceWith(ready, expect.any(Function), 60, ready);
  const settled = condition.mock.calls[0][1] as () => boolean;
  expect(settled()).toBe(false);
  model.loading_custom = false;
  expect(settled()).toBe(true);
});

test('the first half of a backwards turn wraps through zero degrees', () => {
  expect(sweep(15, -90, 0.5)).toBe(330);
});

test('halt clears a moving body and leaves a kinematic one alone, which Unity would warn about', () => {
  for (const kinematic of [false, true]) {
    const body = { get: (name: string) => name === 'isKinematic' && kinematic };
    const piece = {
      getComponent: (name: string) => (name === 'Rigidbody' ? body : undefined),
      setVelocity: vi.fn(),
      setAngularVelocity: vi.fn(),
    } as unknown as GObject;
    motion.halt(piece);
    const still = kinematic ? [] : [[[0, 0, 0]]];
    expect([piece.setVelocity, piece.setAngularVelocity].map((fn) => vi.mocked(fn).mock.calls)).toEqual([still, still]);
  }
});
