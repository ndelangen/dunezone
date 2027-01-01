/* Ported from test-auction-order.py: each treachery card through a deal, successive offers and a no-sale return. */
import { afterEach, describe, expect, test } from 'vite-plus/test';

import { createAuctionTable } from './auction';
import { createOrderTable } from './auctionOrder';
import type { Cut, OrderTable } from './auctionOrder';
import type { Data, FakeObject } from './fakeTable';

const tables: { s: { uninstall: () => void } }[] = [];

/* Each subtest in the Python suite started a new table; so does each case here. */
function table() {
  for (const old of tables.splice(0)) {
    old.s.uninstall();
  }
  const o = createOrderTable();
  tables.push(o.t);
  return o;
}

afterEach(() => {
  for (const old of tables.splice(0)) {
    old.s.uninstall();
  }
});

function passTwice(o: OrderTable) {
  o.passBid();
  o.passBid();
}

describe.each<Cut>(['normal', 'reversed'])('with a %s cut', (cut) => {
  test('every lot follows the original draw order', () => {
    const o = table();
    o.open(8, 4, false, cut);
    for (let index = 1; index < 4; index += 1) {
      o.takeLot();
      o.expectOffer(index, 4);
    }
  });
});

test('prepared cards wait for a player to start, even after a reload', () => {
  const o = table();
  const { t } = o;
  o.prepare(8, 4);
  t.dealLots(240);
  expect(t.play.auction.prepared).toBe(t.play.phaseStep);
  t.reload();
  t.decks.tick(t.play, 30);
  t.decks.tick(t.play, 30);
  t.s.flush();
  expect(t.bidButton('Pass')).toBeUndefined();
  expect(t.bidButton('Lay out cards')).toBeUndefined();
  expect(o.order('current')).toEqual(o.cards.slice(0, 1));
  expect(o.order('waiting')).toEqual(o.cards.slice(1, 4));
  expect(o.order('treachery')).toEqual(o.cards.slice(4));
  const stale = t.bidButton('Start bidding');
  o.startPrepared('Red');
  o.expectOffer(0, 4);
  expect(t.play.bidder.seconds).toBe(30);
  t.decks.tick(t.play, 7);
  t.decks.choose(t.play, 'White', stale);
  t.s.flush();
  expect(t.play.bidder.seconds).toBe(23);
  o.expectOffer(0, 4);
});

test('start rejects a replacement first card', () => {
  const o = table();
  const { t } = o;
  o.prepare(8, 4);
  t.dealLots(240);
  const initial = o.at('current')!;
  initial.setPosition([30, 2, 20]);
  const other = o.pack('current', 1, 400_000);
  expect(t.bidClick('Start bidding', 'White')).toBe(true);
  expect(t.play.auction.prepared).toBe(t.play.phaseStep);
  expect(t.play.bidder.lot).toBe(initial.getGUID());
  expect(t.bidButton('Pass')).toBeUndefined();
  other.setPosition([33, 2, 20]);
  initial.setPosition([-19.03, 1, 0]);
  o.startPrepared();
  o.expectOffer(0, 4);
});

test('a prepared card stays bound through drops and a reload', () => {
  const o = table();
  const { t } = o;
  o.prepare(8, 4);
  t.dealLots(240);
  const first = o.at('current')!;
  first.setPosition([30, 2, 20]);
  t.decks.drop(first, t.play, 'White');
  t.s.flush();
  expect(o.at('current')).toBeUndefined();
  expect(t.bidButton('Lay out cards')).toBeUndefined();
  const other = o.pack('current', 1, 400_000);
  t.decks.drop(other, t.play, 'White');
  t.s.flush();
  for (const reload of [false, true]) {
    if (reload) {
      t.reload();
    }
    expect(t.bidClick('Start bidding', 'White')).toBe(true);
    expect(t.play.auction.prepared).toBe(t.play.phaseStep);
    expect(t.play.bidder.lot).toBe(o.cards[0]);
    expect(t.play.auction.order.current.guid).toBe(o.cards[0]);
    expect(o.order('waiting')).toEqual(o.cards.slice(1, 4));
  }
  other.setPosition([33, 2, 20]);
  t.decks.drop(other, t.play, 'White');
  first.setPosition([-19.03, 1, 0]);
  t.decks.drop(first, t.play, 'White');
  t.s.flush();
  o.startPrepared();
  passTwice(o);
  o.expectReturned();
});

