/* Ported from test-plan-pieces.py: real cards and leaders onto and off the private battle wheel. */
import { afterEach, expect, test } from 'vite-plus/test';

import type { BattleMode } from './battle';
import { createBattleTable } from './battle';
import { createBattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';
import { createPlanTable, fixtures } from './planTable';
import type { PlanTable } from './planTable';

type Scale = { x: number; y: number; z: number };

let t: PlanTable;
let current: { s: { uninstall(): void } } | undefined;
let leader: FakeObject;
let deck: FakeObject;
let announced: string[];

afterEach(() => {
  current?.s.uninstall();
  current = undefined;
});

function start(mode: BattleMode = 'advanced') {
  current?.s.uninstall();
  t = createPlanTable(mode);
  current = t;
  leader = t.s.find('First');
  deck = t.s.find('dz:supply:treachery');
  announced = [];
  t.g.printToAll = (text: string) => announced.push(text);
}

function stage(fixture = false) {
  current?.s.uninstall();
  const created = createBattleStage(fixture ? createBattleTable('advanced', false, fixtures()) : undefined);
  current = created;
  return created;
}

const byText = (a: string, b: string) => a.localeCompare(b);
const vector = (v: Scale) => ({ x: v.x, y: v.y, z: v.z });
const entries = (color: PlayerColor = 'White') => ((t.state().plans ?? {})[color] ?? []) as Data[];
const ids = (color: PlayerColor = 'White') => entries(color).map((entry) => entry.guid as string);
const hidersOf = (piece: FakeObject, key: string) =>
  Object.values((piece.hiders?.[key] ?? {}) as Record<string, string>);

function place(
  piece: FakeObject,
  { color = 'White', wheel = undefined as FakeObject | undefined, duration = undefined as number | undefined } = {}
) {
  const target = wheel ?? t.wheel;
  piece.zones = target.zones;
  t.s.dropOn(piece, target, color, duration);
}

function pick(piece: FakeObject, color: PlayerColor = 'White') {
  piece.held_by_color = color;
  t.g.onObjectPickUp(color, piece);
  t.s.flush();
  piece.held_by_color = undefined;
  expect(ids(color)).not.toContain(piece.getGUID());
  expect(piece.getLock()).toBe(false);
}

function expectDraggableOriginal(piece: FakeObject, [guid, scale, tag]: [string, Scale, string]) {
  expect(piece.isDestroyed()).toBe(false);
  expect(t.g.getObjectFromGUID(guid)).toBeDefined();
  expect(piece.getLock()).toBe(false);
  expect(piece.interactable).not.toBe(false);
  if (piece.type === 'Card') {
    expect(piece.getScale().x).toBeLessThan(scale.x);
  }
  expect(piece.use_gravity).toBeFalsy();
  pick(piece);
  expect(piece.use_gravity).toBe(true);
  expect(piece.getGUID()).toBe(guid);
  expect(vector(piece.getScale())).toEqual(scale);
  expect(piece.getGMNotes()).toBe(tag);
}

const fan = (cards: FakeObject[]) =>
  cards.map((card) => [vector(card.getPosition()), vector(card.getRotation()), vector(card.getScale())]);

function fourCardPlan() {
  start();
  const cards = Array.from({ length: 4 }, () => deck.takeObject() as FakeObject);
  const scales = Object.fromEntries(cards.map((card) => [card.getGUID(), vector(card.getScale())]));
  for (const card of cards.slice(0, 3)) {
    place(card);
  }
  expect(ids()).toHaveLength(3);
  const three = fan(ids().map((guid) => t.g.getObjectFromGUID(guid)));
  place(cards[3]!);
  expect(ids()).toHaveLength(4);
  return { cards: ids().map((guid) => t.g.getObjectFromGUID(guid) as FakeObject), scales, three };
}

const handOf = (color: string) =>
  (Object.values(t.g.Hands.getHands()) as FakeObject[]).find((o) => o.data.FogColor === color)!;

function moveToHand(card: FakeObject) {
  const hand = handOf('White');
  hand.cards = [card];
  const pos = hand.getPosition();
  card.setPosition([pos.x, pos.y, pos.z]);
  card.zones = [hand, t.private];
  return hand;
}

function expectInHand(card: FakeObject, hand: FakeObject, scale: Scale) {
  expect(vector(card.getPosition())).toEqual(vector(hand.getPosition()));
  expect(vector(card.getScale())).toEqual(scale);
  expect(card.use_gravity).toBe(true);
  expect(card.hiders?.['dz:battle-plan']).toBeUndefined();
  const hidden = hidersOf(card, 'dz:hand:' + hand.getGUID());
  expect(hidden).toContain('Red');
  expect(hidden).not.toContain('White');
}

const leaderStack = () => ['First', 'Second', 'Reserve'].map((name) => t.s.find(name));

test('the artwork is the original draggable piece in each dialing mode', () => {
  for (const mode of ['advanced', 'basic', 'gf92', 'kiss'] as const) {
    start(mode);
    expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:plan:'))).toBe(false);
    const card = deck.takeObject();
    const pieces = [leader, card];
    const originals = pieces.map((o) => [o.getGUID(), vector(o.getScale()), o.getGMNotes()] as [string, Scale, string]);
    const before = vector(t.wheel.getPosition());
    for (const piece of pieces) {
      place(piece);
    }
    expect(ids(), mode).toEqual(pieces.map((o) => o.getGUID()));
    expect(entries().map((entry) => entry.kind)).toEqual(['leader', 'card']);
    t.g.onObjectNumberTyped(t.wheel, 'White', 6);
    expect(t.wheel.xml).toContain('>6<');
    pieces.forEach((piece, i) => expectDraggableOriginal(piece, originals[i]!));
    expect(entries()).toHaveLength(0);
    expect(announced).toHaveLength(0);
    expect(vector(t.wheel.getPosition())).toEqual(before);
  }
});

test('identical cards can be removed individually and the fan recentres', () => {
  start();
  const first = deck.takeObject();
  const second = deck.takeObject();
  [second.data.CardID, second.data.CustomDeck] = [first.data.CardID, first.data.CustomDeck];
  const scale = vector(first.getScale());
  place(first);
  const centered = vector(first.getPosition());
  place(leader);
  place(second);
  expect(first.getPosition().x).not.toBe(second.getPosition().x);
  pick(first);
  expect(vector(first.getScale())).toEqual(scale);
  expect(ids().sort(byText)).toEqual([second.getGUID(), leader.getGUID()].sort(byText));
  expect(second.getPosition().x).toBeCloseTo(centered.x, 7);
  expect(second.getPosition().z).toBeCloseTo(centered.z, 7);
  pick(second);
  expect(ids()).toEqual([leader.getGUID()]);
});

test('drawing any card straight to a hand recentres the fan', () => {
  for (let slot = 0; slot < 4; slot += 1) {
    const { cards, scales, three } = fourCardPlan();
    const card = cards.splice(slot, 1)[0]!;
    const hand = moveToHand(card);
    hand.type = 'Hand';
    /* A native Draw can skip both the pickup and the drop. */
    t.g.onObjectEnterZone(hand!, card);
    t.s.flush();
    expect(ids(), `slot ${slot}`).toEqual(cards.map((o) => o.getGUID()));
    expect(fan(cards)).toEqual(three);
    expectInHand(card, hand, scales[card.getGUID()]!);
  }
});

test('a reload recentres the fan when a card is missing or already in a hand', () => {
  for (const inHand of [false, true]) {
    const { cards, scales, three } = fourCardPlan();
    const saved = t.state();
    const card = cards.splice(1, 1)[0]!;
    let hand: FakeObject | undefined;
    if (inHand) {
      hand = moveToHand(card);
    } else {
      Reflect.deleteProperty(t.g, 'onObjectDestroy');
      card.destruct();
    }
    t.s.discardCallbacks();
    t.load(saved);
    expect(ids(), `in hand ${inHand}`).toEqual(cards.map((o) => o.getGUID()));
    expect(fan(cards)).toEqual(three);
    if (hand) {
      expectInHand(card, hand, scales[card.getGUID()]!);
    }
  }
});

test("an opponent's hand cannot remove a card from the plan", () => {
  start();
  const card = deck.takeObject();
  place(card);
  t.g.onObjectEnterZone(handOf('Red'), card);
  t.s.flush();
  expect(ids()).toEqual([card.getGUID()]);
  expect(hidersOf(card, 'dz:battle-plan')).toContain('Red');
});

test('a hand event cannot release a pledged card', () => {
  const b = stage();
  b.claim();
  const card = b.addCard();
  b.flip('left');
  const hand = (Object.values(b.g.Hands.getHands()) as FakeObject[]).find((o) => o.data.FogColor === 'White');
  b.g.onObjectEnterZone(hand!, card);
  b.s.flush();
  expect(b.sides().left.ready).toBeTruthy();
  expect(card.getLock()).toBe(true);
  b.expectPrivateCard();
});

function expectReachable(cards: FakeObject[], leaders: FakeObject[]) {
  expect(new Set(cards.map((o) => o.getPosition().x)).size).toBe(4);
  expect(new Set(leaders.map((o) => o.getPosition().x)).size).toBe(3);
  expect(new Set(cards.map((o) => o.getRotation().y)).size).toBe(4);
  const zone = t.private;
  for (const piece of [...cards, ...leaders]) {
    const pos = piece.getPosition();
    const half = piece.getScale().x;
    expect(Math.abs(pos.x - zone.getPosition().x) + half).toBeLessThan(zone.getScale().x / 2);
    expect(Math.abs(pos.z - zone.getPosition().z) + half).toBeLessThan(zone.getScale().z / 2);
    expect(piece.getLock()).toBe(false);
    expect(piece.interactable).not.toBe(false);
  }
}

test('four cards and three leaders are individually reachable', () => {
  start();
  const cards = Array.from({ length: 4 }, () => deck.takeObject() as FakeObject);
  const leaders = leaderStack();
  const before = new Map([...cards, ...leaders].map((o) => [o.getGUID(), vector(o.getScale())]));
  for (const piece of [...cards, ...leaders]) {
    place(piece);
  }
  const sorted = () => ids().sort(byText);
  expect(sorted()).toEqual([...before.keys()].sort(byText));
  expectReachable(cards, leaders);
  t.load(t.state());
  expect(sorted()).toEqual([...before.keys()].sort(byText));
  for (const piece of [cards[1], leaders[0], cards[0], leaders[1], cards[3], cards[2], leaders[2]]) {
    pick(piece!);
    expect(vector(piece!.getScale())).toEqual(before.get(piece!.getGUID()));
    before.delete(piece!.getGUID());
    expect(sorted()).toEqual([...before.keys()].sort(byText));
  }
  expect(announced).toHaveLength(0);
});

test('the middle leader carries only the leader above it back to their slots', () => {
  start();
  const [top, middle, bottom] = leaderStack() as [FakeObject, FakeObject, FakeObject];
  const card = deck.takeObject();
  const homes = fan([top, middle]);
  for (const piece of [top, card, middle, bottom]) {
    place(piece);
  }
  expect(top.getPosition().y).toBeGreaterThan(middle.getPosition().y);
  middle.held_by_color = 'White';
  t.g.onObjectPickUp('White', middle);
  for (const x of [-2, -3.2]) {
    middle.setPosition([x, 2, t.wheel.getPosition().z]);
    t.s.flush(2);
    expect(ids()).toEqual([card.getGUID(), bottom.getGUID()]);
    expect(top.getPosition().x).toBeCloseTo(x, 7);
    expect(top.getPosition().y).toBeGreaterThan(middle.getPosition().y);
    expect(top.getLock()).toBe(true);
    expect(top.interactable).toBe(false);
  }
  middle.held_by_color = '';
  top.zones = [];
  t.g.onObjectDrop('White', middle);
  top.zones = t.wheel.zones;
  t.s.flush();
  [top, middle].forEach((piece, i) => {
    const [pos, , scale] = homes[i]!;
    expect(piece.getPosition().x).toBeCloseTo(pos.x, 7);
    expect(piece.getPosition().z).toBeCloseTo(pos.z, 7);
    expect(vector(piece.getScale())).toEqual(scale);
    expect(piece.getLock()).toBe(false);
    expect(piece.interactable).toBe(true);
    expect(piece.hiders?.['dz:battle-plan']).toBeUndefined();
  });
});

test('the bottom leader returns the stack in order or drops it on the board', () => {
  start();
  const leaders = leaderStack();
  const original = leaders.map((o) => vector(o.getScale()));
  for (const piece of leaders) {
    place(piece);
  }
  const bottom = leaders.at(-1)!;
  bottom.held_by_color = 'White';
  t.g.onObjectPickUp('White', bottom);
  bottom.held_by_color = '';
  place(bottom);
  expect(ids()).toEqual(leaders.map((o) => o.getGUID()));
  bottom.held_by_color = 'White';
  t.g.onObjectPickUp('White', bottom);
  bottom.setPosition([4, 2, 5]);
  for (const piece of leaders) {
    piece.zones = [];
  }
  t.s.flush(3);
  expect(ids()).toHaveLength(0);
  expect(new Set(leaders.map((o) => o.getPosition().y)).size).toBe(3);
  bottom.held_by_color = '';
  t.g.onObjectDrop('White', bottom);
  t.s.flush();
  leaders.forEach((piece, i) => {
    expect(vector(piece.getScale())).toEqual(original[i]);
    expect(piece.getLock()).toBe(false);
    expect(piece.use_gravity).toBe(true);
    expect(piece.getPosition().x).toBeCloseTo(4, 7);
    expect(piece.getPosition().z).toBeCloseTo(5, 7);
  });
  bottom.setPosition([10, 2, 5]);
  t.s.flush();
  expect(leaders[0]!.getPosition().x).toBeCloseTo(4, 7);
});

test('a reload during a lift releases the carried leaders', () => {
  start();
  const lower = t.s.find('Second');
  place(leader);
  place(lower);
  t.g.onObjectPickUp('Red', lower);
  expect(entries()).toHaveLength(2);
  lower.held_by_color = 'White';
  t.g.onObjectPickUp('White', lower);
  expect(leader.getLock()).toBe(true);
  const saved = t.state();
  t.s.discardCallbacks();
  lower.held_by_color = '';
  t.load(saved);
  expect(entries()).toHaveLength(0);
  expect(t.state().leaderLifts).toBeFalsy();
  expect(leader.getLock()).toBe(false);
  expect(leader.interactable).toBe(true);
  expect(leader.use_gravity).toBe(true);
  expect(leader.hiders?.['dz:battle-plan']).toBeUndefined();
});

test('sealed leaders cannot be lifted, even by the owner', () => {
  const b = stage(true);
  b.claim();
  const [top, lower] = ['First', 'Second'].map((name) => b.s.find(name)) as [FakeObject, FakeObject];
  for (const piece of [top, lower]) {
    piece.zones = b.white.zones;
    b.s.dropOn(piece, b.white);
  }
  b.plan(2);
  b.flip('left');
  const before = b.state().plans.White;
  expect(before).toHaveLength(2);
  b.g.onObjectPickUp('White', lower);
  expect(b.state().plans.White).toEqual(before);
  expect(top.getLock()).toBe(true);
  expect(lower.getLock()).toBe(true);
  expect(b.state().leaderLifts).toBeFalsy();
});

test('roles sort stably and a fifth card cannot change the preview', () => {
  start();
  const [other, first, weapon, second] = Array.from({ length: 4 }, () => deck.takeObject() as FakeObject) as [
    FakeObject,
    FakeObject,
    FakeObject,
    FakeObject,
  ];
  const extra = t.s.spawnObjectData({ data: structuredClone(weapon.getData()) });
  weapon.memo = 'dz:battle:1';
  first.memo = 'dz:battle:2';
  second.memo = 'dz:battle:2';
  extra.memo = 'dz:battle:1';
  for (const piece of [other, first, leader, weapon, second]) {
    place(piece);
  }
  const order = [weapon, first, second, other];
  const check = () => {
    expect(
      entries()
        .filter((it) => it.kind === 'card')
        .map((it) => it.guid)
    ).toEqual(order.map((o) => o.getGUID()));
    expect([...order].sort((a, b) => a.getPosition().x - b.getPosition().x)).toEqual(order);
  };
  check();
  place(extra);
  expect(ids()).not.toContain(extra.getGUID());
  check();
  pick(first);
  order.splice(order.indexOf(first), 1);
  check();
  place(extra);
  order.splice(1, 0, extra);
  check();
});

test('a reload resets the fan after native collisions before Lua starts', () => {
  start();
  const card = deck.takeObject();
  place(card);
  place(deck.takeObject());
  const position = vector(card.getPosition());
  const yaw = card.getRotation().y;
  const saved = t.state();
  card.setPosition([0, -2, 0]);
  card.setRotation([14, 56, 22]);
  const moves: string[] = [];
  card.setVelocity = (v: Data) => moves.push(Object.values(v).join());
  card.setAngularVelocity = card.setVelocity;
  const lookup = t.g.getObjectFromGUID;
  t.g.getObjectFromGUID = (guid: string) => (guid === card.getGUID() ? undefined : lookup(guid));
  t.load(saved);
  expect(ids()).toContain(card.getGUID());
  expect(vector(card.getPosition())).toEqual(position);
  expect(card.getRotation().y).toBeCloseTo(yaw, 7);
  expect(moves).toContain('0,0,0');
  expect(t.g.tryObjectRotate(card, yaw + 30, 0, 'White', yaw, 0)).toBe(false);
  expect(t.g.tryObjectRotate(card, yaw, 180, 'White', yaw, 0)).toBe(false);
});

test('dropping the same piece again never shrinks it twice', () => {
  start();
  const card = deck.takeObject();
  const original = vector(card.getScale());
  place(card);
  const reduced = vector(card.getScale());
  for (let i = 0; i < 3; i += 1) {
    pick(card);
    expect(vector(card.getScale())).toEqual(original);
    place(card);
    expect(vector(card.getScale())).toEqual(reduced);
    expect(ids()).toEqual([card.getGUID()]);
  }
  pick(card);
  expect(vector(card.getScale())).toEqual(original);
});

test('a pickup before the drop settles cancels the pending pose', () => {
  start();
  const card = deck.takeObject();
  const original = vector(card.getScale());
  place(card, { duration: 0 });
  card.held_by_color = 'White';
  t.g.onObjectPickUp('White', card);
  card.setPosition([-3, 1, -32]);
  t.s.flush();
  expect(entries()).toHaveLength(0);
  expect(vector(card.getScale())).toEqual(original);
  expect(card.getPosition().x).toBe(-3);
});

test("a second drop cannot pull a card out of a player's grip", () => {
  start();
  const held = deck.takeObject();
  const fresh = deck.takeObject();
  place(held);
  const original = vector(fresh.getScale());
  held.held_by_color = 'White';
  held.setPosition([-3, 1, -32]);
  /* TTS has reported the second drop before the first pickup callback. */
  place(fresh);
  expect(held.getPosition().x).toBe(-3);
  expect(vector(fresh.getScale())).toEqual(original);
  expect(ids()).not.toContain(fresh.getGUID());
  pick(held);
  place(fresh);
  expect(ids()).toEqual([fresh.getGUID()]);
});

test('a card returns to the hand and a leader to its own slot', () => {
  start();
  const card = deck.takeObject();
  const position = vector(leader.getPosition());
  for (const piece of [leader, card]) {
    place(piece);
    pick(piece);
  }
  const hand = handOf('White');
  card.zones = [hand, t.private];
  t.s.dropOn(card, hand);
  t.g.onObjectEnterZone(hand!, card);
  leader.setPosition([-3.2, 1, t.wheel.getPosition().z]);
  t.g.onObjectDrop('White', leader);
  t.s.flush();
  expect(entries()).toHaveLength(0);
  expect(card.isDestroyed()).toBe(false);
  expect(leader.getPosition().x).toBeCloseTo(position.x, 7);
  expect(leader.getPosition().z).toBeCloseTo(position.z, 7);
});

test('a reload preserves the identity and the scale to restore on pickup', () => {
  start();
  const piece = deck.takeObject();
  piece.setScale([0.95, 0.72, 0.96]);
  const original = vector(piece.getScale());
  place(piece);
  place(leader);
  const before = ids();
  const small = vector(piece.getScale());
  for (let i = 0; i < 2; i += 1) {
    t.s.discardCallbacks();
    t.load(t.state());
    expect(ids()).toEqual(before);
    expect(vector(piece.getScale())).toEqual(small);
    expect(piece.getLock()).toBe(false);
  }
  pick(piece);
  expect(vector(piece.getScale())).toEqual(original);
  expect(ids()).toEqual([leader.getGUID()]);
});

test("dropping a card on an opponent's private wheel leaves the plan alone", () => {
  start();
  const card = deck.takeObject();
  place(card, { color: 'Red' });
  expect(entries()).toHaveLength(0);
  expect(entries('Red')).toHaveLength(0);
  place(card, { color: 'Red', wheel: t.red });
  expect(ids('Red')).toEqual([card.getGUID()]);
  expect(entries()).toHaveLength(0);
  pick(card, 'Red');
  expect(announced).toHaveLength(0);
});

test('Harkonnen can plan with a captured leader and return the same portrait after a reload', () => {
  start('kiss');
  const guid = leader.getGUID();
  const home = vector(leader.getPosition());
  const original = vector(leader.getScale());
  place(leader, { color: 'Red', wheel: t.red });
  expect(ids('Red')).toEqual([guid]);
  expect(entries()).toHaveLength(0);
  t.s.discardCallbacks();
  t.load(t.state());
  expect(ids('Red')).toEqual([guid]);
  expect(hidersOf(leader, 'dz:battle-plan')).toContain('White');
  expect(hidersOf(leader, 'dz:battle-plan')).not.toContain('Red');
  const pose = vector(leader.getPosition());
  t.g.onObjectPickUp('White', leader);
  t.g.onObjectDrop('White', leader);
  t.s.flush();
  expect(ids('Red')).toEqual([guid]);
  expect(vector(leader.getPosition())).toEqual(pose);
  pick(leader, 'Red');
  expect(leader.getGMNotes()).toBe('dz:leader:1');
  expect(vector(leader.getScale())).toEqual(original);
  leader.zones = [t.private];
  t.s.dropOn(leader, t.private, 'Red');
  expect(leader.getPosition().x).toBeCloseTo(home.x, 7);
  expect(leader.getPosition().z).toBeCloseTo(home.z, 7);
});

test("the captured leader reveals with its captor, but the public wheel ignores other factions' drops", () => {
  const b = stage(true);
  b.claim();
  const captured = b.s.find('First');
  captured.zones = b.red.zones;
  b.s.dropOn(captured, b.red, 'Red');
  b.plan(2);
  b.flip('left');
  b.flip('right', 'Red');
  expect(b.state().battle.stage).toBe('revealed');
  const display = b.s.find('dz:reveal:Red:advanced');
  expect(captured.getGMNotes()).toBe('dz:leader:1');
  expect(captured.hiders?.['dz:battle-plan']).toBeUndefined();
  expect(Math.abs(captured.getPosition().z - display.getPosition().z)).toBeLessThan(4);
  const other = b.s.find('Second');
  other.zones = [];
  b.s.dropOn(other, display, 'Red');
  expect(other.getPosition().x).toBe(display.getPosition().x);
  expect(other.getPosition().z).toBe(display.getPosition().z);
});

test('owner-only pickup and visibility survive a reload and the countdown', () => {
  const b = stage();
  const { g } = b;
  g.Player.Action = { PickUp: 8 };
  b.prepare();
  const card = b.card;
  const permits = (color: string, ...pieces: FakeObject[]) => g.onPlayerAction(g.Player[color], 8, pieces) as boolean;
  const expectPrivate = () => {
    const hidden = hidersOf(card, 'dz:battle-plan');
    for (const color of ['Grey', 'Black', 'Red']) {
      expect(hidden).toContain(color);
    }
    expect(hidden).not.toContain('White');
    expect(permits('Red', card)).toBe(false);
    expect(permits('Red', b.s.find('dz:faction:2'), card)).toBe(false);
  };
  expectPrivate();
  expect(permits('White', card)).toBe(false);
  b.s.discardCallbacks();
  card.hiders = {};
  b.load(b.state());
  expectPrivate();
  expect(permits('White', card)).toBe(true);
  const drops: string[] = [];
  card.drop = () => drops.push(card.getGUID());
  const before = vector(card.getPosition());
  card.setPosition([1, 1, 1]);
  g.onObjectPickUp('Red', card);
  expect(vector(card.getPosition())).toEqual(before);
  expect(drops).toEqual([card.getGUID()]);
  b.expectPrivateCard();
  g.onObjectPickUp('White', card);
  expect(card.hiders?.['dz:battle-plan']).toBeUndefined();
  expect(vector(card.getScale())).toEqual(b.originalScale);
});

test('a missing, ambiguous or reversed fog rejects the drop', () => {
  start();
  const card = deck.takeObject();
  const original = vector(card.getScale());
  const white = t.private;
  const red = t.red.zones[0] as FakeObject;
  for (const zones of [[], [red], [white, red]]) {
    t.wheel.zones = zones;
    place(card);
    expect(entries()).toHaveLength(0);
    expect(vector(card.getScale())).toEqual(original);
  }
  t.wheel.zones = [white];
  white.data.FogReverseHiding = true;
  place(card);
  expect(entries()).toHaveLength(0);
  expect(announced).toHaveLength(0);
});

test('a basic plan ignores spice and a deck', () => {
  start('basic');
  for (const piece of [t.purse.takeObject() as FakeObject, deck]) {
    const original = vector(piece.getScale());
    place(piece);
    expect(entries()).toHaveLength(0);
    expect(vector(piece.getScale())).toEqual(original);
  }
});

test('a piece lost on reload cannot claim an identical card', () => {
  start();
  const first = deck.takeObject();
  const other = deck.takeObject();
  [other.data.CardID, other.data.CustomDeck] = [first.data.CardID, first.data.CustomDeck];
  const original = vector(other.getScale());
  place(first);
  place(leader);
  const saved = t.state();
  first.destruct();
  t.s.discardCallbacks();
  t.load(saved);
  expect(ids()).toEqual([leader.getGUID()]);
  expect(vector(other.getScale())).toEqual(original);
});
