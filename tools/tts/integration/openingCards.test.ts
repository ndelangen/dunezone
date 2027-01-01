/*
 * Ported from test-opening-cards.py with its OpeningPacking and OpeningTreachery mixins: setup card
 * transfers, hidden zones, the shared case and reloads.
 */
import { afterEach, beforeEach, expect, test } from 'vitest';

import * as Motion from '../runtime/motion';
import type { Data, FakeObject } from './fakeTable';
import { createOpeningTable, FATE, SHARED_CASE } from './openingCards';
import type { OpeningTable } from './openingCards';

let t: OpeningTable;

beforeEach(() => {
  t = createOpeningTable();
});

afterEach(() => {
  t.s.uninstall();
});

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const guids = () => new Set(t.s.objects().map((p) => p.getGUID() as string));
const sorted = <T>(list: T[]) => [...list].sort((a, b) => String(a).localeCompare(String(b)));
/* A saved ledger with its empty tables as objects, as Python read them. */
const ledger = (value: unknown): unknown =>
  Array.isArray(value) && value.length === 0
    ? {}
    : value && typeof value === 'object'
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, ledger(v)]))
      : value;
const contents = (o: FakeObject) => o.data.ContainedObjects as Data[];
const sheet = (card: Data) => Object.values(card.CustomDeck)[0] as Data;

test('a loose battle card keeps its group during setup and spawn recovery', () => {
  const { s, g, modules } = { ...t, modules: t.s.modules };
  const Pieces = modules().Pieces;
  const card = g.spawnObjectData({ data: { Name: 'CardCustom', Transform: {} } }) as FakeObject;
  card.memo = 'dz:battle:1';
  card.spawning = true;
  Motion.stage(card as never, [3, 1, 7]);
  card.spawning = false;
  Motion.home(card as never, [3, 1, 7]);
  expect(Pieces.battlePriority(card)).toBe(1);
  s.flush();
  expect(card.memo).toBe('dz:battle:1');
  expect(card.getLock()).toBeFalsy();
  expect(card.interactable).toBeTruthy();

  Motion.stage(card as never, [5, 1, 8]);
  const saved = card.memo;
  Motion.cancel(card as never);
  card.memo = saved;
  Motion.resumeSpawn(card as never);
  expect(card.memo).toBe('dz:battle:1');
  expect(card.getLock()).toBeFalsy();
  expect(card.interactable).toBeTruthy();
  expect([card.getPosition().x, card.getPosition().z]).toEqual([5, 8]);
  Motion.stow(card as never);
  Motion.unstow(card as never, true);
  expect(Pieces.battlePriority(card)).toBe(1);

  card.memo = 'dz:landing:[2,1,6]';
  Motion.resumeSpawn(card as never);
  expect(card.memo).toBe('');
  expect(card.getPosition().z).toBe(6);

  /* Older saves can have a hole in a tuple. Lua's length operator can stop at that hole. */
  card.memo = 'dz:landing:[3,1,6,null,true]';
  Motion.resumeSpawn(card as never);
  expect(card.memo).toBe('');
  expect(card.getLock()).toBe(true);
  card.setScale([0.001, 0.001, 0.001]);
  card.memo = 'dz:stowed:[1,false,"dz:battle:1",null,9,[2,1,2]]';
  Motion.unstow(card as never, true);
  expect([card.getPosition().x, card.getPosition().z]).toEqual([3, 9]);
  expect(card.getScale().x).toBe(2);
  expect(card.getLock()).toBeFalsy();
  expect(Pieces.battlePriority(card)).toBe(1);
});

test('an individual then an all deal deals once, even after cards leave the hand', () => {
  t.begin(6);
  t.act('deal', 1);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([2, 0]);
  t.hands.White.pop()!.destruct();
  t.reload();
  t.act('deal');
  t.act('deal', 1);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([1, 2]);
  expect(t.calls).toHaveLength(2);
  expect(t.supply!.getQuantity()).toBe(3);
});

