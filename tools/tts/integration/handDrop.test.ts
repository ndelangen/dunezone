/* Ported from test-hand-drop.py: a loose treachery card dropped on a shield goes to that shield's owner. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createBattleTable } from './battle';
import type { BattleTable } from './battle';
import type { Data, FakeObject } from './fakeTable';

let t: BattleTable;
let fog: Record<string, FakeObject>;
let hands: Record<string, FakeObject>;
let card: FakeObject;
let deals: string[];

const viewers = (piece: FakeObject, key: string) => Object.values((piece.hiders?.[key] ?? {}) as Data) as string[];

function deal(count: number, color: string) {
  expect(count).toBe(1);
  const seen = viewers(card, 'dz:hand-drop');
  expect(seen).not.toContain(color);
  expect(seen).toContain('Grey');
  expect(seen).toContain(color === 'White' ? 'Red' : 'White');
  deals.push(color);
}

beforeEach(() => {
  t = createBattleTable();
  t.atStations();
  fog = Object.fromEntries(
    t.s
      .objects()
      .filter((o) => o.getGMNotes() === 'dz:private')
      .map((o) => [o.data.FogColor as string, o])
  );
  hands = Object.fromEntries(
    (Object.values(t.g.Hands.getHands()) as FakeObject[]).map((o) => [o.data.FogColor as string, o])
  );
  for (const color of ['White', 'Red']) {
    const hand = hands[color]!;
    hand.cards = [];
    t.g.Player[color].getHandCount = () => 1;
    t.g.Player[color].getHandObjects = () => hand.cards;
  }
  card = t.s.find('dz:supply:treachery');
  deals = [];
  card.deal = deal;
});

afterEach(() => {
  t.s.uninstall();
});

function handDrop(piece: FakeObject, color: string | undefined) {
  const { modules, session } = t.s.session();
  return (modules.decks as Data).handDrop(piece, session.state.play, color) as boolean;
}

function over(obj: FakeObject, zone: FakeObject) {
  const p = zone.getPosition();
  obj.setPosition([p.x, 1, p.z]);
  obj.zones = [zone];
}

function arrive(color: string) {
  const hand = hands[color]!;
  over(card, hand);
  hand.cards[0] = card;
  t.g.onObjectEnterZone(hand, card);
}

test('a seated helper without a faction can deal but cannot see the card', () => {
  expect(fog).not.toHaveProperty('Blue');
  t.g.Player.Blue.seated = true;
  over(card, fog.Red!);
  t.g.onObjectDrop('Blue', card);
  expect(deals).toEqual(['Red']);
  expect(viewers(card, 'dz:hand-drop')).toContain('Blue');
  arrive('Red');
  t.s.flush();
  const hidden = viewers(card, 'dz:hand:' + hands.Red!.getGUID());
  expect(hidden).toContain('Blue');
  expect(hidden).not.toContain('Red');
});

test("a foreign player's drop deals the same card once, in private", () => {
  over(card, fog.Red!);
  /* Zone callbacks may lag cursor movement by one frame. */
  card.zones = [];
  t.g.onObjectDrop('White', card);
  t.g.onObjectDrop('White', card);
  t.s.flush(10);
  expect(deals).toEqual(['Red']);
  expect(t.state().handDrops).toEqual({ [card.getGUID()]: 'Red' });
  arrive('Red');
  t.s.flush();
  expect(card.hiders?.['dz:hand-drop']).toBeUndefined();
  expect(viewers(card, 'dz:hand:' + hands.Red!.getGUID())).toContain('White');
  expect(t.state().handDrops).toBeUndefined();
  t.g.onObjectDrop('Red', card);
  expect(deals).toEqual(['Red']);
});

test('a saved transfer finishes without dealing again', () => {
  over(card, fog.White!);
  card.setGMNotes('dz:treachery');
  expect(handDrop(card, 'Red')).toBe(true);
  const saved = t.state();
  t.s.discardCallbacks();
  arrive('White');
  t.load(saved);
  expect(deals).toEqual(['White']);
  expect(t.state().handDrops).toBeUndefined();
  expect(card.hiders?.['dz:hand-drop']).toBeUndefined();
});

test('the private wheel claims its card before the hand', () => {
  card.zones = t.wheel.zones;
  t.s.dropOn(card, t.wheel, 'White');
  expect((t.state().plans.White as Data[]).map((entry) => entry.guid)).toEqual([card.getGUID()]);
  expect(handDrop(card, 'White')).toBe(false);
  expect(deals).toHaveLength(0);
});

