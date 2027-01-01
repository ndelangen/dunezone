/* Ported from setup_decks.py: the visibility and arrival order of the supply decks and their trays. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { LEADERS, positionXz, SEATS, setupData, SETUP_COIN } from './setupFixtures';
import { createSetupTable } from './setupTable';
import type { SetupTable } from './setupTable';

const FIRST_HILL = 'dz:terrain:1';
const SECOND_HILL = 'dz:terrain:2';
const MAP = 'dz:map';
const TREACHERY_DECK = 'dz:supply:treachery';
const SUPPLY = ['spice', 'storm', 'treachery'];

let t: SetupTable;

beforeEach(() => {
  t = createSetupTable();
});

afterEach(() => {
  t.s.uninstall();
});

function newTable(fixtures: Data) {
  t.s.uninstall();
  t = createSetupTable(fixtures);
}

const find = (tag: string) => t.s.find(tag);
const tags = () => t.s.objects().map((o) => o.getGMNotes() as string);
const supplyRole = (deck: FakeObject) => (deck.getGMNotes() as string).split('|')[0]!.split(':').at(-1)!;
const supplyDecks = () => t.s.objects().filter((o) => (o.getGMNotes() as string).startsWith('dz:supply:'));
const byText = (a: string, b: string) => a.localeCompare(b);
const turnCoin = () => t.s.turn(find(SETUP_COIN), 15);
const reload = () => {
  const saved = t.s.save();
  t.interrupt();
  t.load(saved);
  t.s.flush();
};

function addDraws(fixtures: Data) {
  for (const [name, kind, slot, family] of [
    ['customs', 'token-tech', 'techToken', 'gear-tokens'],
    ['hiereg', 'token-disc', 'discovery', 'round-tokens'],
    ['smuggler', 'token-disc', 'discovery', 'round-tokens'],
  ] as const) {
    const asset = { type: kind, slug: name, name, id: name };
    fixtures['rulesets/r'].slots.push({ slot, asset });
    const art = `/published/${family}/${name}/token.jpg`;
    fixtures[`assets/${kind}/${name}`] = { asset, front: art, back: art, backMode: 'same' };
  }
}

function expectTrayTags(all: string[], trays: number) {
  expect(all.filter((tag) => tag.startsWith('dz:bay:tray:'))).toHaveLength(trays);
  expect(all.filter((tag) => tag.startsWith('dz:preload:bay:tray:'))).toHaveLength(12 - trays);
  for (const prefix of ['dz:bay:', 'dz:preload:bay:']) {
    expect(all).not.toContain(prefix + 'count');
    expect(all).not.toContain(prefix + 'auction');
  }
  expect(all.some((tag) => tag.startsWith('dz:bidder:') || tag.startsWith('dz:auction:'))).toBe(false);
}

function expectSlots(slots: Map<string, string>, trays: number) {
  for (const piece of t.s.objects()) {
    const tag = piece.getGMNotes() as string;
    if (!tag.startsWith('dz:bay:') && !tag.startsWith('dz:preload:bay:')) {
      continue;
    }
    const slot = tag.split('bay:')[1]!;
    if (!slots.has(slot)) {
      slots.set(slot, piece.getGUID() as string);
    }
    expect(slots.get(slot), slot).toBe(piece.getGUID());
    if (!trays) {
      t.expectParked(piece);
    }
  }
  expect(slots.size).toBe(12);
}

/* A Hotseat switch can drop the visibility mask. The pile must still fit inside the table, clear of the felt and the rim. */
function expectHiddenPile(deck: FakeObject) {
  const p = deck.getPosition();
  expect(p.x ** 2 + p.z ** 2).toBeLessThan(27 ** 2);
  expect(p.y).toBeGreaterThan(-2);
  expect(p.y).toBeLessThan(0);
  const scale = deck.getScale();
  expect(Math.max(scale.x, scale.y, scale.z)).toBeLessThanOrEqual(0.001);
}