test('the prepared opener follows eligibility without recording passes', () => {
  const o = table();
  const { t } = o;
  o.prepare(8, 4);
  t.dealLots(240);
  t.spiceCases(9);
  expect(t.play.bidder.turn).toBe(2);
  const red = t.s.find('dz:faction:2');
  const white = t.s.find('dz:faction:1');
  const entries = (t.play.auction.history ?? []).length;
  t.s.rotate(red, 0, true, 'Red');
  expect(t.play.bidder.turn).toBe(1);
  expect(t.play.bidder.opener).toBe(1);
  expect(t.s.find('dz:auction:face').xml).toContain('Start bid at');
  t.s.flip(white);
  expect(t.play.bidder.turn).toBeFalsy();
  expect(t.play.bidder.opener).toBeFalsy();
  expect(t.s.find('dz:auction:face').xml).toContain('Waiting for players');
  expect(t.bidButton('Start bidding')).toBeUndefined();
  expect(t.bidButton('Lay out cards')).toBeUndefined();
  expect(t.play.auction.closed).toBeFalsy();
  expect(t.play.bidder.unsold).toBeFalsy();
  expect((t.play.auction.history ?? []).length).toBe(entries);
  t.reload();
  o.expectOffer(0, 4);
  expect(t.s.find('dz:auction:face').xml).toContain('Waiting for players');
  t.s.rotate(red, 0, true, 'Red');
  t.s.flip(white);
  expect(t.play.bidder.opener).toBe(2);
  expect(t.play.bidder.turn).toBe(2);
  expect(Object.keys(t.play.bidder.passed ?? {})).toHaveLength(0);
  expect((t.play.auction.history ?? []).length).toBe(entries);
  o.startPrepared();
  const history = t.play.auction.history;
  expect(history).toHaveLength(entries + 1);
  expect(history.at(-1).opener).toBe(t.play.bidder.turn);
  expect(Object.keys(history.at(-1).events ?? {})).toHaveLength(0);
  passTwice(o);
  o.expectReturned();
});

test.each<[number, number | undefined]>([
  [1, 1],
  [2, 1],
  [6, 1],
  [2, 2],
  [3, 2],
  [6, undefined],
  [6, 3],
  [6, 5],
  [6, 6],
])('two passes return the lot above the waiting cards and the draw (%i cards, %s lots)', (size, count) => {
  const o = table();
  o.open(size, count);
  o.passBid();
  o.expectOffer(0, count ?? 2);
  o.passBid();
  o.expectReturned();
});

test('the last challenger fills their hand during a raise', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  if (t.play.bidder.turn === 2) {
    t.finishBid('Red');
  }
  expect(t.setBid('White', 4)).toBe(true);
  expect(t.play.bidder.high).toBe(1);
  expect(t.play.bidder.passed?.['2']).toBeFalsy();
  for (let i = 1; i <= 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  const bid = t.play.bidder;
  expect(bid.turn).toBeUndefined();
  expect([bid.high, bid.amount, bid.offers['1']]).toEqual([1, 4, 4]);
  expect(bid.passed?.['2']).toBeFalsy();
  o.expectOffer(0, 4);
});

test('a solo bidder can still edit their price', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  for (let i = 1; i <= 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  expect(t.setBid('White', 4)).toBe(true);
  t.decks.tick(t.play, 5);
  expect(t.setBid('White', 6)).toBe(true);
  const bid = t.play.bidder;
  expect([bid.turn, bid.amount, bid.seconds]).toEqual([1, 6, 25]);
});