let draw: FakeObject;
let discard: FakeObject;

function dealWhite() {
  t.begin(6);
  t.stage();
  draw = t.s.find('dz:traitors');
  t.act('deal', 1);
  t.play.count = 2;
  t.play.ring = [3, 11];
}

function dragDiscard(x: number) {
  discard.held_by_color = 'White';
  t.g.onObjectPickUp('White', discard);
  if (t.hands.White[0] === discard) {
    t.hands.White.shift();
  }
  discard.setPosition([x, 1, 5]);
  discard.held_by_color = undefined;
  t.g.onObjectDrop('White', discard);
}

function dropWhiteTraitor() {
  dealWhite();
  discard = t.hands.White[0]!;
  discard.data.GUID = discard.getGUID();
  dragDiscard(3);
  t.s.flush(1);
}

function expectRedDrawsUnseenTraitors() {
  const seen = discard.data.CardID;
  t.act('deal');
  expect(t.calls).toEqual([
    [2, 'White'],
    [2, 'Red'],
  ]);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([1, 2]);
  expect(t.hands.Red.map((card) => card.data.CardID)).not.toContain(seen);
  expect(discard.isDestroyed()).toBe(false);
  expect(discard.is_face_down).toBe(true);
  expect(draw.getQuantity()).toBe(2);
}

test('a reload one frame after a manual drop keeps the return out of the deal', () => {
  dropWhiteTraitor();
  t.reload();
  expectRedDrawsUnseenTraitors();
});

test('moving a return again before it settles keeps it out of the deal', () => {
  dropWhiteTraitor();
  dragDiscard(6);
  t.s.flush();
  expectRedDrawsUnseenTraitors();
});

function flipWhite() {
  const card = t.hands.White[0]!;
  /* TTS keeps a card's GUID when it joins a deck and updates the hand on exit. */
  card.data.GUID = card.getGUID();
  expect(t.g.tryObjectRotate(card, 0, 180, 'White', 0, 0)).toBe(false);
  expect(card.is_face_down).toBe(true);
  t.hands.White.shift();
  t.s.flush();
  return card;
}

function partialDealWithReturn() {
  dealWhite();
  discard = flipWhite();
}

test('a flip then a reload keeps a seen traitor out of the next hand until packing', () => {
  partialDealWithReturn();
  t.reload();
  expectRedDrawsUnseenTraitors();
  expect(t.pack()).toBeUndefined();
  expect(discard.isDestroyed()).toBe(true);
  const deck = contents(t.s.find(SHARED_CASE))[0]!;
  /* Two undealt, one returned and the double back. */
  expect(deck.ContainedObjects).toHaveLength(4);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([1, 2]);
  expect(t.play.opening.returned).toBeUndefined();
});

test('the return stack stays out of the partial deal and a redo collects it', () => {
  partialDealWithReturn();
  flipWhite();
  let returns: FakeObject | undefined;
  for (const pile of t.s.objects()) {
    if (pile.type === 'Deck' && pile !== draw) {
      for (const card of pile.getObjects() as Data[]) {
        if (t.play.opening.returned?.[card.guid]) {
          returns = pile;
        }
      }
    }
  }
  expect(returns?.is_face_down).toBe(true);
  t.reload();
  t.act('deal', 2);
  expect(returns!.isDestroyed()).toBe(false);
  expect(returns!.getQuantity()).toBe(2);
  expect(t.hands.Red).toHaveLength(2);
  t.act('reset');
  expect(returns!.isDestroyed()).toBe(true);
  expect(t.traits()).toEqual([6, 1]);
  expect(t.play.opening.returned).toBeUndefined();
});