function expectSupply(packs: Map<string, string>, slots: Map<string, string>, visible: string[], trays: number) {
  const decks = supplyDecks();
  expect(decks.map(supplyRole).sort(byText)).toEqual(SUPPLY);
  expectTrayTags(tags(), trays);
  expectSlots(slots, trays);
  for (const deck of decks) {
    const role = supplyRole(deck);
    if (!packs.has(role)) {
      packs.set(role, deck.getGUID() as string);
    }
    expect(packs.get(role), role).toBe(deck.getGUID());
    if (!visible.includes(role)) {
      t.expectParked(deck);
      expectHiddenPile(deck);
    } else {
      expect(deck.getScale()).toEqual({ x: 0.9, y: 0.9, z: 0.9 });
      expect(deck.is_face_down).toBe(true);
      expect(deck.interactable).toBe(true);
      expect(deck.getLock()).toBeFalsy();
      expect(Object.values(deck.hidden ?? {})).not.toContain('Grey');
      expect(deck.getPosition().y).toBeGreaterThan(0);
      if (role === 'treachery') {
        expect(positionXz(deck)).toEqual(trays ? [-19.03, 3.34] : [0, 4]);
      }
    }
  }
  for (const key of ['dz:case', 'dz:bank']) {
    expect(find(key).getPosition().y, key).toBeGreaterThan(0);
  }
}

test('the setup decks wait for their steps and keep the same cards after a reload', () => {
  t.expectDeal();
  const [packs, slots] = [new Map<string, string>(), new Map<string, string>()];
  const reserve = find('dz:troop:1:1');
  const hill = find(FIRST_HILL);
  expectSupply(packs, slots, [], 0);
  turnCoin();
  expectSupply(packs, slots, ['treachery'], 0);
  reload();
  expectSupply(packs, slots, ['treachery'], 0);
  turnCoin();
  /* The forecast can still precede the troop placement. */
  expectSupply(packs, slots, SUPPLY, 12);
  for (const piece of [reserve, hill]) {
    t.expectParked(piece);
  }
  /* The last card, so no deck. */
  expect(find(TREACHERY_DECK).shuffles).toBe(0);
  turnCoin();
  expectSupply(packs, slots, SUPPLY, 12);
  for (const piece of [reserve, hill]) {
    expect(find(piece.getGMNotes() as string).getGUID()).toBe(piece.getGUID());
    expect(Object.values(piece.hidden ?? {})).toHaveLength(0);
    expect(piece.getPosition().y).toBeGreaterThan(0);
  }
});

test('a reload moves old off-table decks inside without losing their scale', () => {
  const fixtures = setupData();
  const wells: Record<string, [number, number]> = {
    treachery: [-19.03, 3.34],
    storm: [19.03, -3.34],
    spice: [19.03, 6.68],
  };
  for (const role of Object.keys(wells)) {
    fixtures['assets/deck/' + role].members[0].count = 4;
  }
  newTable(fixtures);
  t.expectDeal();
  const decks = Object.fromEntries(supplyDecks().map((d) => [supplyRole(d), d]));
  expect(Object.keys(decks).sort(byText)).toEqual(Object.keys(wells).sort(byText));
  for (const [role, deck] of Object.entries(decks)) {
    expectHiddenPile(deck);
    deck.memo = 'dz:stowed:' + JSON.stringify([1.15, false, '', ...wells[role]!]);
    deck.setPosition({ x: 42, y: -5, z: 42 });
    deck.setScale({ x: 0.8, y: 0.9, z: 1 });
  }
  for (let i = 0; i < 2; i += 1) {
    const saved = t.s.save();
    t.interrupt();
    for (const deck of Object.values(decks)) {
      deck.setInvisibleTo([]);
      deck.interactable = true;
    }
    t.load(saved);
    t.s.flush();
    for (const deck of Object.values(decks)) {
      t.expectParked(deck);
      deck.setInvisibleTo([]);
      expectHiddenPile(deck);
    }
  }
  turnCoin();
  const draw = decks.treachery!;
  expect(draw.getScale()).toEqual({ x: 0.8, y: 0.9, z: 1 });
  expect(positionXz(draw)).toEqual([0, 4]);
  for (const role of ['storm', 'spice']) {
    expectHiddenPile(decks[role]!);
  }
  turnCoin();
  for (const [role, deck] of Object.entries(decks)) {
    expect(deck.isDestroyed(), role).toBe(false);
    expect(deck.getLock()).toBeFalsy();
    expect(deck.interactable).toBe(true);
    expect(deck.is_face_down).toBe(true);
    expect(deck.getQuantity()).toBe(4);
    expect(deck.getScale()).toEqual({ x: 0.8, y: 0.9, z: 1 });
    expect(positionXz(deck)).toEqual(wells[role]);
  }
});