test('the last available slot sells and the rest return in draw order', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  t.receive(t.card(30), 'White');
  for (let i = 1; i <= 3; i += 1) {
    t.receive(t.card(30), 'Red');
  }
  t.s.flush();
  const lot = o.at('current')!;
  lot.deal = (count: number, color: string) => {
    expect([count, color]).toEqual([1, 'White']);
    lot.setPosition([30, 2, 20]);
    t.receive(lot, color);
  };
  t.win('White');
  expect(t.finishBid('White')).toBe(true);
  expect(t.hands.White![1]!.getGUID()).toBe(o.cards[0]);
  o.expectReturned(1);
});

test('a voluntary opt-out allows rejoining the next lot', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  t.spiceCases(9);
  t.win('White');
  const white = t.s.find('dz:faction:1');
  const red = t.s.find('dz:faction:2');
  white.is_face_down = true;
  red.is_face_down = true;
  o.takeLot();
  expect(t.play.bidder.turn).toBeFalsy();
  expect(t.play.bidder.unsold).toBeFalsy();
  t.decks.rotate(red, 0, 180, t.play, 0, 0, 'Red');
  expect(t.play.bidder.turn).toBe(2);
  o.expectOffer(1, 4);
});

test('new cards without GUIDs keep their order across a cut and return', () => {
  const o = table();
  o.open(8, 4, true, 'reversed');
  passTwice(o);
  o.expectReturned();
});

test('a consumed queue can still appear beside the merged deck', () => {
  const o = table();
  o.open(45, 6, true);
  const draw = o.at('treachery')!;
  const put = draw.putObject;
  let callsToPut = 0;
  draw.putObject = (piece: FakeObject) => {
    callsToPut += 1;
    const merged = put(piece);
    if (callsToPut === 1) {
      const lingering = o.pack('treachery', 5, 400_000);
      o.t.s.wait(() => lingering.destruct(), 8);
    }
    return merged;
  };
  passTwice(o);
  expect(callsToPut).toBe(2);
  o.expectReturned();
});

test('an earlier lot stays out of the deck after a reload', () => {
  const o = table();
  o.open(8, 4);
  o.takeLot();
  o.t.reload();
  o.expectOffer(1, 4);
  passTwice(o);
  o.expectReturned(1);
});

describe.each<[number, number, boolean]>([
  [4, 8, false],
  [4, 8, true],
  [4, 36, false],
  [4, 36, true],
  [2, 36, false],
  [2, 36, true],
  [1, 8, false],
  [1, 8, true],
])('a reload during the deal (%i lots, frame %i, fresh %s)', (count, frames, fresh) => {
  test('preserves the offer and the return order', () => {
    const o = table();
    o.prepare(9, count, fresh);
    o.t.dealLots(frames);
    o.reloadFlight();
    o.startPrepared();
    o.expectOffer(0, count);
    passTwice(o);
    o.expectReturned();
  });
});

test('an all-pass during inspection returns the lot only after release', () => {
  const o = table();
  const { t } = o;
  o.open(9, 4);
  const lot = o.at('current')!;
  lot.held_by_color = 'Red';
  lot.resting = false;
  lot.setPosition([30, 2, 20]);
  t.decks.tick(t.play, 30);
  t.decks.tick(t.play, 30);
  expect(t.play.bidder.unsold).toBeTruthy();
  expect(t.play.auction.returning).toBeFalsy();
  lot.held_by_color = undefined;
  lot.resting = true;
  t.decks.drop(lot, t.play, 'Red');
  t.s.flush();
  o.expectReturned();
});

const beforeCut: [number, number, boolean][] = [];
for (const count of [4, 8]) {
  for (const frames of [0, 1]) {
    for (const fresh of [false, true]) {
      beforeCut.push([count, frames, fresh]);
    }
  }
}
test.each(beforeCut)(
  'a reload before the cut or bottom card callback (%i lots, frame %i, fresh %s)',
  (count, frames, fresh) => {
    const o = table();
    o.prepare(9, count, fresh, 'reversed');
    o.t.dealLots(frames);
    /* TTS finishes spawning the halves even though the old callbacks are gone. */
    o.t.script.afterStart.push(() => {
      o.t.s.wait(() => {
        for (const piece of o.t.s.objects()) {
          piece.spawning = false;
        }
      }, 2);
    });
    o.t.reload();
    o.startPrepared();
    o.expectOffer(0, count);
    passTwice(o);
    o.expectReturned();
  }
);