test('a mixed return and draw pile stops the deal before moving or shuffling', () => {
  partialDealWithReturn();
  const mixed = t.g.group([draw, discard])[0] as FakeObject;
  mixed.setPosition([8, 1, 1]);
  const before = JSON.stringify(mixed.getObjects());
  const shuffles = t.counts.shuffles;
  t.run('deal', 2);
  expect(t.result.completed).toBe(1);
  expect((t.result.problem ?? '').toLowerCase()).toContain('returned');
  expect(mixed.isDestroyed()).toBe(false);
  expect(JSON.stringify(mixed.getObjects())).toBe(before);
  expect(mixed.getPosition().x).toBe(8);
  expect(t.counts.shuffles).toBe(shuffles);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([1, 0]);
  expect(t.calls).toHaveLength(1);
});

test('private non-traitor cards do not block the first deal', () => {
  t.begin(6);
  t.hands.White.push(t.pile('dz:faction-extra', 1));
  t.act('deal');
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([3, 2]);
  expect(t.calls).toHaveLength(2);
});

test('reprinting a PNG card preserves its publication id and revisions', () => {
  t.begin(6);
  const card = contents(t.left)[0]!;
  const art = sheet(card);
  const root = 'https://dune.zone/api/tts/v1/images/cards/';
  art.FaceURL = root + 'old.png/face.png?v=revision.png';
  art.BackURL = root + 'a/back.jpg?v=revision.jpg';
  delete t.play.opening.traitorSource;
  t.reload();
  t.act('reset');
  const deck = t.s.find('dz:traitors');
  const prints = (Object.values(deck.data.CustomDeck) as Data[]).map((item) => [item.FaceURL, item.BackURL]);
  expect(prints).toContainEqual([root + 'old.png/face.jpg?v=revision.png', root + 'a/back.jpg?v=revision.jpg']);
});

test('a legacy recovery requires all original cards', () => {
  t.begin(6);
  delete t.play.opening.traitorSource;
  t.reload();
  t.act('reset');
  expect(t.traits()).toEqual([6, 1]);
  delete t.play.opening.traitorSource;
  contents(t.s.find('dz:traitors')).pop();
  t.reload();
  t.act('reset', undefined, 'original');
  expect(t.traits()).toEqual([5, 1]);
});

/* OpeningPacking: which setup cards return to the shared case and which stay private. */

test('packing preserves hands, hidden pieces and unrelated cards', () => {
  t.begin(6);
  t.act('deal');
  const hidden = t.hands.White.pop()!;
  t.shield(hidden);
  const extra = t.hands.Red.pop()!;
  extra.zones[0] = t.g.spawnObjectData({ data: { Name: 'Fog' } });
  const spare = t.pile('dz:traitors', 1);
  t.hands.Green.push(spare);
  const unrelated = t.pile('dz:traitors-other', 1);
  expect(t.pack()).toBeUndefined();
  const bag = t.s.find(SHARED_CASE);
  expect(bag.getQuantity()).toBe(1);
  const deck = contents(bag)[0]!;
  expect(deck.Nickname).toBe('Traitors');
  expect(deck.ContainedObjects).toHaveLength(3);
  expect(deck.ContainedObjects[2].GMNotes).toBe('dz:double-back');
  for (const piece of [hidden, extra, spare, unrelated, t.supply!, t.hands.White[0]!, t.hands.Red[0]!]) {
    expect(piece.isDestroyed()).toBe(false);
  }
  expect(t.traits()).toEqual([5, 5]);
});

test('a reset restores the original prints even after choices were destroyed and reloaded', () => {
  t.begin(6);
  t.act('deal');
  t.hands.White.pop()!.destruct();
  t.reload();
  t.act('reset');
  expect(t.traits()).toEqual([6, 1]);
  expect(t.supply!.getQuantity()).toBe(3);
  const deck = t.s.find('dz:traitors');
  expect(deck.is_face_down).toBe(true);
  expect([deck.getPosition().x, deck.getPosition().z]).toEqual([0, 4]);
  const cards = contents(deck);
  expect(sorted(cards.map((c) => sheet(c).FaceURL))).toEqual(
    sorted(range(1, 7).map((i) => `https://dune.zone/api/tts/v1/images/cards/${i}/face.jpg?v=two`))
  );
  for (const card of cards) {
    expect(card.Nickname).toBeUndefined();
    expect(card.GMNotes).toBe('dz:traitors');
  }
});

