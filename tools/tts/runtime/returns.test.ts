import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createReturns } from './returns';

afterEach(() => {
  vi.unstubAllGlobals();
});

function card(guid: string, role = 'dz:traitors') {
  const piece: Partial<GObject> = {
    type: 'Card',
    getGUID: () => guid,
    getGMNotes: () => role,
    getData: () => ({ Name: 'Card', GMNotes: role }) as GObjectData,
    getZones: () => [],
    getRotation: () => ({ y: 120 }) as Vector,
    getLock: () => false,
    isDestroyed: () => false,
    attachHider: vi.fn(),
    setRotation: vi.fn(),
    setPosition: vi.fn(),
    setVelocity: vi.fn(),
    setAngularVelocity: vi.fn(),
  };
  return piece as GObject;
}

function deck(...roles: string[]) {
  return {
    ...card('deck'),
    type: 'Deck',
    getObjects: () => roles.map((gm_notes, index) => ({ guid: `card${index}`, gm_notes })),
  } as GObject;
}

function setup() {
  const play = { opening: { index: 1, steps: [{ kind: 'traitors' }] }, ring: [0, 4] };
  const callbacks: (() => void)[] = [];
  vi.stubGlobal('Wait', { frames: (callback: () => void) => callbacks.push(callback) });
  vi.stubGlobal('Player', {});
  vi.stubGlobal('getObjects', () => []);
  const returns = createReturns({
    seats: () => ['White', 'Red'],
    radius: 16,
    snap: (sector) => [[sector === 0 ? 16 : 0, 0, sector === 4 ? -16 : 0], 90] as LuaMultiReturn<[VectorTuple, number]>,
    isSkill: (data) => data.GMNotes === 'dz:supply:leaderSkills',
  });
  function take(piece: GObject, owner: PlayerSeatColor) {
    const shield = { type: 'FogOfWarTrigger', getData: () => ({ FogColor: owner }) } as GObject;
    piece.held_by_color = 'White';
    piece.getZones = () => [shield];
    returns.pick(play, piece, 'White');
    piece.getZones = () => [];
    returns.withdraw(play, shield, piece);
    piece.held_by_color = undefined;
  }
  function flush() {
    for (const callback of callbacks) {
      callback();
    }
    callbacks.length = 0;
  }
  return { play, returns, take, flush };
}

test('a helper returns cards to sector zero and keeps the south pile clear of the opening case', () => {
  const { play, returns, take, flush } = setup();
  const white = card('a');
  const red = deck('dz:traitors', 'dz:traitors', 'dz:traitors');
  take(white, 'White');
  take(red, 'Red');
  for (const piece of [white, red]) {
    expect(piece.setRotation).toHaveBeenCalledWith([0, 120, 180]);
  }
  returns.drop(play, white);
  returns.drop(play, red);
  expect(play.opening).toMatchObject({ returned: { a: 1, card0: 2, card1: 2, card2: 2 } });
  flush();
  expect(white.setPosition).toHaveBeenCalledWith([12.6, 1.05, 0]);
  expect(red.setPosition).toHaveBeenCalledWith([0, 1.0772, -11.2]);
  for (const piece of [white, red]) {
    expect(piece.setRotation).toHaveBeenLastCalledWith([0, 90, 180]);
  }
});

test('a flip finds a traitor in a second hand even when a different shield overlaps it', () => {
  const { play, returns, flush } = setup();
  const traitor = card('choice');
  const skill = card('skill', 'dz:supply:leaderSkills');
  const stack = deck('dz:traitors', 'dz:traitors');
  const shield = { type: 'FogOfWarTrigger', getData: () => ({ FogColor: 'White' }) } as GObject;
  traitor.getZones = () => [shield];
  const hands = [[skill, stack], [traitor]];
  vi.stubGlobal('Player', {
    Red: { seated: false, getHandCount: () => hands.length, getHandObjects: (index: number) => hands[index - 1] },
  });
  expect(returns.flip(play, skill)).toBeUndefined();
  expect(returns.flip(play, stack)).toBeUndefined();
  expect(returns.flip(play, traitor)).toBe(true);
  flush();
  expect(play.opening).toMatchObject({ returned: { choice: 2 } });
  expect(traitor.setPosition).toHaveBeenCalledExactlyOnceWith([0, 1.05, -11.2]);
  expect(traitor.setRotation).toHaveBeenCalledExactlyOnceWith([0, 90, 180]);
});

test('a normal shield determines ownership even when other private zones overlap it', () => {
  const { play, returns } = setup();
  const piece = card('overlap');
  piece.getZones = () =>
    [{ FogColor: 'White', FogReverseHiding: true }, { FogColor: 'Grey' }, { FogColor: 'Red' }].map(
      (data) => ({ type: 'FogOfWarTrigger', getData: () => data }) as GObject
    );
  returns.pick(play, piece, 'White');
  expect(returns.inTransit(piece)).toBe('Red');
  returns.drop(play, piece);
  expect(play.opening).not.toHaveProperty('returned');
});

test('an unassigned private zone protects a card and lets its holder withdraw it', () => {
  const { play, returns } = setup();
  const piece = card('hidden');
  const zone = { type: 'Hand', getData: () => ({ FogColor: 'Black' }) } as GObject;
  piece.held_by_color = 'Red';
  returns.withdraw(play, zone, piece);
  expect(returns.inTransit(piece)).toBe('Red');
  piece.getZones = () => [zone];
  piece.held_by_color = undefined;
  returns.drop(play, piece);
  expect(play.opening).not.toHaveProperty('returned');
});

test('a skill leaves the shield face down and stays where the player dropped it', () => {
  const { play, returns, take, flush } = setup();
  const skill = card('skill', 'dz:supply:leaderSkills');
  take(skill, 'Red');
  expect(skill.setRotation).toHaveBeenCalledWith([0, 120, 180]);
  returns.drop(play, skill);
  flush();
  expect(skill.setPosition).not.toHaveBeenCalled();
  expect(play.opening).not.toHaveProperty('returned');
});

test('a loose public traitor and a mixed deck stay out of the return piles', () => {
  const { play, returns, take, flush } = setup();
  const loose = card('loose');
  const mixed = deck('dz:traitors', 'dz:supply:treachery');
  returns.pick(play, loose, 'White');
  take(mixed, 'Red');
  for (const piece of [loose, mixed]) {
    expect(returns.inTransit(piece)).toBeUndefined();
    expect(returns.drop(play, piece)).toBeUndefined();
  }
  flush();
  expect(loose.setPosition).not.toHaveBeenCalled();
  expect(mixed.setPosition).not.toHaveBeenCalled();
});

test('leaving setup clears abandoned withdrawals and cancels pending drops', () => {
  const { play, returns, take, flush } = setup();
  const before = { ...play.opening };
  const abandoned = card('a');
  const dropped = card('b');
  vi.stubGlobal('getObjectFromGUID', (id: string) => (id === 'a' ? abandoned : dropped));
  take(abandoned, 'White');
  take(dropped, 'White');
  returns.drop(play, dropped);
  returns.leave(play);
  flush();
  expect(abandoned.attachHider).toHaveBeenLastCalledWith('dz:traitor:withdrawal', false);
  expect(returns.inTransit(abandoned)).toBeUndefined();
  expect(returns.count(dropped)).toBe(0);
  expect(play.opening).toEqual(before);
  expect(dropped.setPosition).not.toHaveBeenCalled();
});