const retries: [number, boolean][] = [
  [4, false],
  [4, true],
  [8, false],
  [8, true],
];
test.each(retries)('a reload retries only an intact original draw (%i lots, replaced %s)', (count, replace) => {
  const o = table();
  o.prepare(9, count, true, 'pending');
  o.t.dealLots(0);
  o.flags.deferSplit = false;
  if (replace) {
    o.at('treachery')!.destruct();
    o.pack('treachery', 9, 100_000);
  }
  o.t.reload();
  if (replace) {
    expect(o.order('current')).toEqual([]);
    expect(o.order('waiting')).toEqual([]);
    expect(o.order('treachery')).toEqual(o.cards);
  } else {
    o.startPrepared();
    o.expectOffer(0, count);
  }
});

test('a reload waits for a pending native cut without repeating it', () => {
  const o = table();
  o.prepare(9, 4, false, 'pending');
  o.t.dealLots(0);
  o.flags.deferSplit = false;
  o.t.script.afterStart.push(() => {
    const draw = o.at('treachery')!;
    const cut = draw.cut;
    draw.cut = () => {
      throw new Error('Retried the cut while TTS was still splitting the deck');
    };
    o.t.s.wait(() => cut(5), 4);
  });
  o.t.reload();
  o.startPrepared();
  o.expectOffer(0, 4);
});

test('a reload leaves changed halves in the draw slot', () => {
  const o = table();
  o.prepare(9, 4);
  o.t.dealLots(1);
  const [top, ...others] = o.t.s.objects().filter((piece) => piece.type === 'Deck' && piece.getQuantity() === 4);
  expect(others).toHaveLength(0);
  const members = top!.data.ContainedObjects as Data[];
  [members[0], members[1]] = [members[1]!, members[0]!];
  o.t.reload();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.t.play.auction.split).toBeUndefined();
  expect(o.order('current')).toEqual([]);
  expect(o.order('waiting')).toEqual([]);
  expect(top!.getQuantity()).toBe(4);
});

test('a reload during a later offer never returns the earlier lot', () => {
  const o = table();
  const { t } = o;
  o.open(9, 4);
  const lot = o.at('current')!;
  lot.setPosition([30, 2, 20]);
  t.decks.drop(lot, t.play, 'White');
  t.s.flush(16);
  o.reloadFlight();
  o.expectOffer(1, 4);
  passTwice(o);
  o.expectReturned(1);
});

test.each([20, 36])('a reload during the deal leaves a replacement draw alone (frame %i)', (frames) => {
  const o = table();
  o.prepare(9, 4);
  o.t.dealLots(frames);
  o.at('treachery')!.destruct();
  o.pack('treachery', 5, 300_000);
  o.reloadFlight();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.t.play.auction.order).toBeUndefined();
  expect(o.order('current')).toEqual(frames === 20 ? [] : o.cards.slice(0, 1));
  expect(o.order('waiting')).toEqual(o.cards.slice(frames === 20 ? 0 : 1, 4));
  expect(o.order('treachery')).toEqual(['300001', '300002', '300003', '300004', '300005']);
});

test('a reload cannot offer a queue reordered in flight', () => {
  const o = table();
  o.prepare(9, 4);
  o.t.dealLots(8);
  const [queue, ...others] = o.t.s.objects().filter((piece) => piece.type === 'Deck' && piece.getQuantity() === 4);
  expect(others).toHaveLength(0);
  expect(queue!.getLock()).toBe(true);
  const members = queue!.data.ContainedObjects as Data[];
  [members[0], members[1]] = [members[1]!, members[0]!];
  o.reloadFlight();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.order('current')).toEqual([]);
  expect(o.order('waiting')).toEqual([o.cards[1], o.cards[0], ...o.cards.slice(2, 4)]);
  expect(o.order('treachery')).toEqual(o.cards.slice(4));
});