test('mixed piles stop destructive actions before anything is removed', () => {
  t.begin(6);
  t.left.zones = [];
  t.right.zones = [];
  contents(t.right)[0]!.GMNotes = 'unrelated';
  for (const action of ['reset', 'deal']) {
    t.act(action, undefined, 'mixed');
    expect(t.left.isDestroyed() || t.right.isDestroyed()).toBe(false);
    expect(t.traits()).toEqual([5, 2]);
  }
});

test('a pack refuses mixed piles, then stores only public cards on retry', () => {
  t.begin(6);
  t.act('deal');
  const covered = t.pile('dz:traitors', 2);
  t.shield(covered);
  const away = t.pile('dz:traitors', 2);
  away.setPosition([7, 1, 1]);
  const mixed = t.pile('dz:traitors', 2);
  contents(mixed)[0]!.GMNotes = 'unrelated';
  for (const item of [covered, mixed, t.supply!, t.hands.White[0]!]) {
    item.setPosition([0, 1.15, 4]);
  }
  expect(t.pack()).toContain('mixed');
  const bag = t.s.find(SHARED_CASE);
  expect(bag.getQuantity()).toBe(0);
  expect(away.isDestroyed()).toBe(false);
  t.shield(mixed);
  expect(t.pack()).toBeUndefined();
  expect(bag.getQuantity()).toBe(1);
  expect(contents(bag)[0]!.ContainedObjects).toHaveLength(5);
  for (const item of [covered, t.supply!, mixed, t.hands.White[0]!]) {
    expect([item.getPosition().x, item.getPosition().z]).toEqual([0, 4]);
  }
  expect(away.isDestroyed()).toBe(true);
});

test('skills have their own budget and survive a reload between deals', () => {
  t.begin(6);
  t.pile('dz:supply:leaderSkills', 5, 15);
  t.act('skills');
  t.reload();
  t.act('skills');
  t.act('deal');
  expect(t.calls).toHaveLength(4);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([4, 4]);
  expect(t.pack()).toBeUndefined();
  const bag = t.s.find(SHARED_CASE);
  expect(bag.getQuantity()).toBe(2);
  const names = Object.fromEntries(contents(bag).map((deck) => [deck.Nickname, deck.ContainedObjects.length]));
  expect(names).toEqual({ Traitors: 3, 'Leader Skills': 2 });
});

test('short skills and mixed decks never partially deal or pack', () => {
  t.begin(6);
  const skills = t.pile('dz:supply:leaderSkills', 3, 15);
  t.act('skills', undefined, 'The Leader Skill deck has 3 cards.');
  expect(t.result.problem).toContain('Deal by hand');
  expect(t.calls).toHaveLength(0);
  t.act('deal');
  contents(skills)[0]!.GMNotes = 'dz:unrelated';
  expect(t.pack()).toContain('mixed');
  expect(t.s.find(SHARED_CASE).getQuantity()).toBe(0);
});

test('a retry combines a late return with the previously stored deck', () => {
  t.begin(6);
  t.act('deal');
  expect(t.pack()).toBeUndefined();
  t.reload();
  t.hands.White.pop();
  expect(t.pack()).toBeUndefined();
  const bag = t.s.find(SHARED_CASE);
  expect(bag.getQuantity()).toBe(1);
  expect(contents(bag)[0]!.ContainedObjects).toHaveLength(4);
  expect([t.hands.White.length, t.hands.Red.length]).toEqual([1, 2]);
});

