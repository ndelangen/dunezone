/* Ported from test-bid-refill.py: a short auction draw refills only from the public treachery discards. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createOrderTable } from './auctionOrder';
import type { OrderTable } from './auctionOrder';
import type { Data, FakeObject } from './fakeTable';

type Refill = OrderTable & { spent: FakeObject; draw?: FakeObject; shuffles: () => number };
let o: OrderTable | undefined;

afterEach(() => {
  o?.t.s.uninstall();
  o = undefined;
});

function prepare({ draw = 2, spent = 4, count = 4, fresh = false } = {}): Refill {
  o?.t.s.uninstall();
  o = createOrderTable();
  const { t } = o;
  o.flags.fresh = fresh;
  const drawPile = draw ? o.pack('treachery', draw, 100_000) : undefined;
  const spentPile = o.pack('spent', spent, 300_000);
  o.pack('reserve', 2, 200_000);
  t.play.auction.count = count;
  spentPile.setRotation([0, 180, 0]);
  let shuffles = 0;
  spentPile.shuffle = () => {
    expect(spentPile.type).toBe('Deck');
    shuffles += 1;
    const cards = spentPile.data.ContainedObjects as Data[];
    const ids = spentPile.data.DeckIDs as number[];
    [cards[0], cards[cards.length - 1]] = [cards.at(-1)!, cards[0]!];
    [ids[0], ids[ids.length - 1]] = [ids.at(-1)!, ids[0]!];
  };
  const discards = Array.from({ length: spent }, (_, i) => String(300_001 + i));
  [discards[0], discards[discards.length - 1]] = [discards.at(-1)!, discards[0]!];
  o.cards = [...Array.from({ length: draw }, (_, i) => String(100_001 + i)), ...discards];
  return Object.assign(o, { spent: spentPile, draw: drawPile, shuffles: () => shuffles });
}

function deal(frames?: number) {
  o!.t.decks.phase(o!.t.play);
  o!.t.dealLots(frames);
}

test('a refill keeps the original top and a no-sale returns the exact order', () => {
  for (const [draw, spent, count] of [
    [2, 5, 4],
    [0, 6, 4],
    [1, 4, 3],
    [2, 1, 3],
    [1, 1, 2],
    [0, 1, 2],
    [1, 2, 8],
  ] as const) {
    for (const fresh of [false, true]) {
      const r = prepare({ draw, spent, count, fresh });
      deal();
      const label = `${draw} ${spent} ${count} ${fresh}`;
      expect(r.shuffles(), label).toBe(Number(spent > 1));
      expect(r.at('spent'), label).toBeUndefined();
      r.expectOffer(0, Math.min(count, draw + spent));
      r.passBid();
      r.passBid();
      r.expectReturned();
    }
  }
});

test('a reload before or after the merge does not repeat the shuffle or the merge', () => {
  for (const frames of [2, 8]) {
    const r = prepare();
    deal(frames);
    expect(r.t.decks.dealing()).toBeTruthy();
    r.t.reload();
    expect(r.shuffles()).toBe(1);
    expect(r.t.play.auction.refill).toBeFalsy();
    r.startPrepared();
    r.expectOffer(0, 4);
  }
});

test('a reload waits for both piles, then for the merged draw', () => {
  for (const [frames, slot] of [
    [2, 'spent'],
    [2, 'treachery'],
    [8, 'treachery'],
  ] as const) {
    const r = prepare();
    const { t } = r;
    deal(frames);
    const unsteady = r.at(slot)!;
    unsteady.spawning = true;
    unsteady.resting = true;
    const previousHandler = t.g.onChat;
    t.reload(() => {
      expect(t.g.onChat).toBe(previousHandler);
      const size = unsteady.getQuantity();
      t.s.wait(() => {
        expect(unsteady.isDestroyed()).toBe(false);
        expect(unsteady.getQuantity()).toBe(size);
        unsteady.spawning = false;
        unsteady.resting = false;
      }, 12);
      t.s.wait(() => {
        expect(t.play.auction.refill).toBeTruthy();
        expect(unsteady.isDestroyed()).toBe(false);
        expect(unsteady.getQuantity()).toBe(size);
        unsteady.resting = true;
      }, 24);
    });
    expect(r.shuffles(), `${frames} ${slot}`).toBe(1);
    expect(t.play.auction.refill).toBeFalsy();
    r.startPrepared();
    r.expectOffer(0, 4);
  }
});

test('unsettled piles release the bidder without merging or dealing', () => {
  for (const frames of [2, 8]) {
    const r = prepare();
    deal(frames);
    r.at('treachery')!.resting = false;
    r.t.s.flush(70);
    expect(r.t.decks.dealing()).toBeFalsy();
    expect(r.t.play.auction.refill).toBeFalsy();
    expect(r.at('current')).toBeUndefined();
    expect(r.order('treachery')).toEqual(frames === 2 ? r.cards.slice(0, 2) : r.cards);
  }
});

test('unrelated or ambiguous cards never refill', () => {
  const changes: Record<string, (r: Refill) => void> = {
    'a traitor among the discards': (r) => {
      r.spent.data.ContainedObjects[1].GMNotes = 'dz:traitor';
    },
    'a traitor in the draw': (r) => {
      r.draw!.data.ContainedObjects[1].GMNotes = 'dz:traitor';
    },
    'a face-up draw': (r) => r.draw!.setRotation([0, 180, 0]),
    'held discards': (r) => {
      r.spent.held_by_color = 'White';
    },
    'locked discards': (r) => r.spent.setLock(true),
    'moving discards': (r) => {
      r.spent.resting = false;
    },
    'discards in a hand': (r) => {
      r.spent.zones = [{ type: 'Hand' }];
    },
    'two discard piles': (r) => r.pack('spent', 2, 400_000),
  };
  for (const [name, change] of Object.entries(changes)) {
    const r = prepare();
    change(r);
    deal();
    expect(r.shuffles(), name).toBe(0);
    expect(r.spent.is_face_down, name).toBeFalsy();
    expect(r.at('current'), name).toBeUndefined();
    expect(r.t.decks.dealing(), name).toBeFalsy();
  }
});

test('a changed draw during the shuffle stops without merging', () => {
  const r = prepare();
  deal(1);
  const cards = r.draw!.data.ContainedObjects as Data[];
  [cards[0], cards[1]] = [cards[1]!, cards[0]!];
  r.t.s.flush();
  expect(r.t.decks.dealing()).toBeFalsy();
  expect(r.at('current')).toBeUndefined();
  expect(r.order('treachery')).toEqual(['100002', '100001']);
  expect(r.order('spent')).toEqual(r.cards.slice(2));
});

test('an anonymous card cannot replace a different face during the shuffle', () => {
  const r = prepare({ fresh: true });
  deal(1);
  const cards = r.spent.data.ContainedObjects as Data[];
  cards[1]!.CardID = cards[0]!.CardID;
  r.spent.data.DeckIDs[1] = cards[1]!.CardID;
  r.t.s.flush();
  expect(r.t.decks.dealing()).toBeFalsy();
  expect(r.at('current')).toBeUndefined();
  expect(r.order('treachery')).toEqual(['100001', '100002']);
  expect(r.spent.getQuantity()).toBe(4);
});

test('only new member GUIDs can be matched by face', () => {
  for (const fresh of [false, true]) {
    const r = prepare({ fresh });
    deal(1);
    r.spent.data.ContainedObjects[0].GUID = 'beef11';
    r.t.s.flush();
    if (fresh) {
      r.startPrepared();
      r.expectOffer(0, 4);
    } else {
      expect(r.at('current')).toBeUndefined();
      expect(r.order('treachery')).toEqual(['100001', '100002']);
    }
  }
});

test('the refill stops if the setup or the mode changes before the merge', () => {
  const changes: Record<string, (r: Refill) => void> = {
    'no cards counted': (r) => {
      r.t.play.auction.count = 0;
    },
    'another step': (r) => {
      r.t.play.phaseStep = 1;
    },
    'the queue': (r) => {
      r.t.play.queue = true;
    },
    'discards moved away': (r) => r.spent.setPosition([30, 2, 20]),
    'a locked draw': (r) => r.draw!.setLock(true),
    'a card already offered': (r) => r.pack('current', 1, 200_000),
  };
  for (const [name, change] of Object.entries(changes)) {
    const r = prepare();
    deal(1);
    change(r);
    r.t.s.flush();
    expect(r.t.decks.dealing(), name).toBeFalsy();
    expect(r.t.play.auction.refill, name).toBeUndefined();
    expect(r.order('treachery'), name).toEqual(['100001', '100002']);
    expect(r.spent.getQuantity(), name).toBe(4);
  }
});

test('manual bidding and a full draw do not touch the discards', () => {
  for (const count of [0, 2]) {
    const r = prepare({ count });
    deal();
    expect(r.shuffles()).toBe(0);
    expect(r.spent.is_face_down).toBeFalsy();
    if (count) {
      expect(r.order('current')).toEqual(['100001']);
    } else {
      expect(r.at('current')).toBeUndefined();
    }
  }
});