test('a guest can reopen a closed auction this round', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  passTwice(o);
  o.expectReturned();
  t.reload();
  t.decks.phase(t.play);
  t.s.flush();
  o.expectReturned();
  expect(t.bidClick('Lay out cards', 'Red')).toBe(true);
  o.startPrepared('Red');
  o.expectOffer(0, 4);
  expect(t.play.auction.closed).toBeUndefined();
});

test('dropping and taking a manual card cannot restart a closed auction', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  passTwice(o);
  o.pack('waiting', 2, 300_000);
  t.decks.drop(o.pack('current', 1, 400_000), t.play, 'White');
  t.s.flush();
  expect(t.play.auction.current).toBeUndefined();
  o.takeLot();
  expect(t.play.bidder?.lot).toBeFalsy();
  expect(o.order('current')).toEqual([]);
  expect(o.order('waiting')).toEqual(['300001', '300002']);
  expect(o.order('treachery')).toEqual(o.cards);
});

test.each(['current', 'waiting'])('restarting requires a valid face-down pile (%s)', (slot) => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  passTwice(o);
  const card = o.pack(slot, 1, 300_000);
  card.setLock(true);
  t.dealLots();
  expect(t.play.auction.closed).toBe(t.play.phaseStep);
  expect(t.play.auction.current).toBeUndefined();
  card.setLock(false);
  t.dealLots();
  expect(t.play.auction.closed).toBeUndefined();
  expect(t.play.bidder.lot).toBe(card.getGUID());
  expect(o.order('treachery')).toEqual(o.cards);
});

test('the next round waits for players to lay out cards after everyone passed', () => {
  const o = table();
  const { t } = o;
  o.open(8, 4);
  passTwice(o);
  t.play.phaseStep += t.play.phases.length;
  t.decks.phase(t.play);
  t.s.flush();
  expect(o.at('current')).toBeUndefined();
  expect(o.at('waiting')).toBeUndefined();
  expect(t.bidButton('Lay out cards')).toBeDefined();
  expect(o.order('treachery')).toEqual(o.cards);
  t.dealLots();
  o.expectOffer(0, 4);
});

test('a manual lot cannot pull an unrelated pile into the draw', () => {
  const t = createAuctionTable();
  tables.push(t);
  const waiting = t.card(-21.36);
  for (let i = 1; i <= 2; i += 1) {
    expect(t.finishBid(t.play.bidder.turn === 1 ? 'White' : 'Red')).toBe(true);
  }
  expect(t.decks.dealing()).toBeFalsy();
  expect(t.play.auction.closed).toBeFalsy();
  expect(t.lot.isDestroyed()).toBe(false);
  expect(t.lot.getPosition().x).toBe(-19.03);
  expect(waiting.isDestroyed()).toBe(false);
  expect(waiting.getPosition().x).toBe(-21.36);
  expect(t.s.messages.public.at(-1)).toContain('unsold');
});

test.each(['waiting', 'current'])('a reload during the return finishes the original stack once (%s)', (slot) => {
  const o = table();
  o.open(8, 4);
  const source = o.at(slot)!;
  o.passBid();
  o.passBid(0);
  for (let i = 0; i < 120 && !source.getLock(); i += 1) {
    o.t.s.flush(1);
  }
  o.t.s.flush(4);
  expect(source.getLock()).toBe(true);
  o.reloadFlight();
  o.expectReturned();
});

