/* Ported from test-bid-bonus.py: an optional Harkonnen bonus against the ordered physical piles. */
import { afterEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createOrderTable } from './auctionOrder';
import type { OrderTable } from './auctionOrder';
import type { Data, FakeObject } from './fakeTable';

let o: OrderTable | undefined;
let bonusDeals = 0;
const faults = { wrongCard: false, misdirect: false, lost: false, stacked: false };

afterEach(() => {
  o?.t.s.uninstall();
  o = undefined;
});

function open({ size = 7, count = 3, fresh = false, handLimit = 8 } = {}) {
  o?.t.s.uninstall();
  o = createOrderTable();
  Object.assign(faults, { wrongCard: false, misdirect: false, lost: false, stacked: false });
  bonusDeals = 0;
  o.open(size, count, fresh);
  const { t } = o;
  t.play.auction.limits.White = handLimit;
  t.play.auction.powers = t.decks.prepare([
    { seat: 1, variant: { name: 'House Harkonnen' }, definition: { data: { rules: { handLimit: 8 } } } },
  ]).powers;
  const lot = o.at('current')!;
  lot.deal = (n: number, owner: string) => {
    expect([n, owner]).toEqual([1, 'White']);
    lot.setPosition([30, 2, 20]);
    t.receive(lot, owner);
  };
  const draw = o.at('treachery');
  if (draw) {
    draw.deal = (n: number, owner: string) => {
      expect([n, owner]).toEqual([1, 'White']);
      bonusDeals += 1;
      let piece: FakeObject = draw.type === 'Card' ? draw : draw.takeObject({ index: faults.wrongCard ? 1 : 0 });
      piece.setPosition([30, 2, 20]);
      if (faults.stacked) {
        const data = piece.getData() as Data;
        piece.destruct();
        piece = t.s.spawnObjectData({
          data: {
            Name: 'Deck',
            Transform: { posX: 30, posY: 2, posZ: 20 },
            ContainedObjects: [{ Name: 'CardCustom', GMNotes: 'dz:traitor' }, data],
          },
        });
      }
      if (!faults.lost) {
        t.receive(piece, faults.misdirect ? 'Red' : owner);
      }
    };
  }
  t.win('White', 3);
  return o;
}

function click(text = 'Take + bonus', frames?: number) {
  const { t } = o!;
  const face = t.s.find('dz:auction:face');
  const node = [...parseXml(face.xml).querySelectorAll('Text')].find((entry) => entry.textContent === text);
  expect(node, text).toBeDefined();
  t.g.bidChoice(t.g.Player.White, '-1', node!.getAttribute('id'));
  t.s.flush(frames);
}

test('the exact top card is the bonus and a no-sale returns at every deck boundary', () => {
  for (const size of [4, 5, 7]) {
    for (const fresh of [true, false]) {
      const { t, cards, order } = open({ size, fresh });
      click();
      expect(bonusDeals, `${size} ${fresh}`).toBe(1);
      const hand = t.hands.White!;
      expect(hand).toHaveLength(2);
      const actual = hand.map((c) => (fresh ? String(c.data.CardID) : c.getGUID()));
      expect(actual).toEqual([cards[0], cards[3]]);
      expect(order('current')).toEqual(cards.slice(1, 2));
      expect(order('waiting')).toEqual(cards.slice(2, 3));
      expect(order('treachery')).toEqual(cards.slice(4));
      o!.passBid();
      o!.passBid();
      expect(order('treachery')).toEqual([...cards.slice(1, 3), ...cards.slice(4)]);
      expect(t.play.auction.closed).toBe(t.play.phaseStep);
    }
  }
});

test('an ordinary take preserves the draw pile', () => {
  open();
  click('Take');
  expect(bonusDeals).toBe(0);
  o!.expectOffer(1, 3);
});

