/* Ported from test-leader-skills.py: published deck member types place leader skills during Traitors. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Opening } from '../runtime/openingState';
import type { Data, FakeObject } from './fakeTable';
import { tableObject } from './fixtures';
import { setupData } from './setupFixtures';
import { createSuppliesTable } from './supplies';
import type { SuppliesTable } from './supplies';

let t: SuppliesTable;
let bag: FakeObject;

beforeEach(() => {
  t = createSuppliesTable();
  for (const [path, item] of Object.entries(setupData())) {
    if (path.startsWith('factions/')) {
      t.data[path] = item;
    }
  }
});

afterEach(() => {
  t.uninstall();
});

const m = () => t.s.modules();
const isSkill = (data: Data) => m().Extras.isSkill(data as GObjectData);
const findCase = () => m().SharedCase.find() as FakeObject;
const find = (tag: string) => t.s.find(tag);
const turnCoin = () => t.s.turn(find('dz:setup:coin'), 15);
const contents = (o: Data) => Object.values((o.data ?? o).ContainedObjects) as Data[];

function deck(slug = 'mentats', count = 3, { mixed = false, identity }: { mixed?: boolean; identity?: string } = {}) {
  const asset = { type: 'deck', id: identity ?? slug, name: slug[0]!.toUpperCase() + slug.slice(1), slug };
  const members = Array.from({ length: count }, (_, i) => ({
    asset: { type: 'card-leaderability', id: slug + String(i), name: 'A private skill' },
    front: `/published/leader-skill-cards/${slug}${i}/card.jpg?v=two`,
    count: 1,
  }));
  if (mixed) {
    members.at(-1)!.asset.type = 'card-treachery';
    members.at(-1)!.front = '/published/custom-cards/special/card.jpg';
  }
  t.slots.push({ slot: 'custom', asset });
  t.data['assets/deck/' + slug] = {
    asset,
    members,
    membersTruncated: false,
    backMode: 'authored-cardback',
    back: `/published/decks/${slug}/cardback.jpg?v=first`,
  };
}

function begin(before = false) {
  if (before) {
    t.data['factions/' + 'a'.repeat(32)].data.extraPhases = [
      {
        id: 'read',
        before: 'traitors',
        label: 'Briefing',
        symbol: '/vector/icon/traitor.svg',
        instructions: 'Read your briefing.',
      },
    ];
  }
  t.begin();
  bag = find('More decks and tokens');
}

const skills = () => t.s.objects().filter((o) => o.getGMNotes() === 'dz:supply:leaderSkills');

function take(index = 0) {
  const stored = bag.takeObject({ index });
  t.g.onObjectLeaveContainer(bag, stored);
  t.s.flush();
  return (stored.remainder ?? stored) as FakeObject;
}

function legacyCase(o: FakeObject) {
  o.setPosition([0, 0.516, 9]);
  o.setScale([1, 1, 1]);
}

function hideIn(piece: FakeObject, zone: string) {
  piece.zones[0] = t.g.spawnObjectData({ data: { Name: zone, FogColor: 'White' } });
}

const place = (o: FakeObject) => [o.getPosition().x, o.getPosition().z, o.getRotation().y];

test('the shared case follows the map and keeps its contents', () => {
  deck('first');
  deck('mixed', 3, { mixed: true });
  begin();
  const g = t.g;
  expect(bag.getPosition().x).toBe(0);
  expect(bag.getPosition().z).toBeCloseTo(-18.795 * (14.58 / 19.59), 7);
  expect(bag.getScale().x * 19.59).toBeCloseTo(14.58, 7);
  expect(bag.getScale().z).toBe(bag.getScale().x);
  expect(bag.getScale().y).toBe(1);
  legacyCase(bag);
  g.onLoad(g.onSave());
  t.s.flush();
  expect(bag.getPosition().z).toBeCloseTo(-18.795 * (14.58 / 19.59), 7);
  expect(bag.getScale().x * 19.59).toBeCloseTo(14.58, 7);
  expect(bag.getQuantity()).toBe(1);
  turnCoin();
  expect(bag.getPosition().x).toBe(0);
  turnCoin();
  /* Forecast precedes placement in this ruleset. */
  turnCoin();
  const medal = find('dz:revival:coin');
  expect(bag.getGUID()).toBe(find('More decks and tokens').getGUID());
  const [p, q] = [bag.getPosition(), medal.getPosition()];
  expect(p.x).toBeGreaterThan(-q.x);
  expect(Math.hypot(p.x, p.z) - 0.795).toBeCloseTo(Math.hypot(q.x, q.z) - 1.65, 7);
  expect(bag.getPosition().y).toBeCloseTo(medal.getPosition().y, 7);
  expect(bag.getRotation().y).toBeCloseTo((-Math.atan2(p.x, -p.z) * 180) / Math.PI, 7);
  expect(bag.getLock() && medal.getLock()).toBe(true);
  expect(bag.interactable).toBeTruthy();
  expect(medal.interactable).toBeFalsy();
  expect(take().data.Nickname).toBe('Mixed');
});

