/* Ported from test-returns.py: private traitor withdrawals against the setup script. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { duringSetup, tableObject } from './fixtures';
import { createOpeningTable } from './openingCards';
import type { OpeningTable } from './openingCards';
import { sessionOptions } from './session';

let t: OpeningTable;
let white: FakeObject;
let red: FakeObject;

/* The returns fixture ran with the script, so a reload deals a fresh opening before restoring. */
beforeEach(() => {
  t = createOpeningTable((table) => {
    table.begin(8);
    table.play.count = 2;
    table.play.ring = [3, 11];
    white = table.g.spawnObjectData({ data: { Name: 'HandTrigger', GMNotes: 'dz:hand', FogColor: 'White' } });
    red = table.g.spawnObjectData({ data: { Name: 'FogOfWarTrigger', GMNotes: 'dz:private', FogColor: 'Red' } });
  });
});

afterEach(() => {
  t.s.uninstall();
});

const returns = () => t.s.modules().Returns;
const kept = () => t.s.modules().OpeningCards.kept() as Record<string, number>;

function take(card: FakeObject, zone: FakeObject, color: PlayerColor) {
  card.zones = [zone];
  card.held_by_color = color;
  returns().pick(t.play, tableObject(card), color);
  card.zones = [];
  returns().withdraw(t.play, tableObject(zone), tableObject(card));
}

function release(card: FakeObject) {
  card.held_by_color = undefined;
  returns().drop(t.play, tableObject(card));
}

function dealTraitors() {
  t.play.opening.count = 4;
  t.run('deal');
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([4, 4]);
  /* Keep native card IDs when the simulated deck takes ownership. */
  for (const hand of Object.values(t.hands)) {
    for (const card of hand) {
      card.data.GUID = card.getGUID();
    }
  }
}

function dragTraitor(color: PlayerColor) {
  const card = t.hands[color]![0]!;
  card.held_by_color = color;
  t.g.onObjectPickUp(color, card);
  t.hands[color]!.shift();
  card.setPosition([3, 1, 5]);
  card.held_by_color = undefined;
  t.g.onObjectDrop(color, card);
  return card.getGUID() as string;
}

function proceed() {
  t.s.modules().OpeningCards.pack(duringSetup(t.play), (problem?: string) => {
    if (problem) {
      throw new Error(problem);
    }
    t.play.opening.index = 2;
  });
}

function spot(seat: number) {
  const [p, theta] = t.s.modules().Ring.snap(t.play.ring[seat - 1]) as [number[], number];
  const radius = sessionOptions().ringRadius;
  return [(p[0]! * 12.6) / radius, (p[2]! * 12.6) / radius, theta] as const;
}

function expectSlot(piece: FakeObject, seat: number) {
  const [x, z, angle] = spot(seat);
  const pos = piece.getPosition();
  expect(pos.x).toBeCloseTo(x, 7);
  expect(pos.z).toBeCloseTo(z, 7);
  expect(Math.hypot(pos.x, pos.z)).toBeCloseTo(12.6, 7);
  expect(piece.getRotation().y).toBe(angle);
  expect(piece.is_face_down).toBe(true);
}

function expectReturnDeck(seat: number, ids: string[]) {
  const decks: FakeObject[] = [];
  for (const piece of t.s.objects()) {
    if (piece.type !== 'Deck') {
      continue;
    }
    const members = (piece.getObjects() as Data[]).map((entry) => entry.guid as string);
    if (ids.some((id) => members.includes(id))) {
      expect([...members].sort()).toEqual([...ids].sort());
      decks.push(piece);
    }
  }
  expect(decks).toHaveLength(1);
  expectSlot(decks[0]!, seat);
  for (const guid of ids) {
    expect(t.g.getObjectFromGUID(guid)).toBeUndefined();
    expect(t.play.opening.returned[guid]).toBe(seat);
  }
}

