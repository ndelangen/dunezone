/* Ported from test-bid-board.py: the centre bidder and the hand counts beside the reserve slot. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable, parseXml } from './auction';
import type { AuctionTable } from './auction';
import { createOrderTable } from './auctionOrder';
import type { OrderTable } from './auctionOrder';
import type { FakeObject } from './fakeTable';

let t: AuctionTable;
let activeColor: string | null;

beforeEach(() => {
  t = createAuctionTable();
  activeColor = heldLabel(1)!.getAttribute('color');
});

afterEach(() => {
  t.s.uninstall();
});

const anchor = () => t.s.find('dz:bay:tray:reserve');

function heldLabel(seat: number) {
  return [...parseXml(anchor().xml).querySelectorAll('Text')].find(
    (node) => node.getAttribute('id') === `bidHeld${seat}`
  );
}

function expectHand(seat: number, count: number, inactive = false) {
  const label = heldLabel(seat)!;
  expect(label.textContent).toBe(String(count));
  expect(label.getAttribute('color') !== activeColor).toBe(inactive);
}

function labels() {
  return [...parseXml(t.s.find('dz:auction:face').xml).querySelectorAll('Text')];
}

function words() {
  return labels()
    .map((label) => label.textContent)
    .filter(Boolean);
}

function button(text: string) {
  const label = labels().find((entry) => entry.textContent === text);
  expect(label, text).toBeDefined();
  expect(label!.getAttribute('onClick')).toBe('Global/bidChoice');
  return label!.getAttribute('id');
}

function click(text: string, player = 'White') {
  t.g.bidChoice(t.g.Player[player], '-1', button(text));
  t.s.flush();
}

function expectBidTargets(...expected: string[]) {
  const root = parseXml(t.s.find('dz:auction:face').xml).querySelector('root')!;
  let artwork = false;
  const targets: Record<string, string> = {};
  for (const node of root.children) {
    if (node.tagName === 'Image' && (node.getAttribute('image') ?? '').startsWith('dzBid')) {
      expect(node.getAttribute('raycastTarget')).toBe('false');
      artwork = true;
    } else if (node.tagName === 'Text' && artwork) {
      expect(node.getAttribute('color'), node.textContent ?? '').toMatch(/^#[0-9a-fA-F]{6}00$/);
      if (node.getAttribute('onClick') === 'Global/bidChoice') {
        expect(node.getAttribute('raycastTarget')).toBe('true');
        expect(node.getAttribute('id')).toBeTruthy();
        targets[node.textContent ?? ''] = node.getAttribute('id')!;
      }
      artwork = false;
    }
  }
  expect(Object.keys(targets)).toEqual(expect.arrayContaining(expected));
  expect(new Set(Object.values(targets)).size).toBe(Object.keys(targets).length);
}

function stageDraw(): OrderTable {
  const o = createOrderTable(t);
  o.pack('treachery', 6, 100_000);
  t.decks.phase(t.play);
  t.s.flush();
  expect(words()).toContain('Lay out cards');
  expect(o.at('current')).toBeUndefined();
  return o;
}

function expectOneLot(o: OrderTable, mode = 'Auto') {
  expect(words()).toContain(mode);
  expect(words()).toContain('1');
  click('Lay out cards');
  expect(o.at('treachery')!.getQuantity()).toBe(5);
  expect(o.at('waiting')).toBeUndefined();
  expect(o.at('current')!.getGUID()).toBe('100001');
  click('Start bidding');
}

test('artwork hides the native text but keeps the click targets', () => {
  expectBidTargets('Bid', '+', 'Pass', 'Options');
  click('+');
  expectBidTargets('1', '-', '+', 'Confirm', 'Options');
  click('Confirm');
  click('Pass', 'Red');
  expectBidTargets('Pay', 'Take', 'Options');
});

test('a guest can override the count and auto checks the available hands again', () => {
  const o = stageDraw();
  click('+', 'Red');
  expect(words()).toContain('Cards');
  expect(t.play.auction.count).toBe(3);
  click('-');
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush();
  expect(t.play.auction.count).toBe(2);
  const stale = button('Lay out cards');
  click('Auto');
  t.g.bidChoice(t.g.Player.White, '-1', stale);
  t.s.flush();
  expect(o.at('current')).toBeUndefined();
  expectOneLot(o);
});

test('helpers edit for the active faction and deal to the winner', () => {
  const stale = button('Pass');
  expect(t.setBid('Red', 3)).toBe(true);
  t.g.bidChoice(t.g.Player.White, '-1', stale);
  expect(t.play.bidder.turn).toBe(1);
  click('+', 'Red');
  click('-', 'Red');
  click('Confirm', 'Red');
  expect(t.play.bidder.turn).toBe(2);
  expect(t.play.bidder.offers['1']).toBe(3);
  click('+', 'White');
  click('Confirm', 'White');
  expect(t.play.bidder.offers['2']).toBe(4);
  expect(t.play.auction.history[0].events[0].seat).toBe(1);
  expect(words()).toContain('4');
  expect(words()).toContain('Blue');
  click('Pass', 'Red');
  expect(t.play.bidder.high).toBe(2);
  click('Take', 'White');
  expect(t.calls).toHaveLength(1);
  expectHand(1, 0);
  expectHand(2, 1);
  expect(t.hands.Red![0]!.getGUID()).toBe(t.lot.getGUID());
});

test('only the player who opened the amount dialog can submit it', () => {
  let enter: ((text: string, color: string) => void) | undefined;
  t.g.Player.Red.showInputDialog = (_title: string, _value: string, callback: typeof enter) => {
    enter = callback;
  };
  expect(t.bidClick('Bid', 'Red')).toBe(true);
  expect(enter).toBeDefined();
  enter!('5', 'White');
  expect(t.play.bidder.amount).toBe(0);
  enter!('5', 'Red');
  expect(t.play.bidder.amount).toBe(5);
  expect(t.play.bidder.high).toBe(1);
});

test('only treachery counts and the peeker are public', () => {
  t.receive(t.card(30, 'dz:traitor'), 'Red');
  t.receive(t.card(30), 'Red');
  t.lot.setName('Secret face');
  t.s.flush();
  t.g.onObjectPeek(t.lot, 'White');
  expectHand(1, 0);
  expectHand(2, 1);
  expect(Object.values(t.play.auction.history[0].peeks)).toEqual([1]);
  expect(anchor().xml).not.toContain('Secret face');
  expect(words()).not.toContain('Secret face');
  expect(words()).not.toContain(t.lot.getGUID());
  t.receive(t.card(30), 'Red');
  t.receive(t.card(30), 'Red');
  t.s.flush();
  expectHand(2, 3, true);
  t.play.phases[0].id = 'battle';
  t.decks.phase(t.play);
  expect(anchor().xml).toBeFalsy();
});

test('private plan edits leave the public hand count unchanged', () => {
  const weapon = t.card(30, 'dz:treachery');
  weapon.setName('Secret weapon');
  t.receive(weapon, 'White');
  t.s.flush();
  const before = words();
  expectHand(1, 1);
  /* TTS can still report the card in hand on the frame it reaches the wheel. */
  t.play.plans = {
    White: [
      { kind: 'card', guid: weapon.getGUID() },
      { kind: 'card', guid: t.card(30, 'dz:supply:fate').getGUID() },
    ],
  };
  t.decks.handChange({ type: 'Hand' }, weapon, t.play);
  t.s.flush();
  expect(words()).toEqual(before);
  expectHand(1, 1);
  t.hands.White!.pop();
  t.decks.handChange({ type: 'Hand' }, weapon, t.play);
  t.s.flush();
  expect(words()).toEqual(before);
  expectHand(1, 1);
  expect(anchor().xml).not.toContain('Secret weapon');
  expect(words()).not.toContain(weapon.getGUID());
});