function startDrawFlight(draws = false) {
  const fixtures = setupData();
  if (draws) {
    addDraws(fixtures);
  }
  fixtures['assets/deck/treachery'].members[0].count = 8;
  newTable(fixtures);
  t.expectDeal();
  const cases = t.s.objects().filter((o) => (o.getGMNotes() as string).startsWith('dz:draw:'));
  for (const item of cases) {
    t.expectParked(item);
  }
  turnCoin();
  for (const item of cases) {
    t.expectParked(item);
  }
  t.dealHands();
  t.deal('treachery');

  const decks = t.s.objects().filter((piece) => piece.getGMNotes() === TREACHERY_DECK && piece.type === 'Deck');
  expect(decks).toHaveLength(1);
  const deck = decks[0]!;
  const bag = find('More decks and tokens');
  expect([deck.getQuantity(), bag.getPosition().x]).toEqual([7, 0]);
  const before = deck.shuffles as number;
  t.enableClock();
  t.s.rotate(find(SETUP_COIN), 15, false, 'White', 40);
  expect(t.opening().shuffleOnArrival).toBe(deck.getGUID());
  expect(deck.getPosition().x).toBeGreaterThan(-19.03);
  expect(deck.getPosition().x).toBeLessThan(0);
  expect(bag.getPosition().x).toBe(0);
  expect(bag.getPosition().z).toBeCloseTo(-18.795 * (14.58 / 19.59), 7);
  t.expectParked(find('dz:tanks:rim'));
  const tray = find('dz:bay:tray:treachery');
  expect(tray.getPosition().x).toBeGreaterThan(-19.03);
  for (const piece of [deck, tray]) {
    expect(piece.getLock()).toBe(true);
    expect(piece.interactable).toBeFalsy();
  }
  expect(deck.shuffles).toBe(before);
  return { deck, bag, tray, before };
}

type Flight = ReturnType<typeof startDrawFlight>;

function expectArrival({ deck, bag, tray, before }: Flight) {
  expect(t.opening()).not.toHaveProperty('shuffleOnArrival');
  expect(deck.shuffles).toBe(before + 1);
  expect(deck.getLock()).toBeFalsy();
  expect(deck.is_face_down).toBe(true);
  expect(deck.interactable).toBe(true);
  expect(deck.getQuantity()).toBe(7);
  expect(t.state.hands.White).toHaveLength(1);
  expect(bag.getPosition().x).toBeGreaterThan(10);
  expect(bag.getPosition().z).toBeLessThan(-10);
  expect(bag.getScale()).toEqual({ x: 1, y: 1, z: 1 });
  expect(bag.interactable).toBe(true);
  expect(bag.getLock()).toBe(true);
  expect(tray.getLock()).toBe(true);
  expect(tray.interactable).toBeFalsy();
  for (const piece of [deck, tray]) {
    expect(positionXz(piece)).toEqual([-19.03, 3.34]);
  }
}

test('the trays land before the Tanks, then the case moves and the draw shuffles once', () => {
  const flight = startDrawFlight();
  const { deck, bag, tray, before } = flight;
  const [rim, symbol] = [find('dz:tanks:rim'), find('dz:tanks:1')];
  for (let i = 0; i < 120 && rim.getPosition().y <= -5; i += 1) {
    t.s.flush(1);
  }
  expect(rim.getPosition().y).toBeGreaterThan(-5);
  expect(rim.getPosition().y).toBeLessThan(-0.5);
  expect(tray.getPosition().x).toBe(-19.03);
  expect(deck.shuffles).toBe(before + 1);
  expect(deck.getLock()).toBeFalsy();
  for (const o of t.s.objects().filter((piece) => (piece.getGMNotes() as string).startsWith('dz:bay:tray:'))) {
    expect(o.getPosition().y).toBe(-0.5);
  }
  for (let i = 0; i < 120; i += 1) {
    expect(bag.getPosition().x).toBe(0);
    expect(bag.getPosition().z).toBeCloseTo(-18.795 * (14.58 / 19.59), 7);
    t.s.flush(1);
    if (bag.getPosition().x > 0) {
      break;
    }
  }
  expect(bag.getPosition().x).toBeGreaterThan(0);
  expect(bag.getPosition().x).toBeLessThan(10);
  expect(bag.getScale().x).toBeGreaterThan(14.58 / 19.59);
  expect(bag.getScale().x).toBeLessThan(1);
  expect(bag.getScale().x).toBe(bag.getScale().z);
  expect(bag.getLock()).toBe(true);
  expect(bag.interactable).toBeFalsy();
  for (const piece of [rim, symbol]) {
    expect(piece.getPosition().y).toBe(-0.5);
  }
  expect(deck.shuffles).toBe(before + 1);
  t.expectParked(find(FIRST_HILL));
  t.s.flush();
  expectArrival(flight);
  turnCoin();
  expectArrival(flight);
});

test('a reload during the draw flight finishes one shuffle', () => {
  const flight = startDrawFlight();
  for (let i = 0; i < 2; i += 1) {
    reload();
    expectArrival(flight);
  }
});