test('a reload before the old deck case has spawned', () => {
  deck('mixed', 3, { mixed: true });
  begin(true);
  legacyCase(bag);
  const saved = t.s.state();
  saved.queue = [structuredClone(bag.getData())];
  bag.destruct();
  t.g.onLoad(JSON.stringify(saved));
  t.s.flush();
  const restored = findCase();
  expect(restored.getPosition().z).toBeCloseTo(-18.795 * (14.58 / 19.59), 7);
  expect(restored.getScale().x * 19.59).toBeCloseTo(14.58, 7);
  expect(restored.getQuantity()).toBe(1);
});

test('only the complete skill deck leaves the case on entering Traitors', () => {
  deck('first', 3, { identity: 'one' });
  deck('mixed', 3, { mixed: true });
  deck('alias', 3, { identity: 'one' });
  begin(true);
  expect(bag.getQuantity()).toBe(2);
  expect(skills()).toHaveLength(0);
  turnCoin();
  const packs = skills();
  expect(packs).toHaveLength(1);
  const pack = packs[0]!;
  expect(pack.data.Nickname).toBe('First');
  expect(pack.is_face_down).toBe(true);
  expect(pack.getLock()).toBeFalsy();
  expect(pack.getQuantity()).toBe(3);
  expect(place(pack)).toEqual([1.38, 4, 180]);
  const traitors = find('dz:traitors');
  expect([traitors.getPosition().x, traitors.getPosition().z]).toEqual([-1.38, 4]);
  expect(t.s.state().opening.skillBeside).toBe(true);
  expect(contents(pack).every((card) => card.Nickname === undefined)).toBe(true);
  expect(contents(pack).every((card) => card.GMNotes === 'dz:supply:leaderSkills')).toBe(true);
  expect(contents(bag).map((o) => o.Nickname)).toEqual(['Mixed']);
  expect(t.requests.filter((key) => key === 'assets/deck/first')).toHaveLength(1);
});

test('without a traitor step the deck stays available in search', () => {
  for (const prefix of ['a', 'b']) {
    const faction = t.data['factions/' + prefix.repeat(32)];
    faction.data.leaders = [];
    faction.leaders = [];
    faction.traitors = [];
  }
  deck();
  begin();
  expect(skills()).toHaveLength(0);
  expect(t.s.state().opening.skillBeside).toBeFalsy();
  expect(take().data.Nickname).toBe('Mentats');
});

