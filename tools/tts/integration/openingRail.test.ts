/* Ported from test-opening-rail.py: the deal controls, and cards between hands, shields and the table. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { clickControl, expectControl } from './controls';
import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createOpeningTable } from './openingCards';
import type { OpeningTable } from './openingCards';

let t: OpeningTable;

function rail() {
  const play = t.play;
  play.order = [
    { seat: 1, name: 'West', token: '/published/cards/one/face.jpg', color: '#882233' },
    { seat: 2, name: 'East', token: '/published/cards/two/face.jpg', color: '#332288' },
  ];
  t.g.Player.Red.seated = true;
  t.s.modules().OpeningRail.show(play, play.opening.steps[play.opening.index - 1]);
}

function medallion() {
  const play = t.play;
  const seats = t.s.session().session.seats as string[];
  for (let i = 3; i <= play.order.length; i += 1) {
    seats[i - 1] = `Guest${i}`;
  }
  Object.assign(play, {
    count: play.order.length,
    phaseStep: 0,
    storm: 5,
    phases: [{ id: 'storm', label: 'Storm', symbol: '/vector/icon/storrm_standalone.svg' }],
    auction: { limits: { White: 4, Red: 4 } },
    roster: play.order.map((row: Data) => row.name),
  });
  play.opening.cardsFirst = true;
  for (const step of play.opening.steps as Data[]) {
    step.title = step.kind;
    step.text = step.kind;
    step.symbol = '/vector/icon/traitor.svg';
  }
  play.opening.steps[2] = {
    kind: 'forces',
    title: 'Place troops',
    text: 'Place troops',
    symbol: '/vector/icon/shipment_disc.svg',
    ready: true,
  };
  t.s.modules().Opening.start(playState(play));
  t.s.flush();
}

function gesture(flip: boolean, color: PlayerColor = 'White') {
  t.s
    .modules()
    .Opening.rotate(tableObject(t.s.find('dz:setup:coin')), flip, false, playState(t.play), color, flip ? 0 : 15, 0);
}

function startTable(treachery = 3, fate?: number) {
  t?.s.uninstall();
  t = createOpeningTable();
  t.begin(8, treachery, fate);
  rail();
}

beforeEach(() => startTable());

afterEach(() => {
  t.s.uninstall();
});

function press(key: string, color: PlayerColor = 'White', alt = false) {
  const tag = 'dz:opening:' + key;
  const piece = t.s.find(tag);
  if (key.startsWith('seat')) {
    t.g.openingAction(piece, color, alt);
  } else if (piece.interactable) {
    clickControl(t.s, tag, color);
    return;
  } else {
    t.s.press(piece, color);
  }
  t.s.flush();
}

function label(seat: number) {
  const piece = t.s.find(`dz:opening:seat${seat}:count`);
  const owner = ({ 1: 'White', 2: 'Red' } as Record<number, string>)[seat]!;
  const hidden = new Set(Object.values(piece.hidden as Data) as string[]);
  expect(hidden.has(owner)).toBe(false);
  for (const color of ['Grey', 'Black', 'Red', 'White', 'Green'].filter((c) => c !== owner)) {
    expect(hidden.has(color), color).toBe(true);
  }
  return piece.data.Text.Text as string;
}

const present = () => new Set(t.s.objects().map((piece) => piece.getGMNotes() as string));

function expectNoOldControls() {
  const tags = present();
  for (const key of ['collect', 'delete', 'proceed']) {
    expect(tags.has('dz:opening:' + key)).toBe(false);
    expect(tags.has('dz:opening:' + key + ':label')).toBe(false);
  }
}

function expectMissing(key: string) {
  expect(present().has('dz:opening:' + key), key).toBe(false);
}

function resetTraitors(color: PlayerColor = 'White') {
  t.s.find('dz:setup:coin').menu['Reset traitor deck']!(color);
  t.s.flush();
}

function expectTile(piece: FakeObject, width = 10.8) {
  const caption = t.s.find(piece.getGMNotes() + ':label');
  expectControl(piece, caption, piece.getName());
  expect(piece.getPosition().y).toBeCloseTo(0.53, 7);
  expect(piece.getScale().x * 2.544).toBeCloseTo(width, 7);
  expect(piece.getScale().z * 0.768).toBeCloseTo(1.2, 7);
  expect(piece.lines?.length ?? 0).toBe(0);
}

function expectRedoTile(title = 'Redo traitors') {
  const tile = t.s.find('dz:opening:reset');
  expect(tile.getName()).toBe(title);
  expectTile(tile, 6.4);
  expect(tile.getPosition().x).toBe(0);
  const guide = t.s.find('dz:opening:guide');
  expect(tile.getPosition().z + 0.6).toBeLessThan(guide.getPosition().z);
}

const handSizes = () => [t.hands.White.length, t.hands.Red.length];
const vector = (v: Data) => [v.x, v.y, v.z];

function capturePrints() {
  const printed: Data = {};
  t.g.printToAll = (text: string) => {
    printed.public = text;
  };
  t.g.printToColor = (text: string, color: string) => {
    printed.warning = text;
    printed.recipient = color;
  };
  return printed;
}

test('two rows keep the center stack clear of crests and instructions', () => {
  for (let i = 3; i <= 16; i += 1) {
    t.play.opening.players[i - 1] = { seat: i, count: 1 };
    t.play.order[i - 1] = { seat: i, name: `Guest${i}`, token: t.play.order[0].token, color: '#332288' };
  }
  medallion();
  resetTraitors();
  const pile = t.s.find('dz:traitors');
  const top = t.s.find('dz:opening:seat4').getPosition().z as number;
  expect(pile.getPosition().z - 1.6).toBeGreaterThan(top + 1.13);
  expect(pile.getPosition().z + 1.6).toBeLessThan(t.s.find('dz:opening:advance').getPosition().z - 1.65);
  expect(t.s.find('dz:opening:seat16').getPosition().z).toBe(-top);
  const control = t.s.find('dz:opening:deal');
  expect([control.getPosition().x, control.getPosition().z]).toEqual([0, -5.95]);
  expectRedoTile();
  expectNoOldControls();
});

test('another player can finish the deal without redealing the first crest', () => {
  medallion();
  const pile = t.s.find('dz:traitors');
  press('seat2', 'Red', true);
  expect(t.calls).toHaveLength(0);
  press('reset', 'Green');
  expect(pile.isDestroyed()).toBe(true);
  const replacement = t.s.find('dz:traitors');
  resetTraitors('Green');
  expect(replacement.isDestroyed()).toBe(true);
  press('seat1', 'Green');
  expect([t.hands.Red.length, t.hands.White.length]).toEqual([0, 2]);
  expect(label(1)).toBe('0 returned\n2 kept');
  press('seat1', 'Red');
  press('deal', 'Red');
  expect(label(2)).toBe('0 returned\n2 kept');
  press('deal');
  expect(t.calls).toHaveLength(2);
  expect([t.hands.Red.length, t.hands.White.length]).toEqual([2, 2]);
  expect(label(1)).toBe('0 returned\n2 kept');
  expect(t.s.find('dz:opening:seat1').interactable).toBeFalsy();
  expect(t.s.find('dz:opening:seat1').getLock()).toBe(true);
});

test('a redo clears traitor counts and leaves skills and treachery alone', () => {
  t.play.opening.skillBeside = true;
  t.pile('dz:supply:leaderSkills', 5, 15);
  rail();
  press('skills');
  const skills = [...t.hands.White, ...t.hands.Red];
  expect(skills).toHaveLength(4);
  press('deal');
  t.g.onObjectDrop('White', t.hands.White.pop()!);
  t.s.flush();
  expect(label(1)).toBe('1 returned\n1 kept');
  expect(label(2)).toBe('0 returned\n2 kept');
  expectRedoTile();
  const shuffles = t.counts.shuffles!;
  press('reset', 'Red');
  expect(t.counts.shuffles).toBe(shuffles + 1);
  expectMissing('seat1:count');
  expectMissing('seat2:count');
  expect(t.s.find('dz:opening:seat1').interactable).toBeTruthy();
  expect(t.s.find('dz:opening:seat2').interactable).toBeTruthy();
  expect(t.traits()).toEqual([8, 1]);
  const deck = t.s.find('dz:traitors');
  expect(deck.is_face_down).toBe(true);
  expect(skills.every((card) => !card.isDestroyed())).toBe(true);
  expect(t.s.find('dz:opening:skills').data.Text.Text).toBe('Leader skills dealt');
  expect(t.supply!.isDestroyed()).toBe(false);
  expect(t.supply!.getQuantity()).toBe(3);
  expectTile(t.s.find('dz:opening:deal'), 8);
  press('deal', 'Red');
  expect(deck.getQuantity()).toBe(4);
  expect(label(1)).toBe('0 returned\n2 kept');
  expect(label(2)).toBe('0 returned\n2 kept');
});

test('a deck in a hidden area and a hand is counted once', () => {
  press('deal');
  const one = t.hands.White.pop()!;
  const two = t.hands.White.pop()!;
  const deck = t.g.group([one, two])[0] as FakeObject;
  t.shield(deck);
  deck.zones[0].data.FogColor = 'White';
  t.hands.White.push(deck);
  t.g.onObjectEnterZone(deck.zones[0], deck);
  t.s.flush();
  expect(label(1)).toBe('0 returned\n2 kept');
  t.hands.White.pop();
  t.g.onObjectLeaveZone(deck.zones[0], deck);
  t.s.flush();
  expect(label(1)).toBe('0 returned\n2 kept');
  const zone = deck.zones.pop();
  t.g.onObjectLeaveZone(zone, deck);
  t.s.flush();
  expect(label(1)).toBe('2 returned\n0 kept');
  expect(label(2)).toBe('0 returned\n2 kept');
  expectNoOldControls();
});

test('a drop updates the totals without replacing the crest', () => {
  press('deal');
  const crest = t.s.find('dz:opening:seat1');
  const kept = t.hands.White.pop()!;
  t.shield(kept);
  kept.zones[0].data.FogColor = 'White';
  const returned = t.hands.White.pop()!;
  t.g.onObjectEnterZone(kept.zones[0], kept);
  t.g.onObjectDrop('White', returned);
  t.s.flush();
  expect(label(1)).toBe('1 returned\n1 kept');
  expect(crest.getGUID()).toBe(t.s.find('dz:opening:seat1').getGUID());
  rail();
  expect(label(1)).toBe('1 returned\n1 kept');
});

test("another player's withdrawal does not block the count", () => {
  press('deal');
  t.play.ring = [1, 10];
  const card = t.hands.White[0]!;
  card.held_by_color = 'White';
  t.g.onObjectPickUp('White', card);
  t.hands.White.shift();
  t.g.onObjectDrop('Red', t.hands.Red.pop()!);
  t.s.flush();
  expect(label(1)).toBe('0 returned\n2 kept');
  expect(label(2)).toBe('1 returned\n1 kept');
});

test('a reload hides old public totals before restoring private reports', () => {
  press('deal');
  const report = t.s.find('dz:opening:seat1:count');
  report.setInvisibleTo([]);
  t.s.modules().OpeningRail.restore();
  expect(report.data.Text.Text).toBe('');
  expect(Object.values(report.hidden as Data)).toContain('White');
  expect(report.isDestroyed()).toBe(true);
  rail();
  expect(label(1)).toBe('0 returned\n2 kept');
  expect(label(2)).toBe('0 returned\n2 kept');
});

test('a deferred hand event cannot restore counts during treachery', () => {
  press('deal');
  t.g.onObjectLeaveZone(t.left.zones[0], t.hands.White.pop()!);
  t.play.opening.index = 2;
  rail();
  t.s.flush();
  expectMissing('seat1:count');
  expectMissing('seat2:count');
  expect(t.s.find('dz:opening:seat1').data.Nickname).toBe('Deal to West');
  expect(t.s.find('dz:opening:seat2').data.Nickname).toBe('Deal to East');
  press('treachery');
  expectMissing('seat1:count');
  expectMissing('seat2:count');
});

test('a short deck warns only the person dealing, without counts', () => {
  t.g.Player.White.seated = true;
  const printed = capturePrints();
  t.play.opening.count = 5;
  press('deal');
  expect(printed.public).toBeUndefined();
  expect(printed.recipient).toBe('White');
  expect(printed.warning).toContain('too few cards');
  expect(printed.warning).not.toMatch(/\d/);
});

test('a short public deck suggests a traitor count that works', () => {
  medallion();
  const tile = t.s.find('dz:setup:coin');
  t.g.onObjectNumberTyped(tile, 'White', 5);
  const printed = capturePrints();
  press('deal', 'Red');
  expect(printed.public).toBeUndefined();
  expect(printed.recipient).toBe('Red');
  expect(printed.warning).toContain('8 cards');
  expect(printed.warning).toContain('Type 4 over the gold phase icon');
  expect(t.play.opening.count).toBe(5);
  expect(t.calls).toHaveLength(0);
  t.g.onObjectNumberTyped(tile, 'Red', 4);
  press('deal', 'Red');
  expect(handSizes()).toEqual([4, 4]);
});

test('a short deck after a single deal keeps counts private', () => {
  medallion();
  t.g.onObjectNumberTyped(t.s.find('dz:setup:coin'), 'White', 5);
  press('seat1');
  const printed = capturePrints();
  press('deal', 'Red');
  expect(printed.warning).toContain('finish by hand');
  expect(printed.warning).not.toMatch(/\d/);
  expect(handSizes()).toEqual([5, 0]);
});

test('an unused hand cannot change the short deck warning', () => {
  medallion();
  t.g.onObjectNumberTyped(t.s.find('dz:setup:coin'), 'White', 5);
  const printed = capturePrints();
  press('deal');
  const warning = printed.warning;
  printed.warning = undefined;
  t.hands.Green[0] = t.pile('dz:traitors', 1, 100);
  press('deal');
  expect(printed.warning).toBe(warning);
});

test('deal controls share the lower slot and a restore removes old controls', () => {
  const deal = t.s.find('dz:opening:deal');
  expect([deal.getPosition().x, deal.getPosition().z]).toEqual([0, -4.8]);
  expect(deal.data.Nickname).toBe('Deal 2 traitors each');
  expectTile(deal);
  const caption = t.s.find('dz:opening:deal:label');
  const reset = t.s.find('dz:opening:reset');
  expect(reset.data.ColorDiffuse.r).toBeLessThan(deal.data.ColorDiffuse.r);
  for (const key of ['reset', 'collect', 'delete', 'proceed', 'deal']) {
    for (const suffix of ['', ':label']) {
      t.g.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:opening:' + key + suffix } });
    }
  }
  t.s.modules().OpeningRail.restore();
  rail();
  expect(deal.isDestroyed()).toBe(true);
  expect(caption.isDestroyed()).toBe(true);
  expect(reset.isDestroyed()).toBe(true);
  expectRedoTile();
  expectTile(t.s.find('dz:opening:deal'));
  t.g.openingAction(deal, 'Red', false);
  t.s.flush();
  expect(t.calls).toHaveLength(0);
  expectNoOldControls();
  t.play.opening.index = 2;
  rail();
  expectMissing('deal');
  expectMissing('deal:label');
  expectRedoTile('Redo treachery');
  const control = t.s.find('dz:opening:treachery');
  expect([control.getPosition().x, control.getPosition().z]).toEqual([0, -4.8]);
  expectTile(control);
  expect(t.s.find('dz:opening:reset').data.ColorDiffuse.r).toBeLessThan(control.data.ColorDiffuse.r);
  expectNoOldControls();
});

test('selecting a group does not deal or reset', () => {
  const deal = t.s.find('dz:opening:deal');
  const reset = t.s.find('dz:opening:reset');
  const crest = t.s.find('dz:opening:seat1');
  for (const [first, last] of [
    [deal, crest],
    [crest, deal],
    [reset, crest],
    [crest, reset],
  ] as const) {
    expect(t.s.press(first, 'Red', last)).toBe(false);
    t.s.flush();
    expect(t.calls).toHaveLength(0);
    expect(t.left.isDestroyed() || t.right.isDestroyed()).toBe(false);
  }
});

test('forced drags return the control to its caption without acting', () => {
  for (const key of ['reset', 'deal']) {
    const tile = t.s.find('dz:opening:' + key);
    const original = vector(tile.getPosition());
    t.s.dropOn(tile, t.s.find('dz:opening:seat1'));
    expect(vector(tile.getPosition())).toEqual(original);
    expect(t.left.isDestroyed() || t.right.isDestroyed()).toBe(false);
    expect(t.calls).toHaveLength(0);
  }
});

test("the treachery tile deals each faction's starting hand once", () => {
  t.play.opening.index = 2;
  rail();
  for (let i = 0; i < 2; i += 1) {
    press('treachery', 'Red');
    expect(handSizes()).toEqual([2, 1]);
    expect(t.calls).toHaveLength(2);
  }
  expectMissing('treachery:label');
  const done = t.s.find('dz:opening:treachery');
  expect(done.interactable).toBeFalsy();
  expect(done.data.Text.Text).toBe('Starting hands dealt');
});

test('a treachery redo restores the deal tile after the last card', () => {
  t.showTreachery();
  rail();
  press('treachery', 'Green');
  expectMissing('treachery:label');
  expectRedoTile('Redo treachery');
  press('reset', 'Green');
  expect(t.play.opening.index).toBe(2);
  expect(t.traits()).toEqual([8, 2]);
  const deck = t.s.find('dz:supply:treachery');
  expect(deck.is_face_down).toBe(true);
  expect(deck.getQuantity()).toBe(3);
  expectTile(t.s.find('dz:opening:treachery'));
  expect(t.s.find('dz:opening:seat1').interactable).toBeTruthy();
  expect(t.s.find('dz:opening:seat2').interactable).toBeTruthy();
  press('seat1', 'Green', true);
  expect(t.calls).toHaveLength(2);
  press('seat1', 'Green');
  expect(t.calls).toHaveLength(3);
  press('treachery', 'Red');
  expect(t.calls).toEqual([
    [2, 'White'],
    [1, 'Red'],
    [2, 'White'],
    [1, 'Red'],
  ]);
});

test('a treachery redo reopens both deals when fate is present', () => {
  startTable(5, 4);
  t.showTreachery();
  rail();
  press('fate', 'Green');
  press('treachery');
  expectMissing('treachery:label');
  expectMissing('fate:label');
  expectRedoTile('Redo both decks');
  const hint = t.s.find('dz:opening:reset').data.Description as string;
  expect(hint).toContain('Treachery');
  expect(hint).toContain('Fate');
  press('reset', 'Red');
  for (const [key, size] of [
    ['treachery', 5],
    ['fate', 4],
  ] as const) {
    const deck = t.s.find('dz:supply:' + key);
    expect(deck.is_face_down).toBe(true);
    expect(deck.getQuantity()).toBe(size);
    expectTile(t.s.find('dz:opening:' + key), 8);
  }
  press('fate', 'Red');
  press('treachery', 'Red');
  const round = [
    [1, 'White'],
    [1, 'Red'],
    [2, 'White'],
    [1, 'Red'],
  ];
  expect(t.calls).toEqual([...round, ...round]);
});

test('a finished deal replaces the tile with plain text', () => {
  const deal = t.s.find('dz:opening:deal');
  const guide = t.s.find('dz:opening:guide').data.Text;
  const advance = t.s.find('dz:opening:advance').data.Text;
  expect([guide.fontSize, advance.fontSize]).toEqual([38, 38]);
  expect(guide.colorstate).toEqual(advance.colorstate);
  expect(t.s.find('dz:opening:deal:label').data.Text.fontSize).toBe(42);
  press('deal', 'Green');
  expect(deal.isDestroyed()).toBe(true);
  expectMissing('deal:label');
  const done = t.s.find('dz:opening:deal');
  expect(done.interactable).toBeFalsy();
  expect(done.button).toBeUndefined();
  expect(done.lines?.length ?? 0).toBe(0);
  expect(done.data.Text.Text).toBe('Traitors dealt');
  expect(done.data.Text.fontSize).toBe(34);
  const instructions = t.s.find('dz:opening:guide').data.Text.Text as string;
  expect(instructions).toContain('in your hand (F)');
  expect(instructions).toContain('drag them to the centre');
  press('deal', 'Red');
  expect(t.calls).toHaveLength(2);
});

test('there is no redo when a manual setup has no deck to reprint', () => {
  Object.assign(t.play.opening, { manualTraitors: true, traitors: 0, traitorSource: {} });
  rail();
  expectMissing('reset');
  expectMissing('reset:label');
});

test('instructions match manual deals, fate and extra steps', () => {
  const guide = () => t.s.find('dz:opening:guide').data.Text.Text as string;
  t.play.opening.manualTraitors = true;
  rail();
  expectMissing('deal');
  expect(guide()).toContain('by hand');
  expectRedoTile();
  press('reset', 'Red');
  expect(t.traits()).toEqual([8, 1]);
  expect(t.counts.shuffles).toBe(1);
  expectMissing('deal');
  expect(guide()).toContain('by hand');
  startTable(0, 4);
  t.showTreachery();
  rail();
  expectMissing('treachery');
  expectRedoTile('Redo Fate');
  expectTile(t.s.find('dz:opening:fate'));
  expect(guide()).toContain('Fate');
  press('fate');
  press('reset', 'Green');
  expect(t.s.find('dz:supply:fate').getQuantity()).toBe(4);
  expectTile(t.s.find('dz:opening:fate'));
  t.play.opening.steps[1] = { kind: 'instruction', text: 'Choose a leader.', ready: true };
  rail();
  expectMissing('fate:label');
  expectMissing('reset');
  expectMissing('reset:label');
  expect(guide()).toBe('Choose a leader.');
  expect(t.s.find('dz:opening:advance').data.Text.Text).toContain('when ready');
  t.s.modules().OpeningRail.show(t.play, undefined);
  expectMissing('advance');
  expectMissing('guide');
});

test('guests can deal leader skills beside traitors', () => {
  t.play.opening.skillBeside = true;
  t.pile('dz:supply:leaderSkills', 5, 15);
  rail();
  const [deal, skills] = [t.s.find('dz:opening:deal'), t.s.find('dz:opening:skills')];
  expect([deal.getPosition().x, skills.getPosition().x]).toEqual([-4.55, 4.55]);
  expect([deal.getPosition().z, skills.getPosition().z]).toEqual([-4.8, -4.8]);
  expect(skills.data.Nickname).toBe('Deal 2 skills each');
  expectTile(deal, 8);
  expectTile(skills, 8);
  expect(deal.getPosition().x + 4).toBeLessThan(skills.getPosition().x - 4);
  const guide = t.s.find('dz:opening:guide');
  for (const action of [deal, skills]) {
    expect(action.getPosition().z - 0.6).toBeGreaterThan(guide.getPosition().z);
  }
  press('skills', 'Green');
  expect(t.calls).toEqual([
    [2, 'White'],
    [2, 'Red'],
  ]);
  t.play.opening.index = 2;
  rail();
  expectMissing('skills');
  expectMissing('skills:label');
});

test('a flip waits for packing and a turn retries after a failure', () => {
  medallion();
  let packCalls: number | undefined;
  let packDone: (reason?: string) => void = () => undefined;
  t.s.modules().OpeningCards.pack = (_play: Data, done: (reason?: string) => void) => {
    packCalls = (packCalls ?? 0) + 1;
    packDone = done;
  };
  const medal = t.s.find('dz:setup:coin');
  expect(new Set(Object.keys(medal.menu))).toEqual(
    new Set(['Flip to continue', 'Turn to continue', 'Reset traitor deck'])
  );
  expect(medal.data.Description).not.toContain('Flip to deal');
  gesture(true, 'Green');
  t.s.flush();
  expect(packCalls).toBeUndefined();
  gesture(true, 'Red');
  t.s.flush();
  expect(t.play.opening.index).toBe(1);
  expect(packCalls).toBe(1);
  gesture(false);
  press('deal');
  const pile = t.s.find('dz:traitors');
  press('reset');
  resetTraitors();
  expect(pile.isDestroyed()).toBe(false);
  expect(packCalls).toBe(1);
  expect(t.calls).toHaveLength(0);
  packDone('Set the cards down first.');
  t.s.flush();
  expect(t.play.opening.index).toBe(1);
  gesture(false, 'Red');
  t.s.flush();
  expect(packCalls).toBe(2);
  packDone();
  packDone();
  t.s.flush();
  expect(t.play.opening.index).toBe(2);
  expect(t.calls).toHaveLength(0);
  expect(new Set(Object.keys(medal.menu))).toEqual(new Set(['Flip to continue', 'Turn to continue']));
  gesture(true);
  t.s.flush();
  expect(t.play.opening.index).toBe(3);
});

test('a turn waits for packing and a treachery turn continues', () => {
  medallion();
  let packDone: () => void = () => undefined;
  t.s.modules().OpeningCards.pack = (_play: Data, done: () => void) => {
    packDone = done;
  };
  gesture(false);
  t.s.flush();
  expect(t.play.opening.index).toBe(1);
  packDone();
  t.s.flush();
  expect(t.play.opening.index).toBe(2);
  gesture(false);
  t.s.flush();
  expect(t.play.opening.index).toBe(3);
});