test('typing one returns the original card to its owner once', () => {
  const original = { ...card.getScale() };
  const player = t.g.Player.White;
  const hand = hands.White!;
  player.getHandTransform = () => ({ position: hand.getPosition(), rotation: hand.getRotation() });
  card.zones = t.wheel.zones;
  t.s.dropOn(card, t.wheel, 'White');
  for (const [color, number] of [
    ['Red', 1],
    ['White', 2],
  ] as const) {
    expect(t.g.onObjectNumberTyped(card, color, number)).toBe(true);
  }
  expect(deals).toHaveLength(0);
  player.getHandCount = () => 0;
  expect(t.g.onObjectNumberTyped(card, 'White', 1)).toBe(true);
  expect(t.state().plans.White).toBeTruthy();
  player.getHandCount = () => 1;
  const slot = { ...card.getPosition() };
  card.use_hands = false;
  expect(t.g.onObjectNumberTyped(card, 'White', 1)).toBe(true);
  expect({ ...card.getPosition() }).toEqual(slot);
  expect(t.state().plans.White).toBeTruthy();
  expect(t.state().handDrops).toBeUndefined();
  card.use_hands = true;
  for (let i = 0; i < 2; i += 1) {
    expect(t.g.onObjectNumberTyped(card, 'White', 1)).toBe(true);
  }
  expect(deals).toHaveLength(0);
  expect({ ...card.getPosition() }).toEqual({ ...hand.getPosition() });
  expect(viewers(card, 'dz:hand-drop')).toContain('Red');
  expect(t.state().plans?.White).toBeFalsy();
  expect({ ...card.getScale() }).toEqual(original);
  arrive('White');
  t.s.flush();
  expect(t.state().handDrops).toBeUndefined();
});

test('unrelated pieces and ineligible drops stay on the table', () => {
  over(card, fog.Red!);
  for (const color of [undefined, 'Grey', 'Black', 'Blue']) {
    expect(handDrop(card, color), color).toBe(false);
  }
  for (const tag of ['dz:traitors', 'dz:supply:fate', 'dz:supply:storm', '']) {
    card.setGMNotes(tag);
    expect(handDrop(card, 'White'), tag).toBe(false);
  }
  card.setGMNotes('dz:treachery');
  for (const [prop, value] of [
    ['held_by_color', 'White'],
    ['use_hands', false],
    ['interactable', false],
  ] as const) {
    const old = card[prop];
    card[prop] = value;
    expect(handDrop(card, 'White'), prop).toBe(false);
    card[prop] = old;
  }
  card.setLock(true);
  expect(handDrop(card, 'White')).toBe(false);
  card.setLock(false);
  card.type = 'Deck';
  expect(handDrop(card, 'White')).toBe(false);
  card.type = 'Card';
  t.g.Player.Red.getHandCount = () => 0;
  expect(handDrop(card, 'White')).toBe(false);
  expect(deals).toHaveLength(0);
});

test('ambiguous, stale and reversed zones are ignored', () => {
  over(card, fog.Red!);
  fog.Red!.data.FogReverseHiding = true;
  expect(handDrop(card, 'White')).toBe(false);
  fog.Red!.data.FogReverseHiding = false;
  for (const other of [fog.White!, hands.Red!]) {
    const before = other.getPosition();
    const center = fog.Red!.getPosition();
    other.setPosition([center.x, before.y, center.z]);
    expect(handDrop(card, 'White')).toBe(false);
    other.setPosition([before.x, before.y, before.z]);
  }
  card.setPosition([0, 1, 0]);
  expect(handDrop(card, 'White')).toBe(false);
  expect(deals).toHaveLength(0);
});

test('a slow flight stays private and a stranded card lands face down', () => {
  over(card, fog.Red!);
  card.setRotation([0, 0, 0]);
  expect(handDrop(card, 'White')).toBe(true);
  card.zones = [];
  card.setPosition([0, 2, 0]);
  card.isSmoothMoving = () => true;
  t.s.flush(140);
  expect(viewers(card, 'dz:hand-drop')).toContain('White');
  expect(handDrop(card, 'White')).toBe(true);
  card.isSmoothMoving = () => false;
  t.s.flush();
  expect(card.is_face_down).toBe(true);
  expect(card.hiders?.['dz:hand-drop']).toBeUndefined();
  expect(deals).toEqual(['Red']);
});

test('hand membership blocks a duplicate while zone callbacks lag', () => {
  over(card, fog.Red!);
  hands.White!.cards[0] = card;
  expect(handDrop(card, 'White')).toBe(false);
  expect(deals).toHaveLength(0);
});

test('a failed native deal releases only the transfer hider', () => {
  over(card, fog.Red!);
  card.attachInvisibleHider('existing', true, ['White']);
  card.deal = () => false;
  expect(handDrop(card, 'White')).toBe(false);
  t.s.flush();
  expect(t.state().handDrops).toBeUndefined();
  expect(card.hiders?.['dz:hand-drop']).toBeUndefined();
  expect(viewers(card, 'existing')).toEqual(['White']);
});