test('TTS still lists the destroyed deck after a deposit', () => {
  t.begin(6);
  t.stage();
  const bag = t.s.modules().SharedCase.ensure() as FakeObject;
  const put = bag.putObject;
  const objects = t.g.getObjects;
  let last: FakeObject | undefined;
  bag.putObject = (piece: FakeObject) => {
    last = piece;
    return put(piece);
  };
  t.g.getObjects = () => {
    const list = objects() as FakeObject[];
    if (last?.isDestroyed()) {
      list.push(last);
    }
    return list;
  };
  expect(t.pack()).toBeUndefined();
  expect(t.s.find(SHARED_CASE).getQuantity()).toBe(1);
});

test('a return during skill packing blocks the advance until a retry', () => {
  t.begin(6);
  t.act('deal');
  t.pile('dz:supply:leaderSkills', 3, 15);
  t.g.Wait.frames(() => t.hands.Red.pop(), 10);
  expect(t.pack()).toContain('More cards');
  expect(t.pack()).toBeUndefined();
  const stored = contents(t.s.find(SHARED_CASE));
  expect(stored).toHaveLength(2);
  expect(Object.fromEntries(stored.map((d) => [d.Nickname, d.ContainedObjects.length]))).toEqual({
    Traitors: 4,
    'Leader Skills': 4,
  });
});

test('simultaneous manual returns combine once on advance', () => {
  t.begin(0);
  const bag = t.s.modules().SharedCase.ensure() as FakeObject;
  const printer = t.g.printToAll;
  t.g.printToAll = (problem: string) => {
    throw new Error(problem);
  };
  for (let i = 1; i <= 2; i += 1) {
    expect(t.g.tryObjectEnterContainer(bag, t.pile('dz:traitors', 2, 2 * i))).toBeFalsy();
  }
  t.s.flush();
  t.g.printToAll = printer;
  expect(bag.getQuantity()).toBe(2);
  expect(t.pack()).toBeUndefined();
  expect(bag.getQuantity()).toBe(1);
  expect(contents(bag)[0]!.ContainedObjects).toHaveLength(5);
});

test('an interrupted cover restores only the temporary lock', () => {
  t.begin(6);
  t.act('deal');
  t.supply!.setLock(true);
  let target = t.s.find('dz:traitors');
  for (const p of t.s.objects()) {
    if (p.type === 'Deck' && p.getGMNotes() === 'dz:traitors') {
      target = p;
    }
  }
  target.memo = 'original';
  const wait = t.g.Wait.condition;
  t.g.Wait.condition = () => undefined;
  t.s.modules().OpeningCards.pack(t.play, () => {
    throw new Error('Unexpected callback');
  });
  t.s.flush();
  t.g.Wait.condition = wait;
  expect(target.getLock()).toBe(true);
  t.reload();
  expect(target.getLock()).toBeFalsy();
  expect(t.supply!.getLock()).toBe(true);
  expect(target.memo).toBe('original');
  expect(t.pack()).toBeUndefined();
});

test('a queue migration and later imports cannot reuse sheet ids', () => {
  t.begin(6);
  const SharedCase = t.s.modules().SharedCase;
  const legacy = t.packet('dz:supply:custom', 2);
  t.play.queue = [SharedCase.case([])];
  t.play.queue[0].ContainedObjects = [legacy];
  t.reload();
  const deck = t.play.queue[0].ContainedObjects[0];
  expect(deck.ContainedObjects[2].GMNotes).toBe('dz:double-back');
  const fresh = t.packet('dz:supply:custom', 1);
  const art = Object.values(fresh.CustomDeck)[0];
  fresh.CustomDeck = { [String(t.nextSheet())]: art };
  fresh.CardID = t.nextSheet() * 100;
  const external = t.g.spawnObjectData({ data: fresh });
  const bag = t.s.modules().SharedCase.ensure() as FakeObject;
  expect(t.g.tryObjectEnterContainer(bag, external)).toBeFalsy();
  t.s.flush();
  const stored = contents(bag)[0]!;
  expect(stored.DeckIDs[0]).not.toBe(stored.DeckIDs[1]);
});

