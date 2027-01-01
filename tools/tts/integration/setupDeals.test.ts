/* Ported from setup_deals.py: the opening instructions, hand sizes and packing the unclaimed cards. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { SEATS, setupData, SETUP_COIN } from './setupFixtures';
import { createSetupTable } from './setupTable';
import type { SetupTable } from './setupTable';

const TRAITOR_DECK = 'dz:traitors';
const DECK_CASE = 'More decks and tokens';
const FIRST_BRIEFING = 'Briefing b';
const ADVANCE = 'dz:opening:advance';
const GUIDE = 'dz:opening:guide';
const FATE_DECK = 'dz:supply:fate';
const FATE_DEAL = 'dz:opening:fate';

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
const index = () => t.opening().index as number;
const tags = () => t.s.objects().map((o) => o.getGMNotes() as string);
const text = (tag: string) => find(tag).data.Text.Text as string;

function expectPacked(remaining: number, role = TRAITOR_DECK) {
  const bag = find(DECK_CASE);
  const piles = (bag.data.ContainedObjects as Data[]).filter((data) =>
    ((data.ContainedObjects ?? []) as Data[]).some((card) => card.GMNotes === role)
  );
  expect(piles).toHaveLength(1);
  const pile = piles[0]!;
  expect(pile.Name).toBe('Deck');
  expect((pile.ContainedObjects as Data[]).map((card) => card.GMNotes)).toEqual([
    ...Array.from({ length: remaining }, () => role),
    'dz:double-back',
  ]);
  expect(pile.DeckIDs).toHaveLength(remaining + 1);
  const cover = Object.values(pile.ContainedObjects[remaining].CustomDeck)[0] as Data;
  const last = Object.values(pile.ContainedObjects[remaining - 1].CustomDeck)[0] as Data;
  expect(cover.FaceURL).toBe(cover.BackURL);
  expect(cover.BackURL).toBe(last.BackURL);
  return pile;
}

test('the setup track orders faction instructions even without a traitor deck', () => {
  const fixtures = setupData();
  for (const [prefix, priority] of [
    ['a', 9],
    ['b', 1],
  ] as const) {
    const faction = fixtures['factions/' + prefix.repeat(32)];
    faction.data.leaders = [];
    faction.leaders = [];
    faction.traitors = [];
    faction.data.extraPhases = [
      {
        id: 'briefing',
        before: 'traitors',
        priority,
        label: 'Briefing ' + prefix,
        symbol: '/vector/icon/traitor.svg',
        instructions: 'Read your briefing.',
      },
      {
        id: 'scout',
        before: 'forces',
        priority: 0,
        label: 'Scout ' + prefix,
        symbol: '/vector/icon/traitor.svg',
        instructions: 'Check your starting position.',
      },
    ];
  }
  t.useFixtures(fixtures);
  t.s.flush(2000);
  const opening = t.opening();
  const steps = opening.steps as Data[];
  expect(opening.ordered).toBe(true);
  expect(opening.traitors).toBe(0);
  expect(steps.slice(0, 2).map((step) => step.title)).toEqual([FIRST_BRIEFING, 'Briefing a']);
  expect(steps[2]!.kind).toBe('treachery');
  expect(
    steps
      .slice(3, 5)
      .map((step) => step.title as string)
      .sort((a, b) => a.localeCompare(b))
  ).toEqual(['Scout a', 'Scout b']);
  expect(steps[5]!.kind).toBe('forces');
  expect(steps.map((step) => step.kind)).not.toContain('emptyTraitors');
  expect(find(SETUP_COIN).data.Nickname).toContain(FIRST_BRIEFING);
  expect(find('dz:phase:1').data.Nickname).toBe(FIRST_BRIEFING);
  expect(find('dz:phase:2').data.Nickname).toBe('Briefing a');
  expect(find(`dz:phase:${steps.length}`).data.Nickname).toBe('Place the storm');
  t.g.Player.Red.seated = true;
  const tile = find(SETUP_COIN);
  t.s.turn(tile, 15, 'Red');
  t.s.rotate(tile, 0, true, 'Red');
  expect(index()).toBe(3);
});

test('the active medallion shares the track style and keeps the deal controls', () => {
  t.expectDeal();
  const tile = find(SETUP_COIN);
  const title = find('dz:phase:title').data.Text;
  const phase = find('dz:phase:1');
  expect(tile.data.Name).toBe('backgammon_piece_white');
  expect(tile.data.Name).toBe(phase.data.Name);
  expect(tile.getScale()).toEqual(phase.getScale());
  expect(Object.keys(tile.getVectorLines() ?? {})).toHaveLength(Object.keys(phase.getVectorLines() ?? {}).length);
  for (const channel of ['r', 'g', 'b']) {
    expect(tile.data.ColorDiffuse[channel]).toBe(title.colorstate[channel]);
  }
  expect(tile.getAttachments()[0].gm_notes).toBe('/obj/icon/traitor.obj');
  expect(tile.getLock()).toBeFalsy();
  expect(title.Text).toContain('Deal 4 traitors');
  expect(tile.data.Description).toContain('Flip (F) or rotate right (E)');
  expect(tile.data.Description).toContain('number');
  const controls = tags().filter((tag) => tag.startsWith('dz:opening:'));
  expect(controls.some((tag) => ['collect', 'delete', 'proceed'].some((key) => tag.includes(key)))).toBe(false);
  expect(controls).toContain('dz:opening:reset');
  expect(tile.menu['Reset traitor deck']).toBeDefined();
  expect(tags().some((tag) => tag === 'dz:setup:title' || tag === 'dz:setup:hint')).toBe(false);
  t.g.onObjectNumberTyped(tile, 'Red', 1);
  expect(title.Text).toContain('Deal 4 traitors');
  t.g.Player.Red.seated = true;
  t.g.onObjectNumberTyped(tile, 'Red', 1);
  t.s.flush();
  expect(title.Text).toContain('Deal 1 traitor');
  expect(tile.data.Nickname).toContain('Deal 1 traitor');
  const advance = tile.menu['Turn to continue'];
  advance('Green');
  t.s.flush();
  expect(index()).toBe(1);
  advance('Red');
  t.s.flush();
  expect(index()).toBe(2);
  expect(tile.getAttachments()[0].gm_notes).toBe('/obj/icon/treachery.obj');
  expectPacked(6);
  advance('White');
  t.s.flush();
  expect(index()).toBe(2);
});

test('the deal button deals once, then a flip packs the returned and undealt traitors', () => {
  t.expectDeal();
  const tile = find(SETUP_COIN);
  const original = [...(find(TRAITOR_DECK).data.DeckIDs as number[])];
  t.dealHands();
  t.g.onObjectNumberTyped(tile, 'White', 2);
  t.deal('deal', 'Red');
  expect(t.state.calls).toBe(2);
  expect(t.handSizes()).toEqual([2, 2]);
  expect(index()).toBe(1);
  t.deal('deal');
  expect(t.state.calls).toBe(2);
  for (const hand of Object.values(t.state.hands)) {
    const returned = hand.pop()!;
    returned.setPosition({ x: 1, y: 1, z: 1 });
    returned.setRotation({ x: 0, y: 180, z: 180 });
  }
  t.s.flip(tile);
  expect(index()).toBe(2);
  expect(t.handSizes()).toEqual([1, 1]);
  const packed = expectPacked(4);
  const kept = SEATS.map((color) => t.state.hands[color]![0]!.data.CardID as number);
  const byNumber = (a: number, b: number) => a - b;
  expect([...(packed.DeckIDs as number[]).slice(0, -1), ...kept].sort(byNumber)).toEqual(original.sort(byNumber));
});

test('one unclaimed traitor loses only its cover when drawn from the case', () => {
  t.expectDeal();
  t.dealHands();
  t.g.onObjectNumberTyped(find(SETUP_COIN), 'White', 2);
  t.deal('deal');
  const pile = t.s.objects().find((o) => o.type === 'Deck' && o.getGMNotes() === TRAITOR_DECK)!;
  const shielded = pile.takeObject({ guid: pile.getObjects()[0].guid }) as FakeObject;
  const remaining = pile.remainder as FakeObject;
  (shielded.zones as unknown[])[0] = find('dz:private');
  const lastId = remaining.data.CardID;
  t.s.turn(find(SETUP_COIN), 15);
  expect(shielded.isDestroyed()).toBe(false);
  expect(expectPacked(1).DeckIDs[0]).toBe(lastId);
  const bag = find(DECK_CASE);
  const retrieved = bag.takeObject() as FakeObject;
  t.g.onObjectLeaveContainer(bag, retrieved);
  t.s.flush();
  expect(retrieved.isDestroyed()).toBe(true);
  expect(retrieved.remainder.data.CardID).toBe(lastId);
  expect(retrieved.remainder.is_face_down).toBe(true);
  expect(tags()).not.toContain('dz:double-back');
});

test('a held pile delays the advance and a retry packs it once', () => {
  t.expectDeal();
  const deck = find(TRAITOR_DECK);
  deck.held_by_color = 'Red';
  t.s.flip(find(SETUP_COIN));
  expect(index()).toBe(1);
  expect(deck.isDestroyed()).toBe(false);
  expect(find(DECK_CASE).getQuantity()).toBe(0);
  deck.held_by_color = undefined;
  t.s.flip(find(SETUP_COIN));
  expect(index()).toBe(2);
  expectPacked(6);
});

test('skills beside the traitors deal two per seat and pack separately', () => {
  const fixtures = setupData();
  const asset = { type: 'deck', id: 'skills', name: 'Skills', slug: 'skills' };
  fixtures['rulesets/r'].slots.push({ slot: 'custom', asset });
  fixtures['assets/deck/skills'] = {
    asset,
    back: '/published/decks/skills/cardback.jpg',
    members: Array.from({ length: 6 }, (_, i) => ({
      count: 1,
      asset: { type: 'card-leaderability', id: String(i) },
      front: `/published/leader-skill-cards/${i}/card.jpg`,
    })),
  };
  newTable(fixtures);
  t.expectDeal(true);
  const skills = find('dz:supply:leaderSkills');
  expect([skills.getPosition().x, skills.getPosition().z]).toEqual([1.38, 4]);
  t.dealHands();
  t.deal('skills', 'White', 4.55);
  expect(t.handSizes()).toEqual([2, 2]);
  t.g.onObjectNumberTyped(find(SETUP_COIN), 'White', 1);
  t.deal('deal', 'White', -4.55);
  expect(t.handSizes()).toEqual([3, 3]);
  t.s.flip(find(SETUP_COIN));
  expect(find(DECK_CASE).getQuantity()).toBe(2);
  expectPacked(4);
  expectPacked(2, 'dz:supply:leaderSkills');
});

test('fate is optional and independent of the starting hand', () => {
  const fixtures = setupData();
  const asset = { type: 'deck', id: 'fate', name: 'Indicators', slug: 'signs' };
  /* A legacy duplicate link must not create another copy. */
  for (const slot of ['fate', 'custom']) {
    fixtures['rulesets/r'].slots.push({ slot, asset });
  }
  fixtures['assets/deck/signs'] = {
    asset,
    back: '/published/decks/signs/cardback.jpg',
    members: Array.from({ length: 4 }, (_, i) => ({
      count: 1,
      asset: { type: 'card-custom', id: String(i) },
      front: `/published/custom-cards/${i}/card.jpg`,
    })),
  };
  newTable(fixtures);
  t.expectDeal();
  expect(find(DECK_CASE).getQuantity()).toBe(1);
  expect(tags()).not.toContain(FATE_DEAL);
  t.s.turn(find(SETUP_COIN), 15);
  expect(tags().some((tag) => tag.startsWith('dz:bay:'))).toBe(false);
  for (const [key, x] of [
    ['treachery', -1.38],
    ['fate', 1.38],
  ] as const) {
    const deck = find('dz:supply:' + key);
    expect([deck.getPosition().x, deck.getPosition().z]).toEqual([x, 4]);
    expect(deck.is_face_down).toBe(true);
    expect(deck.getLock()).toBeFalsy();
  }
  expect(find(FATE_DEAL).data.Nickname).toBe('Deal 1 Fate each');
  t.dealHands();
  t.deal('fate', 'Red', 4.55);
  expect(t.state.calls).toBe(2);
  expect(t.handSizes()).toEqual([1, 1]);
  const fatePiles = () =>
    t.s
      .objects()
      .filter((o) => o.type === 'Deck' && o.getGMNotes() === FATE_DECK)
      .map((o) => o.getQuantity());
  expect(fatePiles()).toEqual([2]);

  const saved = t.s.save();
  t.interrupt();
  t.load(saved);
  t.s.flush();
  t.deal('fate', 'White', 4.55);
  t.deal('treachery', 'White', -4.55);
  expect(t.handSizes()).toEqual([2, 1]);
  expect(t.state.calls).toBe(3);
  t.s.turn(find(SETUP_COIN), 15);
  expect(tags()).not.toContain(FATE_DEAL);
  expectPacked(2, FATE_DECK);
  for (const color of SEATS) {
    expect(t.state.hands[color]![0]!.getGMNotes()).toBe(FATE_DECK);
    expect(t.state.hands[color]![0]!.isDestroyed()).toBe(false);
  }
});