const changes: [string, (o: OrderTable, pile: FakeObject, slot: string) => void][] = [
  ['moved away', (_o, pile) => pile.setPosition([30, 1, 20])],
  [
    'replaced',
    (o, pile, slot) => {
      pile.destruct();
      o.pack(slot, 3, 300_000);
    },
  ],
  [
    'reordered',
    (_o, pile) => {
      const members = pile.data.ContainedObjects as Data[];
      [members[0], members[1]] = [members[1]!, members[0]!];
    },
  ],
];
describe.each(['treachery', 'waiting'])('passes leave a manually changed %s pile alone', (slot) => {
  test.each(changes)('when it is %s', (_name, change) => {
    const o = table();
    o.open(7, 4);
    change(o, o.at(slot)!, slot);
    const slots = ['current', 'waiting', 'treachery', 'reserve'];
    const before = slots.map((key) => o.order(key));
    passTwice(o);
    expect(o.t.decks.dealing()).toBeFalsy();
    expect(slots.map((key) => o.order(key))).toEqual(before);
  });
});

test('taking the lot cannot offer a replacement queue', () => {
  const o = table();
  o.open(7, 4);
  o.at('waiting')!.destruct();
  o.pack('waiting', 3, 300_000);
  o.takeLot();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.order('current')).toEqual([]);
  expect(o.order('waiting')).toEqual(['300001', '300002', '300003']);
  expect(o.order('treachery')).toEqual(o.cards.slice(4));
});

test('waiting cards turn back if someone replaces the draw midflight', () => {
  const o = table();
  o.open(7, 4);
  const waiting = o.at('waiting')!;
  o.passBid();
  o.passBid(4);
  expect(waiting.getLock()).toBe(true);
  o.at('treachery')!.destruct();
  const replacement = o.pack('treachery', 3, 300_000);
  o.t.s.flush();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.t.play.auction.closed).toBeUndefined();
  expect(o.order('current')).toEqual(o.cards.slice(0, 1));
  expect(o.order('waiting')).toEqual(o.cards.slice(1, 4));
  expect(o.at('waiting')!.getGUID()).toBe(waiting.getGUID());
  expect(o.order('treachery')).toEqual(['300001', '300002', '300003']);
  expect(o.at('treachery')!.getGUID()).toBe(replacement.getGUID());
});

test('destroying the flying stack releases the auction', () => {
  const o = table();
  o.open(7, 4);
  const waiting = o.at('waiting')!;
  o.passBid();
  o.passBid(4);
  expect(waiting.getLock()).toBe(true);
  waiting.destruct();
  o.t.s.flush();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.t.play.auction.closed).toBeUndefined();
  expect(o.order('current')).toEqual(o.cards.slice(0, 1));
  expect(o.order('treachery')).toEqual(o.cards.slice(4));
});

test('waiting cards stay above the table if both slots fill midflight', () => {
  const o = table();
  o.open(7, 4);
  const waiting = o.at('waiting')!;
  o.passBid();
  o.passBid(4);
  expect(waiting.getLock()).toBe(true);
  o.at('treachery')!.destruct();
  const draw = o.pack('treachery', 3, 300_000);
  const origin = o.pack('waiting', 2, 400_000);
  const replacements: [FakeObject, Data, string[]][] = [
    [draw, { ...draw.getPosition() }, ['300001', '300002', '300003']],
    [origin, { ...origin.getPosition() }, ['400001', '400002']],
  ];
  o.t.s.flush();
  expect(o.t.decks.dealing()).toBeFalsy();
  expect(o.t.play.auction.closed).toBeUndefined();
  expect(waiting.isDestroyed()).toBe(false);
  expect(waiting.getLock()).toBe(true);
  expect(waiting.interactable).toBe(true);
  expect(waiting.is_face_down).toBe(true);
  expect((waiting.getObjects() as { guid: string }[]).map((entry) => entry.guid)).toEqual(o.cards.slice(1, 4));
  for (const [pile, position, ids] of replacements) {
    expect(pile.isDestroyed()).toBe(false);
    expect(pile.getLock()).toBe(false);
    expect(pile.is_face_down).toBe(true);
    expect(pile.getPosition()).toEqual(position);
    expect((pile.getObjects() as { guid: string }[]).map((entry) => entry.guid)).toEqual(ids);
    expect(waiting.getPosition().y).toBeGreaterThan(position.y + 1);
  }
});
