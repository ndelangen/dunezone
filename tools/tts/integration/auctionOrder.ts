/*
 * Treachery piles in the card trays, ported from the PILES fixture in test-auction-order.py. Each
 * pile reports its members the way TTS does and can be cut, so a test can follow every card
 * through a deal, successive offers and a no-sale return.
 */
import { expect } from 'vite-plus/test';

import { restore } from '../runtime/motion';
import { createAuctionTable } from './auction';
import type { AuctionTable } from './auction';
import type { Data, FakeObject } from './fakeTable';

const TAG = 'dz:supply:treachery';

export type Cut = 'normal' | 'reversed' | 'pending';

export type OrderTable = ReturnType<typeof createOrderTable>;

/* Adds the piles to a table, or to a fresh auction table. This removes the table's lot. */
export function createOrderTable(t: AuctionTable = createAuctionTable()) {
  const flags = { reverseCut: false, fresh: false, deferSplit: false };
  t.lot.destruct();
  t.enableClock();
  let cards: string[] = [];

  function installDraw(pile: FakeObject, members: Data[]) {
    /* New TTS cards can have no GUID until someone draws them. */
    pile.getObjects = () => members.map((card, index) => ({ guid: card.GUID ?? '', index, gm_notes: card.GMNotes }));
    const take = pile.takeObject;
    pile.takeObject = (opts: Data) => {
      if (flags.deferSplit && opts.index === members.length - 1) {
        return undefined;
      }
      if (opts.top === false && opts.guid === undefined && opts.index === undefined) {
        opts.index = members.length - 1;
      }
      /* In TTS the rotation lands before is_face_down catches up. */
      const callback = opts.callback_function;
      if (opts.index === 0 && callback) {
        opts.callback_function = (piece: FakeObject) => {
          piece.is_face_down = false;
          callback(piece);
        };
      }
      return take(opts);
    };
  }
  function cut(pile: FakeObject, members: Data[], slot: string, count: number): FakeObject[] | undefined {
    if (count < 2 || count > members.length - 2) {
      throw new Error(`Cannot cut ${count} from ${members.length} cards.`);
    }
    if (flags.deferSplit) {
      return undefined;
    }
    const top = members.splice(0, members.length - count);
    pile.destruct();
    const lower = stack(members, slot);
    const upper = stack(top, slot, 1.5);
    lower.spawning = true;
    upper.spawning = true;
    t.s.wait(() => {
      lower.spawning = false;
      upper.spawning = false;
    }, 1);
    return flags.reverseCut ? [upper, lower] : [lower, upper];
  }
  function stack(members: Data[], slot: string, height = 1): FakeObject {
    const point = t.s.find('dz:bay:tray:' + slot).getPosition();
    const data: Data = members.length === 1 ? members[0]! : { Name: 'Deck', GMNotes: TAG, ContainedObjects: members };
    if (members.length > 1) {
      data.DeckIDs = members.map((card) => card.CardID);
    }
    data.Transform = { posX: point.x, posY: height, posZ: point.z, rotY: 180, rotZ: 180 };
    const pile = t.s.spawnObjectData({ data });
    if (pile.type === 'Deck') {
      installDraw(pile, members);
      pile.cut = (count: number) => cut(pile, members, slot, count);
    }
    return pile;
  }

  function pack(slot: string, size: number, offset: number) {
    const members: Data[] = [];
    for (let i = 1; i <= size; i += 1) {
      /* Empty States makes the fake keep each member GUID on extraction. */
      const card: Data = { Name: 'CardCustom', GMNotes: TAG, CardID: offset + i, States: {}, Transform: { rotZ: 180 } };
      if (!flags.fresh) {
        card.GUID = String(offset + i);
        /* Three copies of each face share the same printed card ID. */
        card.CardID = offset + Math.ceil(i / 3) * 100;
      }
      members.push(card);
    }
    return stack(members, slot);
  }

  function at(slot: string): FakeObject | undefined {
    const point = t.s.find('dz:bay:tray:' + slot).getPosition();
    const piles = t.s.objects().filter((piece) => {
      if (piece.type !== 'Deck' && piece.type !== 'Card') {
        return false;
      }
      const p = piece.getPosition();
      return Math.abs(p.x - point.x) < 0.1 && Math.abs(p.z - point.z) < 0.1;
    });
    if (piles.length > 1) {
      throw new Error(`Overlapping piles at ${slot}`);
    }
    return piles[0];
  }

  function takeLot() {
    const current = at('current')!;
    current.setPosition([30, 2, 20]);
    t.decks.drop(current, t.play, 'White');
    t.s.flush();
  }

  function passBid(frames?: number) {
    if (!t.play.bidder.turn) {
      throw new Error('Nobody is bidding.');
    }
    if (!t.finishBid(t.play.bidder.turn === 1 ? 'White' : 'Red', frames)) {
      throw new Error('The bidder could not pass.');
    }
  }

  function prepare(size: number, count: number | undefined, fresh = false, cut: Cut = 'normal') {
    flags.reverseCut = cut === 'reversed';
    flags.fresh = fresh;
    flags.deferSplit = cut === 'pending';
    pack('treachery', size, 100_000);
    pack('reserve', 2, 200_000);
    t.play.auction.count = count;
    t.decks.phase(t.play);
    cards = Array.from({ length: size }, (_, i) => String(100_001 + i));
  }

  function order(slot: string): string[] {
    const pile = at(slot);
    if (!pile) {
      return [];
    }
    expect(pile.is_face_down).toBe(true);
    if (flags.fresh) {
      const ids: number[] = pile.type === 'Card' ? [pile.data.CardID] : pile.data.DeckIDs;
      return ids.map(String);
    }
    if (pile.type === 'Card') {
      return [pile.getGUID()];
    }
    return (pile.getObjects() as { guid: string }[]).map((entry) => entry.guid);
  }

  function expectOffer(index: number, count: number) {
    expect(t.decks.dealing()).toBeFalsy();
    expect(order('current')).toEqual([cards[index]]);
    expect(t.play.bidder.lot).toBe(at('current')!.getGUID());
    expect(order('waiting')).toEqual(cards.slice(index + 1, count));
    expect(order('treachery')).toEqual(cards.slice(count));
    expect(order('reserve')).toEqual(['200001', '200002']);
  }

  function expectReturned(index = 0) {
    const { play } = t;
    expect(t.decks.dealing()).toBeFalsy();
    expect(play.auction.closed).toBe(play.phaseStep);
    expect(play.auction.current).toBeUndefined();
    expect(play.bidder?.lot).toBeFalsy();
    expect(order('current')).toEqual([]);
    expect(order('waiting')).toEqual([]);
    expect(order('treachery')).toEqual(cards.slice(index));
    expect(order('reserve')).toEqual(['200001', '200002']);
  }

  function open(size: number, count: number | undefined, fresh = false, cut: Cut = 'normal') {
    prepare(size, count, fresh, cut);
    t.dealLots(undefined);
    expectOffer(0, count ?? 2);
  }

  /* The full onLoad restores a saved flight before starting the deck scripts. */
  function reloadFlight() {
    expect(t.decks.dealing()).toBeTruthy();
    t.script.afterStart.push((session) => {
      const play = session.session.state.play as Data;
      expect(play.moving).toBeDefined();
      restore(play.moving);
      play.moving = undefined;
    });
    t.reload();
  }

  function startPrepared(color = 'White') {
    const { play } = t;
    expect(play.auction.prepared).toBe(play.phaseStep);
    expect(t.bidClick('Start bidding', color)).toBe(true);
    expect(play.auction.prepared).toBeUndefined();
  }

  return {
    t,
    flags,
    get cards() {
      return cards;
    },
    set cards(value: string[]) {
      cards = value;
    },
    stack,
    pack,
    at,
    takeLot,
    passBid,
    prepare,
    open,
    order,
    expectOffer,
    expectReturned,
    reloadFlight,
    startPrepared,
  };
}