test('a reload reserves the original sheets before covering a deck', () => {
  t.begin(6);
  t.reload();
  t.stage();
  expect(t.pack()).toBeUndefined();
  const deck = contents(t.s.find(SHARED_CASE))[0]!;
  const ids = Object.values(deck.DeckIDs) as number[];
  expect(new Set(ids).size).toBe(7);
  for (const i of ids.slice(0, -1)) {
    const art = deck.CustomDeck[String(Math.floor(i / 100))];
    expect(art.FaceURL).not.toBe(art.BackURL);
  }
});

test('a reload during setup reserves sheets in the unspawned queue', () => {
  t.begin(6);
  t.play.queue = [{ Name: 'Bag', ContainedObjects: [{ CustomDeck: { '478': {} } }] }];
  t.reload();
  delete t.play.queue;
  t.stage();
  expect(t.pack()).toBeUndefined();
  const deck = contents(t.s.find(SHARED_CASE))[0]!;
  expect(deck.DeckIDs.at(-1)).toBeGreaterThan(47_800);
});

test('an old save with an unmarked private choice keeps it private', () => {
  t.begin(3);
  delete t.play.opening.dealt;
  t.left.setPosition([0, 1, -24]);
  t.right.zones = [];
  t.reload();
  t.stage();
  expect(t.left.isDestroyed()).toBe(false);
  expect(t.pack()).toBeUndefined();
  expect(t.left.isDestroyed()).toBe(false);
  expect(contents(t.s.find(SHARED_CASE))[0]!.ContainedObjects).toHaveLength(3);
});

test('a skill mixed into an unrelated stack cannot enter the case', () => {
  t.begin(6);
  t.stage();
  t.play.opening.index = 2;
  const mixed = t.g.group([t.pile('dz:supply:leaderSkills', 1), t.supply])[0] as FakeObject;
  const bag = t.s.find(SHARED_CASE);
  expect(t.g.tryObjectEnterContainer(bag, mixed)).toBeFalsy();
  t.s.flush();
  expect(bag.getQuantity()).toBe(0);
  expect(mixed.getQuantity()).toBe(4);
});

test('a reset refuses a mixed hidden stack or a bag without destroying other pieces', () => {
  t.begin(6);
  contents(t.left)[0]!.GMNotes = 'faction note';
  t.right.zones = [];
  t.act('reset', undefined, 'mixed');
  expect(t.left.isDestroyed() || t.right.isDestroyed()).toBe(false);
  contents(t.left)[0]!.GMNotes = 'dz:traitors';
  const bag = t.g.spawnObjectData({
    data: {
      Name: 'Bag',
      ContainedObjects: [{ Name: 'Deck', ContainedObjects: [{ Name: 'CardCustom', GMNotes: 'dz:traitors' }] }],
    },
  }) as FakeObject;
  t.act('reset', undefined, 'bag');
  expect(t.left.isDestroyed() || bag.isDestroyed()).toBe(false);
});

/* OpeningTreachery: deal and recover the Treachery and Fate decks during setup. */

function destroyRedCard() {
  t.hands.Red.pop()!.destruct();
}

test("the starting treachery uses each seat's count, including the last single", () => {
  t.begin(6);
  t.act('treachery', 1);
  t.reload();
  t.act('treachery');
  t.act('treachery', 2);
  expect(t.calls).toEqual([
    [2, 'White'],
    [1, 'Red'],
  ]);
  expect(t.traits()).toEqual([6, 2]);
  expect(t.counts.shuffles).toBeUndefined();
});