test('the bonus is received in a mixed native hand deck', () => {
  for (const fresh of [true, false]) {
    const { t, cards, order } = open({ fresh });
    faults.stacked = true;
    click();
    expect(bonusDeals).toBe(1);
    expect(t.hands.White![1]!.type).toBe('Deck');
    expect(order('current')).toEqual(cards.slice(1, 2));
    expect(order('treachery')).toEqual(cards.slice(4));
  }
});

test('a native deck can deal even when it cannot itself enter a hand', () => {
  const { t, cards, order, at } = open();
  at('treachery')!.use_hands = false;
  click();
  expect(bonusDeals).toBe(1);
  expect(t.hands.White).toHaveLength(2);
  expect(order('current')).toEqual(cards.slice(1, 2));
  expect(order('treachery')).toEqual(cards.slice(4));
});

test('a single card with hands disabled is not dealt as a bonus', () => {
  const { t, at } = open({ size: 4, count: 3 });
  at('treachery')!.use_hands = false;
  click();
  expect(bonusDeals).toBe(0);
  expect(t.hands.White).toHaveLength(0);
});

test('an existing copy in hand does not confirm a lost fresh draw', () => {
  const { t, cards, order } = open({ fresh: true });
  const old = t.card(30);
  old.getData().CardID = 100_004;
  t.receive(old, 'White');
  faults.lost = true;
  click();
  expect(bonusDeals).toBe(1);
  expect(order('waiting')).toEqual(cards.slice(1, 3));
  expect(t.play.auction.current).toBeFalsy();
});

test('a replacement draw pile during delivery never supplies a bonus', () => {
  const { t, cards, order, at, pack } = open();
  click(undefined, 1);
  at('treachery')!.setPosition([32, 2, 12]);
  pack('treachery', 4, 300_000);
  t.s.flush();
  expect(bonusDeals).toBe(0);
  expect(t.hands.White).toHaveLength(1);
  expect(order('waiting')).toEqual(cards.slice(1, 3));
  expect(order('treachery')).toEqual(['300001', '300002', '300003', '300004']);
});

test('no bonus with one slot left or an empty draw pile', () => {
  for (const [size, handLimit] of [
    [5, 1],
    [3, 8],
  ] as const) {
    const { t } = open({ size, handLimit });
    expect(t.s.find('dz:auction:face').xml).not.toContain('Take + bonus');
    click('Take');
    expect(bonusDeals).toBe(0);
    o!.expectOffer(1, 3);
  }
});

test('the last slot fills while the won card travels', () => {
  const { t } = open({ handLimit: 2 });
  click(undefined, 1);
  t.receive(t.card(30), 'White');
  t.s.flush();
  expect(bonusDeals).toBe(0);
  o!.expectOffer(1, 3);
});

test('reloading before or after dispatch never charges a second draw', () => {
  for (const frames of [2, 8]) {
    const { t, cards, order } = open();
    click(undefined, frames);
    t.reload();
    expect(bonusDeals, `${frames} frames`).toBe(1);
    expect(t.hands.White).toHaveLength(2);
    expect(order('current')).toEqual(cards.slice(1, 2));
  }
});

test('a bad delivery keeps the waiting pile undisturbed', () => {
  for (const error of ['wrongCard', 'misdirect', 'lost'] as const) {
    const { t, cards, order } = open();
    faults[error] = true;
    click();
    expect(bonusDeals, error).toBe(1);
    expect(order('waiting')).toEqual(cards.slice(1, 3));
    expect(t.decks.dealing()).toBeFalsy();
    expect(t.play.auction.current).toBeFalsy();
  }
});

test('a reordered draw pile rejects the bonus before any card moves', () => {
  const { t, cards, order, at } = open();
  const members = at('treachery')!.getData().ContainedObjects as Data[];
  [members[0], members[1]] = [members[1]!, members[0]!];
  click();
  expect(t.hands.White).toHaveLength(0);
  expect(order('current')).toEqual(cards.slice(0, 1));
});