test("a flip returns one traitor to its owner's sector", () => {
  t.run('deal');
  const a = t.hands.Red[0]!;
  expect(kept().Red).toBe(2);
  /* TTS removes the card from the native hand when it moves out. */
  const move = a.setPosition;
  a.setPosition = (position: unknown) => {
    expect(a.is_face_down, 'The traitor left the hand face up').toBe(true);
    move(position);
    if (t.hands.Red[0] === a) {
      t.hands.Red.shift();
    }
  };
  a.setPositionSmooth = a.setPosition;
  const allowed = t.g.tryObjectRotate(a, 0, 180, 'Green', 0, 0);
  t.s.flush();
  expect(allowed).toBe(false);
  expectSlot(a, 2);
  expect(t.play.opening.returned[a.getGUID()]).toBe(2);
  expect({ ...kept() }).toEqual({ White: 2, Red: 1 });
  expect(returns().inTransit(tableObject(a))).toBeUndefined();
});

test('a face-down traitor returns on one flip and stays face down', () => {
  t.run('deal');
  const a = t.hands.White[0]!;
  a.setRotation([0, 0, 180]);
  expect(t.g.tryObjectRotate(a, 0, 0, 'White', 0, 180)).toBeFalsy();
  t.s.flush();
  expectSlot(a, 1);
});

test('only a full flip during traitor setup returns a card', () => {
  t.run('deal');
  const a = t.hands.White[0]!;
  expect(t.g.tryObjectRotate(a, 15, 0, 'White', 0, 0)).toBeTruthy();
  expect(t.g.tryObjectRotate(a, 0, 15, 'White', 0, 0)).toBeTruthy();
  a.setRotation([0, 0, 165]);
  expect(t.g.tryObjectRotate(a, 0, 180, 'White', 0, 165)).toBeTruthy();
  t.s.flush();
  a.setRotation([0, 0, 0]);
  t.play.opening.index = 2;
  expect(t.g.tryObjectRotate(a, 0, 180, 'White', 0, 0)).toBeTruthy();
  t.s.flush();
  expect(a.getPosition().z).toBe(23);
  expect(t.play.opening.returned).toBeUndefined();
});

test('flipping a skill, or a traitor outside the hand, does not return it', () => {
  const skill = t.pile('dz:supply:leaderSkills', 1);
  skill.setRotation([0, 0, 0]);
  t.hands.White.push(skill);
  const deck = t.pile('dz:traitors', 2);
  t.hands.White.push(deck);
  const loose = t.pile('dz:traitors', 1);
  loose.setRotation([0, 0, 0]);
  expect(t.g.tryObjectRotate(skill, 0, 180, 'White', 0, 0)).toBeTruthy();
  expect(t.g.tryObjectRotate(deck, 180, 0, 'White', 180, 180)).toBeTruthy();
  expect(t.g.tryObjectRotate(loose, 0, 180, 'White', 0, 0)).toBeTruthy();
  loose.zones = [red];
  expect(t.g.tryObjectRotate(loose, 0, 180, 'Red', 0, 0)).toBeTruthy();
  t.s.flush();
  for (const piece of [skill, deck, loose]) {
    expect(piece.getPosition().x).toBe(5);
  }
  expect(t.play.opening.returned).toBeUndefined();
});

test('dragging a traitor back into the hand keeps it', () => {
  t.run('deal');
  const a = t.hands.White[0]!;
  a.held_by_color = 'White';
  t.g.onObjectPickUp('White', a);
  /* The hand can still list a card while the pointer turns it over. */
  expect(t.g.tryObjectRotate(a, 0, 180, 'White', 0, 0)).toBeTruthy();
  t.hands.White.shift();
  t.s.flush();
  expect(returns().inTransit(tableObject(a))).toBe('White');
  expect(a.is_face_down).toBe(true);
  t.hands.White.push(a);
  a.held_by_color = undefined;
  t.g.onObjectDrop('White', a);
  t.s.flush();
  expect(a.getPosition().z).toBe(23);
  expect(t.play.opening.returned).toBeUndefined();
  expect(kept().White).toBe(2);
});