function expectRestoredDeck(role: string, faces: number[], x: number) {
  const tag = 'dz:supply:' + role;
  const piles = t.s.objects().filter((p) => p.getGMNotes() === tag);
  expect(piles).toHaveLength(1);
  const deck = piles[0]!;
  expect(deck.is_face_down).toBe(true);
  expect(deck.shuffles).toBe(1);
  expect([deck.getPosition().x, deck.getPosition().z]).toEqual([x, 4]);
  const prints = contents(deck).map((card) => {
    expect(card.GMNotes).toBe(tag);
    expect(card.Nickname).toBeUndefined();
    const art = sheet(card);
    expect(art.BackURL).toBe('https://dune.zone/api/tts/v1/images/cards/a/back.jpg?v=one');
    const face = Number((art.FaceURL as string).split('/').at(-2));
    expect(card.Memo).toBe(({ 201: 'dz:battle:1', 202: 'dz:battle:2' } as Record<number, string>)[face]);
    return face;
  });
  expect(prints.sort((a, b) => a - b)).toEqual(faces);
}

test('a treachery redo restores both decks without redealing or changing traitors', () => {
  t.begin(6, 5, 4);
  t.act('deal');
  expect(t.pack()).toBeUndefined();
  t.showTreachery();
  t.act('treachery');
  t.act('fate');
  const calls = structuredClone(t.calls);
  t.hands.White.pop()!.destruct();
  t.hands.White.pop()!.destruct();
  t.shield(t.hands.Red.pop()!);
  const factionCard = t.pile('dz:treachery', 1);
  t.hands.Red.push(factionCard);
  const kept = t.hands.White[0]!;
  const stored = JSON.stringify(contents(t.s.find(SHARED_CASE)));
  t.reload();
  t.act('reset');
  expectRestoredDeck('treachery', range(201, 206), -1.38);
  expectRestoredDeck('fate', range(301, 305), 1.38);
  expect(kept.isDestroyed()).toBe(false);
  expect(factionCard.isDestroyed()).toBe(false);
  expect(t.traits()).toEqual([4, 4]);
  expect(JSON.stringify(contents(t.s.find(SHARED_CASE)))).toBe(stored);
  t.reload();
  expect(t.play.opening.index).toBe(2);
  expect(ledger(t.play.opening.dealt)).toEqual({
    traitors: { '1': 2, '2': 2 },
    skills: {},
    treachery: {},
    fate: {},
  });
  expect(t.calls).toEqual(calls);
  for (let i = 0; i < 2; i += 1) {
    t.act('treachery');
    t.act('fate');
  }
  expect(t.calls).toEqual([...calls, [2, 'White'], [1, 'Red'], [1, 'White'], [1, 'Red']]);
});

test('a treachery redo with only the treachery deck', () => {
  t.begin(0);
  t.showTreachery();
  t.act('treachery', 1);
  t.act('reset');
  expectRestoredDeck('treachery', range(201, 204), 0);
  expect(t.calls).toEqual([[2, 'White']]);
  expect(ledger(t.play.opening.dealt.treachery)).toEqual({});
});

test('a treachery redo with only the fate deck', () => {
  t.begin(0, 0, 2);
  t.showTreachery();
  t.act('fate');
  t.act('reset');
  expectRestoredDeck('fate', [301, 302], 0);
  expect(t.calls).toEqual([
    [1, 'White'],
    [1, 'Red'],
  ]);
  expect(ledger(t.play.opening.dealt.fate)).toEqual({});
});

test('a reload recovers both decks across hands and piles when the counts match', () => {
  t.begin(0, 5, 4);
  t.showTreachery();
  t.act('treachery', 1);
  t.act('fate');
  delete t.play.opening.treacherySource;
  delete t.play.opening.fateSource;
  t.reload();
  t.act('reset');
  expectRestoredDeck('treachery', range(201, 206), -1.38);
  expectRestoredDeck('fate', range(301, 305), 1.38);
  const deck = t.s.find('dz:supply:treachery');
  const fate = t.s.find(FATE);
  delete t.play.opening.treacherySource;
  contents(t.s.find('dz:supply:treachery')).pop();
  t.reload();
  t.act('reset', undefined, 'original');
  expect(deck.isDestroyed() || fate.isDestroyed()).toBe(false);
  expect(deck.getQuantity()).toBe(4);
});