test('re-entering setup never redeals a returned card from an old save', () => {
  deck('mentats', 1);
  begin();
  const [card] = skills() as [FakeObject];
  expect(card.type).toBe('Card');
  expect(card.is_face_down).toBe(true);
  bag.putObject(card);
  t.g.onObjectNumberTyped(find('dz:setup:coin'), 'White', 2);
  t.g.onLoad(t.g.onSave());
  t.s.flush();
  expect(skills()).toHaveLength(0);
  const restored = findCase();
  expect(restored.getQuantity()).toBe(1);
  expect(contents(restored)[0]!.ContainedObjects[1].GMNotes).toBe('dz:double-back');
});

test('an early manual draw stays where the player put it', () => {
  deck();
  begin(true);
  const early = take();
  early.setPosition([-13.1, 0.6, -15.1]);
  turnCoin();
  const [pack] = skills() as [FakeObject];
  expect(pack.getGUID()).toBe(early.getGUID());
  expect([pack.getPosition().x, pack.getPosition().z]).toEqual([-13.1, -15.1]);
  expect(bag.getQuantity()).toBe(0);
});

test('setup leaves skill cards in hands and decks in hidden zones', () => {
  deck('single', 1);
  deck('private');
  deck('shared');
  deck('extra', 2);
  begin(true);
  const single = take();
  const pile = take();
  expect([single.type, pile.type]).toEqual(['Card', 'Deck']);
  for (const [piece, kind] of [
    [single, 'HandTrigger'],
    [pile, 'FogOfWarTrigger'],
  ] as const) {
    hideIn(piece, kind);
    expect(t.g.tryObjectEnterContainer(bag, piece)).toBeFalsy();
    t.s.flush();
    expect(piece.isDestroyed()).toBe(false);
  }
  turnCoin();
  expect(
    skills()
      .map((o) => o.getQuantity() as number)
      .sort((a, b) => a - b)
  ).toEqual([-1, 3, 5]);
  turnCoin();
  expect(single.isDestroyed() || pile.isDestroyed()).toBe(false);
  expect(pile.getQuantity()).toBe(3);
  expect(skills()).toHaveLength(2);
});

test('an untagged skill can use either print format', () => {
  deck('mentats', 1);
  begin();
  const [card] = skills() as [FakeObject];
  delete card.data.GMNotes;
  const sheets = Object.values(card.data.CustomDeck) as Data[];
  expect(sheets).toHaveLength(1);
  const sheet = sheets[0]!;
  expect(sheet.FaceURL).toMatch(/\/mentats0\/card\.jpg\?v=two$/);
  expect(isSkill(card.data)).toBe(true);
  sheet.FaceURL = sheet.FaceURL.replace('card.jpg', 'card.png');
  expect(isSkill(card.data)).toBe(true);
  sheet.FaceURL = sheet.FaceURL.replace('card.png', 'card.png.old');
  expect(isSkill(card.data)).toBe(false);
});

test('a legacy save recognises split cards and refuses mixed stacks', () => {
  deck();
  deck('mixed', 3, { mixed: true });
  begin(true);
  for (const pack of contents(bag)) {
    pack.GMNotes = 'dz:supply:custom';
    if (pack.ContainedObjects.at(-1).GMNotes === 'dz:double-back') {
      pack.ContainedObjects.pop();
      pack.DeckIDs.pop();
    }
    for (const card of pack.ContainedObjects as Data[]) {
      delete card.GMNotes;
    }
  }
  turnCoin();
  const pack = find('Mentats');
  expect(isSkill(pack.data)).toBe(true);
  expect(isSkill(pack.takeObject().data)).toBe(true);
  expect(bag.getQuantity()).toBe(1);
  const mixed = take().data;
  expect(mixed.Nickname).toBe('Mixed');
  mixed.GMNotes = 'dz:supply:leaderSkills';
  for (const card of mixed.ContainedObjects as Data[]) {
    delete card.CustomDeck;
  }
  expect(isSkill(mixed)).toBe(false);
});