test('a hand card remains face down while held across proceed', () => {
  const a = t.pile('dz:traitors', 1);
  a.setRotation([0, 180, 0]);
  a.attachHider = (key: string, hidden: boolean) => {
    expect(key).toBe('dz:traitor:withdrawal');
    a.masked = hidden;
  };
  take(a, white, 'White');
  a.zones = [white];
  proceed();
  t.s.flush();
  expect(t.play.opening.index).toBe(2);
  expect(returns().inTransit(tableObject(a))).toBe('White');
  a.zones = [];
  expect(a.masked).toBe(true);
  expect(a.held_flip_index).toBe(12);
  release(a);
  t.s.flush();
  expect(a.is_face_down).toBe(true);
  expect(a.masked).toBe(false);
});

test('three simultaneous drops make one face-down deck', () => {
  dealTraitors();
  const ids = [1, 2, 3].map(() => dragTraitor('White'));
  t.s.flush();
  expectReturnDeck(1, ids);
  expect({ ...kept() }).toEqual({ White: 1, Red: 4 });
});

test('a native merge of two returns still collects the third', () => {
  dealTraitors();
  const ids = [1, 2, 3].map(() => dragTraitor('White'));
  t.s.flush(2);
  t.g.group(ids.slice(0, 2).map((guid) => t.g.getObjectFromGUID(guid)));
  t.s.flush();
  expectReturnDeck(1, ids);
});

test('a reload between placement and grouping finishes the stack', () => {
  dealTraitors();
  const ids = [1, 2, 3].map(() => dragTraitor('White'));
  t.s.flush(2);
  t.reload();
  expectReturnDeck(1, ids);
});

test('a card moved away before grouping stays where the player put it', () => {
  dealTraitors();
  const ids = [1, 2, 3].map(() => dragTraitor('White'));
  t.s.flush(2);
  const moved = t.g.getObjectFromGUID(ids.pop()) as FakeObject;
  expectSlot(moved, 1);
  t.g.onObjectPickUp('White', moved);
  moved.setPosition([0, 1, 4]);
  t.g.onObjectDrop('White', moved);
  t.s.flush();
  expectReturnDeck(1, ids);
  expect(moved.isDestroyed()).toBe(false);
  expect({ ...moved.getPosition() }).toEqual({ x: 0, y: 1, z: 4 });
});

test('staggered drops add the third card to the same deck', () => {
  dealTraitors();
  const ids: string[] = [];
  for (let i = 0; i < 3; i += 1) {
    ids.push(dragTraitor('Red'));
    t.s.flush();
  }
  expectReturnDeck(2, ids);
  expect({ ...kept() }).toEqual({ White: 4, Red: 1 });
});

test('flips and manual drops share one deck', () => {
  dealTraitors();
  const first = dragTraitor('White');
  t.s.flush();
  const card = t.hands.White[0]!;
  const second = card.getGUID() as string;
  expect(t.g.tryObjectRotate(card, 0, 180, 'White', 0, 0)).toBe(false);
  t.hands.White.shift();
  t.s.flush();
  expectReturnDeck(1, [first, second]);
  const third = dragTraitor('White');
  t.s.flush();
  expectReturnDeck(1, [first, second, third]);
});

test("nearby cards and decks do not join another seat's returns", () => {
  dealTraitors();
  const foreign = t.g.getObjectFromGUID(dragTraitor('Red')) as FakeObject;
  t.s.flush();
  const stray = t.pile('dz:traitors', 1);
  const stock = t.pile('dz:traitors', 3);
  const skill = t.pile('dz:supply:leaderSkills', 1);
  const [x, z] = spot(1);
  const others = [foreign, stray, stock, skill];
  others.forEach((piece, i) => piece.setPosition([x + (i + 1) * 0.2, 1, z]));
  const positions = others.map((piece) => ({ ...piece.getPosition() }));
  const ids = [1, 2].map(() => dragTraitor('White'));
  t.s.flush();
  expectReturnDeck(1, ids);
  others.forEach((piece, i) => {
    expect(piece.isDestroyed()).toBe(false);
    expect({ ...piece.getPosition() }).toEqual(positions[i]);
  });
  expect(stock.getQuantity()).toBe(3);
  expect(t.play.opening.returned[foreign.getGUID()]).toBe(2);
});