test('dealing stays on treachery and readiness starts at forces', () => {
  t.expectDeal();
  const tile = find(SETUP_COIN);

  /* The traitor step. */
  const start = { ...tile.getPosition() };
  expect((t.opening().steps as Data[]).map((step) => step.kind)).toEqual([
    'traitors',
    'treachery',
    'prediction',
    'forces',
    'storm',
  ]);
  const advance = find(ADVANCE);
  expect(advance.data.Text.Text).toContain('flip (F) or rotate right (E)');
  const guide = find(GUIDE);
  expect(guide.data.Text.Text).toContain('crest');
  const traitorPiles = t.s.objects().filter((o) => o.getGMNotes() === TRAITOR_DECK);
  expect(traitorPiles.length).toBeGreaterThan(0);
  expect(tags().some((tag) => tag.startsWith('dz:alliance:'))).toBe(false);
  for (const key of ['dz:troop:1:1', 'dz:terrain:1', 'dz:tanks:rim']) {
    t.expectParked(find(key));
  }
  t.s.turn(tile, 15, 'Red');
  expect(index()).toBe(1);
  t.g.Player.Red.seated = true;
  t.s.turn(tile, 15, 'Red');
  expect(index()).toBe(2);
  expect(tile.getPosition().x).not.toBe(start.x);
  expect(tile.getRotation().y).toBe(0);
  expect(traitorPiles.every((pile) => pile.isDestroyed())).toBe(true);
  expect(advance.data.Text.Text).toContain('flip (F) or rotate right (E)');
  expectPacked(6);
  expect(t.s.state()).not.toHaveProperty('turns');

  /* The treachery step. */
  t.dealHands();
  t.deal('treachery', 'Red');
  expect(t.handSizes()).toEqual([1, 0]);
  expect(guide.data.Text.Text).toContain('secret');
  expect(index()).toBe(2);
  t.deal('treachery');
  expect(t.state.calls).toBe(1);
  expect(index()).toBe(2);
  t.s.rotate(tile, 0, true, 'Red');
  expect(index()).toBe(3);

  /* The forces step. */
  const guideNow = find(GUIDE);
  const advanceNow = find(ADVANCE);
  expect(guideNow.data.Text.Text).toContain('in private');
  expect(advanceNow.data.Text.Text).toContain('prediction');
  t.s.turn(tile, 15, 'Red');
  expect(index()).toBe(4);
  expect(advanceNow.isDestroyed()).toBe(true);
  expect(guideNow.isDestroyed()).toBe(true);
  expect(tags()).not.toContain(GUIDE);
  expect(text('dz:phase:title')).toContain('0 of 2 ready');
  const reserve = find('dz:troop:1:1');
  expect(reserve.getLock()).toBeFalsy();
  expect(Object.values(reserve.hidden ?? {})).toHaveLength(0);
  t.s.rotate(tile, 0, true, 'Red');
  expect(index()).toBe(4);
  t.s.flip(find('dz:order:1'));
  t.s.rotate(find('dz:order:2'), 0, true, 'Red');
  expect(tags()).not.toContain(GUIDE);
  expect(t.s.state().turns.done).toHaveLength(2);
  t.s.rotate(tile, 0, true, 'Red');
  expect(index()).toBe(5);
  expect(text(GUIDE)).toContain('moves the storm');
});

test('replacing the setup coin keeps the deal and advances once', () => {
  t.expectDeal();
  t.dealHands();
  t.g.onObjectNumberTyped(find(SETUP_COIN), 'White', 2);
  t.deal('deal');
  const opening = t.opening();
  find(SETUP_COIN).destruct();
  t.s.flush();
  const coins = t.s.objects().filter((o) => o.getGMNotes() === SETUP_COIN);
  expect(coins).toHaveLength(1);
  expect(t.opening()).toEqual(opening);
  expect(t.state.calls).toBe(2);
  expect(coins[0]!.data.Nickname).toContain('Deal 2 traitors');
  t.s.flip(coins[0]!);
  expect(index()).toBe(2);
});