test('the discovery and tech cases rise together when the deck case docks', () => {
  const { bag } = startDrawFlight(true);
  const draws = ['dz:draw:tech', 'dz:draw:discovery:1', 'dz:draw:discovery:2'].map(find);
  for (let i = 0; i < 300; i += 1) {
    if (bag.getPosition().x > 10 && bag.interactable) {
      break;
    }
    for (const draw of draws) {
      t.expectParked(draw);
    }
    t.s.flush(1);
  }
  expect(bag.getPosition().x).toBeGreaterThan(10);
  expect(bag.interactable).toBe(true);
  for (const draw of draws) {
    expect(Object.values(draw.hidden ?? {})).toHaveLength(0);
    expect(draw.getPosition().y).toBeCloseTo(bag.getPosition().y - 0.08, 7);
  }
  t.s.flush(10);
  expect(draws[0]!.getPosition().y).toBeLessThan(bag.getPosition().y);
  for (const draw of draws) {
    expect(draw.getPosition().y).toBeCloseTo(draws[0]!.getPosition().y, 7);
  }
  reload();
  for (const draw of draws) {
    expect(find(draw.getGMNotes() as string).getGUID()).toBe(draw.getGUID());
    expect(draw.interactable).toBe(true);
    expect(draw.getLock()).toBe(true);
    const [p, center] = [draw.getPosition(), bag.getPosition()];
    expect(p.x ** 2 + p.z ** 2).toBeGreaterThan(center.x ** 2 + center.z ** 2);
    expect(p.y).toBeCloseTo(center.y, 7);
  }
});

test('a reload before new trays and the existing draw register their GUIDs', () => {
  const flight = startDrawFlight();
  const { deck, tray } = flight;
  const waiting = find('dz:bay:tray:waiting');
  const saved = t.s.state();
  for (const piece of [tray, waiting]) {
    delete saved.moving[piece.getGUID() as string];
  }
  t.interrupt();
  const get = t.g.getObjectFromGUID;
  let delayed: string | undefined = deck.getGUID() as string;
  t.g.getObjectFromGUID = (id: string) => (id === delayed ? undefined : get(id));
  t.load(JSON.stringify(saved));
  delayed = undefined;
  t.s.flush();
  expectArrival(flight);
  expect([waiting.getPosition().x, waiting.getPosition().z]).toEqual([-21.36, 0]);
  expect(waiting.getLock()).toBe(true);
  expect(waiting.interactable).toBeFalsy();
});

test('a fast skip waits for the draw to finish coming to the centre', () => {
  t.expectDeal();
  t.enableClock();
  find(TREACHERY_DECK).isSmoothMoving = () => true;
  t.s.rotate(find(SETUP_COIN), 15, false, 'White', 100);
  const deck = find(TREACHERY_DECK);
  expect(deck.getLock()).toBe(true);
  t.s.rotate(find(SETUP_COIN), 15, false, 'White', 40);
  expect(t.opening().index).toBe(2);
  t.s.flush();
  expect(t.opening().index).toBe(3);
  expect(deck.getPosition().x).toBe(-19.03);
  expect(deck.getLock()).toBeFalsy();
});

test('the treachery deck appears above the deal spot before it descends', () => {
  t.expectDeal();
  t.enableClock();
  const deck = find(TREACHERY_DECK);
  t.expectParked(deck);
  /* Native smooth moves need several frames. Check the first public frame, before the draw could have crossed from its future slot. */
  deck.setPositionSmooth = (target: Data) => {
    deck.isSmoothMoving = () => true;
    t.g.Wait.frames(() => {
      deck.setPosition(target);
      deck.isSmoothMoving = () => false;
    }, 8);
  };
  t.s.rotate(find(SETUP_COIN), 15, false, 'White', 0);
  for (let i = 0; i < 300 && Object.values(deck.hidden ?? {}).length > 0; i += 1) {
    t.s.flush(1);
  }
  expect(Object.values(deck.hidden ?? {})).toHaveLength(0);
  const p = { ...deck.getPosition() };
  expect([p.x, p.z]).toEqual([0, 4]);
  expect(deck.getLock()).toBe(true);
  expect(deck.interactable).toBeFalsy();
  t.s.flush();
  expect(p.y).toBeGreaterThan(deck.getPosition().y);
  expect(find(TREACHERY_DECK).getGUID()).toBe(deck.getGUID());
  expect(deck.interactable).toBe(true);
  expect(deck.getLock()).toBeFalsy();
});