test('homebrew packs and singletons form one shuffled deck', () => {
  deck('one', 1);
  deck('mixed', 3, { mixed: true });
  deck('two', 2);
  deck('three', 3);
  begin(true);
  const stored = contents(bag);
  expect(stored.map((o) => o.ContainedObjects.length as number).sort((a, b) => a - b)).toEqual([2, 3, 4, 4]);
  for (const data of stored) {
    const guard = data.ContainedObjects.at(-1);
    expect(guard.GMNotes).toBe('dz:double-back');
    const sheets = Object.values(guard.CustomDeck) as Data[];
    expect(sheets).toHaveLength(1);
    expect(sheets[0]!.FaceURL).toBe(sheets[0]!.BackURL);
    expect(isSkill(data)).toBe(false);
  }
  turnCoin();
  const [pack] = skills() as [FakeObject];
  expect(pack.getQuantity()).toBe(6);
  expect(pack.shuffles).toBe(1);
  expect(isSkill(pack.data)).toBe(true);
  expect(pack.is_face_down).toBe(true);
  expect(place(pack)).toEqual([1.38, 4, 180]);
  expect(bag.getQuantity()).toBe(1);
  const byId = (list: Data[]) => list.map((member) => member.CardID as number).sort((a, b) => a - b);
  const cards = byId(contents(pack));
  turnCoin();
  expect(
    contents(bag)
      .map((o) => o.Nickname as string)
      .sort()
  ).toEqual(['Leader Skills', 'Mixed', 'Traitors']);
  const index = (bag.getObjects() as Data[]).find((o) => o.gm_notes === 'dz:supply:leaderSkills')!.index as number;
  const drawn = take(index);
  expect(isSkill(drawn.data)).toBe(true);
  expect(byId(contents(drawn))).toEqual(cards);
});

test('a reload during grouping releases only the pending packs', () => {
  deck('first', 1);
  deck('second');
  begin(true);
  const g = t.g;
  const takeObject = bag.takeObject;
  bag.takeObject = (params: Data) => {
    const piece = takeObject(params);
    g.onObjectLeaveContainer(bag, piece);
    return piece;
  };
  const condition = g.Wait.condition;
  g.Wait.condition = (...args: unknown[]) => {
    if (!skills().some((o) => o.memo === 'dz:joining-skills')) {
      return condition(...args);
    }
    return undefined;
  };
  turnCoin();
  expect(skills()).toHaveLength(2);
  expect(skills().every((o) => o.getLock() && !o.interactable)).toBe(true);
  expect(
    skills()
      .map((o) => o.getQuantity() as number)
      .sort((a, b) => a - b)
  ).toEqual([2, 4]);
  const snapshot = g.onSave() as string;
  expect(JSON.parse(snapshot).opening.skillsJoining).toBeTruthy();
  g.Wait.condition = condition;
  g.onLoad(snapshot);
  t.s.flush();
  const decks = skills();
  expect(decks).toHaveLength(1);
  expect(decks[0]!.getQuantity()).toBe(4);
  expect(decks[0]!.getLock()).toBeFalsy();
  expect(t.s.state().opening.skillsJoining).toBeFalsy();
});

test('the shared case excludes faction extras and a tall layout clears two rows', () => {
  deck();
  begin(true);
  const personal = find('dz:items:1');
  expect(personal).toBeDefined();
  expect(m().SharedCase.shared(tableObject(personal))).toBeFalsy();
  expect(m().SharedCase.shared(tableObject(bag))).toBeTruthy();
  expect(findCase().getGUID()).toBe(bag.getGUID());
  const opening: Data = { players: [], steps: [{ kind: 'traitors' }], index: 1 };
  for (let seat = 1; seat <= 9; seat += 1) {
    opening.players[seat - 1] = { seat };
  }
  m().Extras.reveal({ opening: opening as Opening });
  expect(opening.skillBeside).toBe(true);
  t.s.flush();
  const [pack] = skills() as [FakeObject];
  expect(place(pack)).toEqual([1.38, 5.25, 180]);
});
