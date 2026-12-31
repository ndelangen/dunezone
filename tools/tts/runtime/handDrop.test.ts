import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createHandDrop } from './handDrop';
import type { HandDropPlay } from './handDrop';
import { role } from './treachery';

afterEach(() => {
  vi.unstubAllGlobals();
});

function card(guid: string, tag = role) {
  const piece: Partial<GObject> = {
    type: 'Card',
    getGUID: () => guid,
    getGMNotes: () => tag,
    getLock: () => false,
    getPosition: () => ({ y: 1 }) as Vector,
    getRotation: () => ({ y: 60 }) as Vector,
    isDestroyed: () => false,
    getZones: () => [],
    attachInvisibleHider: vi.fn(),
    setPosition: vi.fn(),
    setRotation: vi.fn(),
    deal: vi.fn(() => true),
  };
  return piece as GObject;
}

function setup(...pieces: GObject[]) {
  const play: HandDropPlay = {};
  const frames: (() => void)[] = [];
  const hand: GObject[] = [];
  const plan: { kind: string; guid: string }[] = [];
  const seats: PlayerSeatColor[] = ['Red'];
  vi.stubGlobal('Wait', { frames: (f: () => void) => frames.push(f) });
  vi.stubGlobal('Player', { White: { getHandCount: () => 1, getHandObjects: () => hand } });
  vi.stubGlobal('getObjects', () => pieces);
  vi.stubGlobal('getObjectFromGUID', (guid: string) => pieces.find((piece) => piece.getGUID() === guid));
  const drop = vi.fn();
  const refreshHands = vi.fn();
  const table = { participating: () => true, covers: () => true, shieldPiece: vi.fn(), handPrivacy: vi.fn() };
  const planPieces = { list: () => plan, owner: () => undefined, pick: vi.fn() };
  const drops = createHandDrop({ seats: () => seats, table, planPieces, bidding: () => true, drop, refreshHands });
  return { play, frames, hand, plan, seats, table, planPieces, drops, drop, refreshHands };
}

test('the public count includes private treachery once, but only a native hand confirms the lot', () => {
  const lot = card('lot');
  const held = card('carried');
  held.held_by_color = 'Red';
  const { drops, hand, plan, play } = setup(lot, held, card('traitor', 'dz:traitors'), card('old'));
  plan.push({ kind: 'card', guid: 'lot' }, { kind: 'card', guid: 'traitor' }, { kind: 'leader', guid: 'old' });
  const { carried } = drops;
  Object.assign(carried, { lot: 'White', carried: 'White', old: 'White', other: 'Red' });
  play.handDrops = { lot: 'White' };
  expect(drops.held('White', 'lot')).toEqual([0, false]);
  expect(drops.held('White', 'lot', play)).toEqual([2, false]);
  expect(carried).toEqual({ lot: 'White', carried: 'White', other: 'Red' });
  hand.push(lot);
  expect(drops.held('White', 'lot', play)).toEqual([2, true]);
  drops.clear();
  expect(carried).toEqual({});
  expect(drops.held('White', 'lot', play)).toEqual([1, true]);
});

test('a plan return keeps its slot until the hand takes over privacy', () => {
  const lot = card('lot');
  const { drops, frames, play, planPieces, table, refreshHands } = setup(lot);
  const target = { position: { x: 2, y: 3, z: 5 }, rotation: { y: 240 } } as Transform;
  expect(drops.sendToHand(lot, play, 'White', target)).toBe(true);
  expect(lot.setPosition).toHaveBeenCalledWith([2, 3, 5]);
  expect(lot.setRotation).toHaveBeenCalledWith([0, 60, 0]);
  expect(planPieces.pick).toHaveBeenCalledWith(play, lot, 'White');
  expect(drops.held('White', 'lot', play)).toEqual([1, false]);
  const zone = { type: 'HandTrigger', getData: () => ({ FogColor: 'White' }) } as GObject;
  lot.getZones = () => [zone];
  frames[0]();
  expect(table.handPrivacy).toHaveBeenCalledWith(zone, lot, true);
  expect(table.handPrivacy).toHaveBeenCalledBefore(vi.mocked(lot.attachInvisibleHider));
  expect(drops.carried).toEqual({});
  expect(play.handDrops).toBeUndefined();
  expect(refreshHands).toHaveBeenCalledOnce();
});

test('reloading a missing card clears only its own transfer', () => {
  const { drops, play, refreshHands } = setup();
  play.handDrops = { lost: 'Red', other: 'White' };
  drops.carried.lost = 'Red';
  drops.watchHandDrop(play, 'lost', 'Red');
  expect(play.handDrops).toEqual({ other: 'White' });
  expect(refreshHands).toHaveBeenCalledOnce();
});

test('a late callback from a failed deal leaves a retry to the same player covered', () => {
  const lot = card('lot');
  const { drops, frames, play } = setup(lot);
  vi.mocked(lot.deal).mockReturnValueOnce(false);
  expect(drops.sendToHand(lot, play, 'White')).toBe(false);
  expect(drops.sendToHand(lot, play, 'White')).toBe(true);
  lot.held_by_color = 'Red';
  frames[0]();
  expect(play.handDrops).toEqual({ lot: 'White' });
  expect(lot.attachInvisibleHider).toHaveBeenCalledOnce();
  frames[1]();
  expect(lot.setRotation).toHaveBeenCalledWith([0, 60, 180]);
  expect(play.handDrops).toBeUndefined();
});

test('dropping the current lot advances the auction once after a successful deal to a live seat', () => {
  const lot = card('lot');
  const zone = {
    type: 'FogOfWarTrigger',
    getPosition: () => ({ y: 0 }),
    getScale: () => ({ y: 2 }),
    getData: () => ({ Name: 'FogOfWarTrigger', FogColor: 'White' }),
    getGMNotes: () => 'dz:private',
  } as GObject;
  const { drops, play, seats, drop } = setup(zone);
  play.auction = { current: 'lot' };
  expect(drops.handDrop(lot, play, 'Red')).toBe(false);
  expect(lot.deal).not.toHaveBeenCalled();
  seats.push('White');
  play.auction.award = { lot: 'lot' };
  expect(drops.handDrop(lot, play, 'Red')).toBe(false);
  delete play.auction.award;
  expect(drops.handDrop(lot, play, 'Red')).toBe(true);
  expect(drops.handDrop(lot, play, 'Red')).toBe(true);
  expect(lot.deal).toHaveBeenCalledExactlyOnceWith(1, 'White');
  expect(drop).toHaveBeenCalledExactlyOnceWith(lot, play, 'Red');
  expect(drops.held('White', 'lot', play)).toEqual([0, false]);
});

test('older saves use the standard limit for seats with no recorded limit', () => {
  const { drops, play } = setup();
  play.auction = { limits: { Red: 8 } };
  expect(drops.handLimit(play, 'Red')).toBe(8);
  expect(drops.handLimit(play, 'White')).toBe(4);
});