test('dragging a card out of a full hand does not open a slot', () => {
  const hand = t.s.spawnObjectData({ data: { Name: 'HandTrigger', FogColor: 'White' } });
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush();
  const weapon = t.hands.White!.pop()!;
  weapon.held_by_color = 'White';
  t.g.onObjectLeaveZone(hand, weapon);
  t.s.flush();
  expectHand(1, 2, true);
});

test('a lifted plan card counts until its public drop', () => {
  const weapon = t.card(30);
  t.play.plans = { White: [{ kind: 'card', guid: weapon.getGUID() }] };
  t.receive(t.card(30), 'White');
  t.s.flush();
  weapon.held_by_color = 'White';
  t.g.onObjectPickUp('White', weapon);
  expect(t.play.plans.White).toBeUndefined();
  t.g.onObjectPeek(t.lot, 'Red');
  t.s.flush();
  expect(Object.values(t.play.auction.history[0].peeks)).toEqual([2]);
  expectHand(1, 2, true);
  weapon.held_by_color = undefined;
  t.g.onObjectDrop('White', weapon);
  t.s.flush();
  expectHand(1, 1);
});

test('a private plan fills the last slot and skips the bidder', () => {
  const o = stageDraw();
  t.play.plans = { White: [{ kind: 'card', guid: t.card(30).getGUID() }] };
  t.receive(t.card(30), 'White');
  t.s.flush();
  expectHand(1, 2, true);
  expectOneLot(o);
  expect(t.play.bidder.turn).toBe(2);
});