test('a legacy save recovers the unopened fate deck without its case cover', () => {
  t.begin(0, 5, 4);
  delete t.play.opening.fateSource;
  delete t.play.opening.fateCount;
  t.reload();
  t.showTreachery();
  t.act('fate');
  destroyRedCard();
  t.act('reset');
  expectRestoredDeck('fate', range(301, 305), 1.38);
});

test('a legacy save with an unknown dealt fate count leaves both decks alone', () => {
  t.begin(0, 5, 4);
  t.showTreachery();
  t.act('fate');
  destroyRedCard();
  delete t.play.opening.fateSource;
  delete t.play.opening.fateCount;
  t.reload();
  const before = guids();
  t.act('reset', undefined, 'original');
  expect(guids()).toEqual(before);
  expect(ledger(t.play.opening.dealt.fate)).toEqual({ '1': 1, '2': 1 });
});

test('a manual fate draw without a ledger cannot redefine the original count', () => {
  t.begin(0, 5, 4);
  t.showTreachery();
  t.s.find(FATE).deal(1, 'Red');
  destroyRedCard();
  delete t.play.opening.fateSource;
  delete t.play.opening.fateCount;
  t.reload();
  t.act('reset', undefined, 'original');
  expect(t.play.opening.fateSource).toBeUndefined();
  expect(t.s.find(FATE).getQuantity()).toBe(3);
});

test('an unsafe fate pile prevents a redo before either deck changes', () => {
  t.begin(0, 5, 4);
  t.showTreachery();
  t.act('treachery', 1);
  const remaining = t.s.find(FATE);
  t.act('fate');
  t.shield(remaining);
  const dealt = JSON.stringify(t.play.opening.dealt);
  const shuffles = t.counts.shuffles;
  const setups: [string, () => void][] = [
    [
      'mixed',
      () => {
        contents(remaining)[0]!.GMNotes = 'unrelated';
      },
    ],
    [
      'down',
      () => {
        contents(remaining)[0]!.GMNotes = FATE;
        remaining.held_by_color = 'White';
      },
    ],
    [
      'bag',
      () => {
        remaining.held_by_color = undefined;
        (t.s.modules().SharedCase.ensure() as FakeObject).putObject(remaining);
      },
    ],
  ];
  for (const [problem, setup] of setups) {
    setup();
    const before = guids();
    t.act('reset', undefined, problem);
    expect(guids(), problem).toEqual(before);
    expect(JSON.stringify(t.play.opening.dealt)).toBe(dealt);
    expect(t.counts.shuffles).toBe(shuffles);
  }
});

test('a second deck spawn failure leaves the original deal intact', () => {
  t.begin(0, 5, 4);
  t.showTreachery();
  t.act('treachery', 1);
  t.act('fate');
  const before = guids();
  const dealt = JSON.stringify(t.play.opening.dealt);
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: Data) => {
    if (params.data.GMNotes === FATE) {
      throw new Error('Failed to spawn Fate');
    }
    return spawn(params);
  };
  t.act('reset', undefined, 'original');
  expect(guids()).toEqual(before);
  expect(JSON.stringify(t.play.opening.dealt)).toBe(dealt);
});

test('a native fate deal waits for the last card to spawn', () => {
  t.begin(0);
  t.play.opening.fate = true;
  const deck = t.pile(FATE, 2);
  const deal = deck.deal;
  deck.deal = (n: number, color: string) => {
    deal(n, color);
    const last = deck.remainder as FakeObject;
    deck.remainder = undefined;
    last.setLock(true);
    t.g.Wait.frames(() => last.setLock(false), 6);
  };
  t.act('fate');
  expect(t.calls).toEqual([
    [1, 'White'],
    [1, 'Red'],
  ]);
  t.act('fate');
  expect(t.calls).toHaveLength(2);
});