test('a placement without a prediction waits for the case, then reveals the map once', () => {
  const fixtures = setupData();
  fixtures['factions/' + 'a'.repeat(32)].data.extraPhases = [];
  newTable(fixtures);
  t.enableClock();
  t.expectDeal();
  const bag = find('More decks and tokens');
  const parts = [FIRST_HILL, SECOND_HILL, MAP, 'dz:letters:1'].map(find);
  turnCoin();
  for (const piece of parts) {
    t.expectParked(piece);
  }
  t.s.rotate(find(SETUP_COIN), 15, false, 'White', 0);
  const first = new Map<string, number>();
  for (let frame = 0; frame < 720; frame += 1) {
    t.s.flush(1);
    if (bag.getPosition().x > 10 && bag.interactable && !first.has('docked')) {
      first.set('docked', frame);
    }
    for (const piece of parts) {
      const tag = piece.getGMNotes() as string;
      if (Object.values(piece.hidden ?? {}).length > 0) {
        expect(first.has(tag), 'A visible part vanished during placement').toBe(false);
      } else if (!first.has(tag)) {
        first.set(tag, frame);
      }
    }
  }
  for (const piece of parts) {
    expect(find(piece.getGMNotes() as string).getGUID()).toBe(piece.getGUID());
  }
  expect(first.get('docked')).toBeLessThanOrEqual(first.get(FIRST_HILL)!);
  expect(first.get(FIRST_HILL)).toBeLessThan(first.get(SECOND_HILL)!);
  expect(first.get(SECOND_HILL)).toBeLessThan(first.get(MAP)!);
  expect(first.get(MAP)).toBeLessThanOrEqual(first.get('dz:letters:1')!);
});

test.each(['Fog', 'Hand', 'overlap'])('a skip respects a private or ambiguous draw (%s)', (mode) => {
  t.expectDeal();
  turnCoin();
  const deck = find(TREACHERY_DECK);
  let second: FakeObject | undefined;
  if (mode === 'overlap') {
    second = t.g.spawnObjectData({
      data: { Name: 'CardCustom', GMNotes: TREACHERY_DECK, Transform: { posX: 0, posY: 1.6, posZ: 4, rotZ: 180 } },
    }) as FakeObject;
  } else {
    (deck.zones as unknown[])[0] = { type: mode };
  }
  turnCoin();
  expect(deck.getPosition().x).toBe(0);
  if (second) {
    expect(second.getPosition().x).toBe(0);
  }
});

test('an old forces-first opening keeps both sides out during treachery', () => {
  t.expectDeal();
  const saved = t.s.state();
  const setup = saved.opening;
  saved.queue = saved.later;
  delete saved.later;
  delete setup.cardsFirst;
  const phases = Object.fromEntries((setup.steps as Data[]).map((step) => [step.kind, step]));
  setup.steps = ['forces', 'treachery', 'storm'].map((key) => phases[key]);
  setup.index = 1;
  t.interrupt();
  t.load(JSON.stringify(saved));
  t.s.flush();
  const tray = find('dz:bay:tray:storm');
  const deck = find(TREACHERY_DECK);
  expect(deck.getPosition().y).toBeGreaterThan(0);
  turnCoin();
  expect(t.opening().index).toBe(2);
  expect(tray.getGUID()).toBe(find('dz:bay:tray:storm').getGUID());
  expect(deck.getLock()).toBeFalsy();
});

test('a completed setup removes only the old traitor outline and caption', () => {
  t.expectDeal();
  const spawn = (data: Data) => t.g.spawnObjectData({ data }) as FakeObject;
  const outline = spawn({ Name: 'BlockSquare', GMNotes: 'dz:setup:slot' });
  const label = spawn({ Name: '3DText', GMNotes: 'dz:setup:label' });
  const note = spawn({ Name: '3DText', Nickname: 'Traitors' });
  const deck = find('dz:traitors');
  deck.setPosition({ x: 13.95, y: 1.15, z: 13.95 });
  const position = { ...deck.getPosition() };
  const saved = t.s.state();
  saved.opening.index = saved.opening.steps.length + 1;
  saved.phaseStep = (saved.phases as Data[]).findIndex((phase) => phase.id === 'bidding');
  t.interrupt();
  t.load(JSON.stringify(saved));
  t.s.flush();
  expect(outline.isDestroyed()).toBe(true);
  expect(label.isDestroyed()).toBe(true);
  expect(note.isDestroyed()).toBe(false);
  expect(deck.isDestroyed()).toBe(false);
  expect(deck.getPosition()).toEqual(position);
  expect(deck.getQuantity()).toBe(LEADERS.length * SEATS.length);
});