test('a failed return from the wheel releases the slot', () => {
  t.enableClock();
  const weapon: FakeObject = t.card(30);
  t.play.plans = { White: [{ kind: 'card', guid: weapon.getGUID() }] };
  t.receive(t.card(30), 'White');
  t.g.Player.White.getHandTransform = () => ({ position: { x: 28, y: 1, z: 2 }, rotation: { y: 0 } });
  t.s.flush();
  t.g.onObjectNumberTyped(weapon, 'White', 1);
  expect(t.play.handDrops[weapon.getGUID()]).toBeDefined();
  t.g.onObjectPeek(t.lot, 'Red');
  t.s.flush(15);
  expectHand(1, 2, true);
  t.s.flush();
  expect(t.play.handDrops).toBeUndefined();
  expectHand(1, 1);
});

test('a card dropped after bidding is not carried into the next auction', () => {
  const weapon = t.card(30);
  t.play.plans = { White: [{ kind: 'card', guid: weapon.getGUID() }] };
  weapon.held_by_color = 'White';
  t.g.onObjectPickUp('White', weapon);
  t.play.phases[0].id = 'battle';
  t.decks.phase(t.play);
  weapon.held_by_color = undefined;
  t.g.onObjectDrop('White', weapon);
  t.play.phases[0].id = 'bidding';
  t.receive(t.card(30), 'White');
  t.s.flush();
  expectHand(1, 1);
});

test('take checks the private plan again after winning', () => {
  t.win('White');
  t.receive(t.card(30), 'White');
  t.s.flush();
  t.play.plans = { White: [{ kind: 'card', guid: t.card(30).getGUID() }] };
  const before = t.s.messages.private.length;
  click('Take');
  expect(t.calls).toHaveLength(0);
  expect(t.s.messages.private.slice(before).at(-1)).toEqual({
    message: 'Check the winning hand before taking the card.',
    color: 'White',
  });
});

test("a standing price does not hide the bidder's status", () => {
  t.spiceCases(9);
  t.reload();
  click('+');
  click('Confirm');
  const crest = t.s.find('dz:faction:1');
  t.s.flip(crest);
  expect(crest.is_face_down).toBe(true);
  expectHand(1, 0, true);
  expect(words()).toEqual(expect.arrayContaining(['Amber', '1']));
  t.s.flip(crest);
  expectHand(1, 0);
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush();
  expect(crest.is_face_down).toBe(true);
  expectHand(1, 2, true);
  expect(words()).toEqual(expect.arrayContaining(['Amber', '1']));
});

test('guests can use fewer lots and disable the clock', () => {
  const o = stageDraw();
  expect(words()).toContain('2');
  expect(t.bidOption('Unlimited', 'Red')).toBe(true);
  expect(t.bidOption('One fewer', 'Red')).toBe(true);
  expectOneLot(o, 'Auto -1');
  expect(words()).not.toContain('No timer');
  expect(t.play.auction.untimed).toBe(true);
  const current = t.play.bidder.turn;
  expect(current).toBeDefined();
  t.reload();
  expect(words()).not.toContain('No timer');
  expect(t.play.auction.untimed).toBe(true);
  t.decks.tick(t.play, 35);
  expect(t.play.bidder.turn).toBe(current);
  expect(t.bidOption('30 seconds')).toBe(true);
  expect(t.play.auction.untimed).toBeFalsy();
  expect(t.bidOption('Auto')).toBe(true);
  expect(words()).not.toContain('30s');
  expect(words()).not.toContain('No timer');
  expect(t.s.find('dz:auction:timer1').getPosition().y).toBe(t.s.find('dz:auction:clock').getPosition().y);
  expect(t.play.auction.fewer).toBeUndefined();
  expect(t.play.auction.count).toBeUndefined();
});

test('the manual picker keeps hand counts and starts the selected faction', () => {
  click('+');
  expect(t.bidOption('Manual')).toBe(true);
  expectHand(1, 0);
  expect(anchor().xml).toContain('Global/bidHistory');
  expect(t.play.bidder).toBeUndefined();
  expect(words()).toContain('Start bid at');
  for (const label of ['+', 'Confirm', 'Pass', 'Lay out cards', 'Start bidding']) {
    expect(t.bidButton(label), label).toBeUndefined();
  }
  expect(t.clickOpener('Blue', 'Red')).toBe(true);
  expect([t.play.bidder.turn, t.play.bidder.amount]).toEqual([2, 0]);
  click('+', 'Red');
  click('Confirm', 'Red');
  click('Pass', 'White');
  expect(words()).toContain('Pay');
  expect(words()).not.toContain('Take');
  expectHand(2, 0);
});