test('hidden and central piles stay put and manual moves are respected', () => {
  const [a, b, c] = [t.pile('dz:traitors', 1), t.pile('dz:traitors', 1), t.pile('dz:traitors', 1)];
  for (const item of [a, b]) {
    take(item, white, 'White');
    release(item);
  }
  b.zones = [red];
  t.s.flush();
  returns().pick(t.play, tableObject(a), 'White');
  a.setPosition([0, 1, 4]);
  release(a);
  take(c, white, 'White');
  release(c);
  t.s.flush();
  expect(a.isDestroyed() || b.isDestroyed()).toBe(false);
  expect(a.getPosition().x).toBe(0);
  expect(b.getPosition().x).toBe(5);
  expectSlot(c, 1);
});

test('a pack checks the destination of a last drop', () => {
  const [a, b, c] = [t.pile('dz:traitors', 1), t.pile('dz:traitors', 1), t.pile('dz:traitors', 1)];
  for (const item of [a, b, c]) {
    take(item, white, 'White');
    release(item);
  }
  proceed();
  t.hands.White[0] = a;
  b.zones = [red];
  t.s.flush();
  expect(t.play.opening.index).toBe(2);
  expect(t.play.opening.returned).toBeFalsy();
  expect(t.hands.White[0]).toBe(a);
  expect(b.zones[0]).toBe(red);
  const contents = t.s.modules().SharedCase.find()!.getData().ContainedObjects as Data[];
  expect(contents).toHaveLength(1);
  expect(contents[0]!.GMNotes).toBe('dz:traitors');
  expect(contents[0]!.ContainedObjects).toHaveLength(2);
  expect(contents[0]!.ContainedObjects[1].GMNotes).toBe('dz:double-back');
  expect(a.isDestroyed()).toBe(false);
  expect(b.isDestroyed()).toBe(false);
  expect(c.isDestroyed()).toBe(true);
});

test('a native merge before the drop callbacks', () => {
  const [a, b] = [t.pile('dz:traitors', 1), t.pile('dz:traitors', 1)];
  for (const item of [a, b]) {
    item.data.GUID = item.getGUID();
    take(item, white, 'White');
    release(item);
  }
  const merged = t.g.group([a, b])[0] as FakeObject;
  t.s.flush();
  expectSlot(merged, 1);
  const ids = merged.getObjects() as Data[];
  expect(t.play.opening.returned[ids[0]!.guid]).toBe(1);
  expect(t.play.opening.returned[ids[1]!.guid]).toBe(1);
  proceed();
  t.s.flush();
  expect(t.play.opening.index).toBe(2);
  expect(t.play.opening.returned).toBeFalsy();
  expect(merged.isDestroyed()).toBe(true);
});

test('the hand owner wins when another shield overlaps', () => {
  const a = t.pile('dz:traitors', 1);
  t.hands.White[0] = a;
  a.zones = [red];
  a.held_by_color = 'Red';
  t.g.onObjectPickUp('Red', a);
  t.hands.White.length = 0;
  a.zones = [];
  t.g.onObjectLeaveZone(red, a);
  release(a);
  t.s.flush();
  expectSlot(a, 1);
});

test('an automatic draw from a private container preserves the card', () => {
  const a = t.pile('dz:traitors', 1);
  a.setRotation([0, 0, 0]);
  t.right.zones = [red];
  t.g.onObjectLeaveContainer(t.right, a);
  t.g.onObjectDrop('Red', a);
  t.s.flush();
  expect(a.is_face_down).toBeFalsy();
  expect(a.getPosition().x).toBe(5);
});

test('native hooks handle hand-only and deck extraction', () => {
  const [a, b] = [t.pile('dz:traitors', 1), t.pile('dz:traitors', 1)];
  a.setRotation([0, 0, 0]);
  b.setRotation([0, 0, 0]);
  t.hands.White[0] = a;
  t.g.onObjectPickUp('White', a);
  expect(a.is_face_down).toBe(true);
  a.zones = [];
  t.hands.White.length = 0;
  t.g.onObjectDrop('White', a);
  t.right.zones = [red];
  b.held_by_color = 'Red';
  t.g.onObjectLeaveContainer(t.right, b);
  expect(b.is_face_down).toBe(true);
  b.held_by_color = undefined;
  t.g.onObjectDrop('Red', b);
  t.s.flush();
  expectSlot(a, 1);
  expectSlot(b, 2);
});
