/* Ported from test-award.py: the central bidder and native hand transfers. */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { createAuctionTable } from './auction';
import type { AuctionTable } from './auction';

let t: AuctionTable;

beforeEach(() => {
  t = createAuctionTable();
});

afterEach(() => {
  t.s.uninstall();
});

describe('award delivery', () => {
  test.each([0, 1, 2])('full hands flip the crest without adding station labels (held %i)', (count) => {
    t.spiceCases(9);
    t.reload();
    for (let held = 1; held <= count; held += 1) {
      t.receive(t.card(30), 'White');
      t.s.flush();
    }
    expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:receive:'))).toBe(false);
    expect(t.s.find('dz:faction:1').is_face_down).toBe(count === 2);
  });

  test('a full winner gets a private generic refusal', () => {
    t.win('White');
    t.receive(t.card(30), 'White');
    t.receive(t.card(30), 'White');
    const before = t.s.messages.private.length;
    t.finishBid('White');
    expect(t.calls).toHaveLength(0);
    expect(t.s.messages.private.slice(before)).toContainEqual({
      message: 'Check the winning hand before taking the card.',
      color: 'White',
    });
  });

  test('ring crests skip and rejoin while a pass skips one turn', () => {
    t.spiceCases(9);
    const white = t.s.find('dz:faction:1');
    const red = t.s.find('dz:faction:2');
    const highlight = white.highlightOn;
    white.highlightOn = (color: Record<string, number>) => {
      highlight();
      white.glow = color;
    };
    t.reload();
    t.ring.start(t.play);
    t.s.flush();
    const first = white.getPosition();
    const second = red.getPosition();
    expect(white.highlighted && !red.highlighted).toBe(true);
    const mint = white.glow;
    /* The rotation event arrives before the physical face changes. */
    t.decks.rotate(white, 180, 0, t.play, 0, 0, 'White');
    expect(t.play.bidder.turn).toBe(2);
    expect(t.play.bidder.passed?.['1']).toBeFalsy();
    expect(red.highlighted && !white.highlighted).toBe(true);
    white.is_face_down = true;
    t.decks.rotate(white, 0, 180, t.play, 0, 0, 'White');
    t.finishBid('Red', 1);
    expect(t.play.bidder.turn).toBe(1);
    expect(t.play.bidder.passed['2']).toBeTruthy();
    expect(white.highlighted && !red.highlighted && !red.is_face_down).toBe(true);
    white.is_face_down = false;
    t.s.flush();
    t.setBid('White', 4);
    expect(white.glow.r).toBeGreaterThan(mint.r);
    expect(t.play.bidder.passed['2']).toBeFalsy();
    t.decks.rotate(white, 180, 0, t.play, 0, 0, 'White');
    white.is_face_down = true;
    expect(red.highlighted && !white.highlighted).toBe(true);
    expect(t.play.bidder.high).toBe(1);
    t.finishBid('Red');
    expect(t.play.bidder.turn).toBeFalsy();
    expect(t.play.bidder.high).toBe(1);
    expect(t.play.bidder.amount).toBe(4);
    expect(white.highlighted || red.highlighted).toBe(false);
    expect(white.getPosition().z).toBe(first.z);
    expect(red.getPosition().z).toBe(second.z);
  });

  test('the last challenger sitting out settles without a pass', () => {
    t.spiceCases(9);
    t.reload();
    const white = t.s.find('dz:faction:1');
    const red = t.s.find('dz:faction:2');
    t.setBid('White', 3);
    t.decks.rotate(red, 180, 0, t.play, 0, 0, 'Red');
    expect(t.play.bidder.turn).toBeFalsy();
    expect(t.play.bidder.high).toBe(1);
    expect(t.play.bidder.passed?.['2']).toBeFalsy();
    expect(white.highlighted || red.highlighted).toBe(false);
    expect(t.calls).toHaveLength(0);
  });

  test('leaving bidding extinguishes the active crest', () => {
    t.spiceCases(9);
    t.reload();
    const white = t.s.find('dz:faction:1');
    expect(white.highlighted).toBe(true);
    t.play.phases[0].id = 'storm';
    t.decks.phase(t.play);
    expect(white.highlighted).toBe(false);
    expect(t.play.bidder).toBeUndefined();
  });

  test('the winner takes one card at a time', () => {
    const waiting = t.pair();
    t.win('White');
    t.finishBid('Red', 0);
    t.finishBid('White', 12);
    expect(t.calls).toHaveLength(1);
    expect(waiting.isDestroyed()).toBe(false);
    expect(t.decks.dealing()).toBeTruthy();
    t.s.flush();
    expect(t.hands.White![0]).toBe(t.lot);
    expect(t.play.bidder.lot).toBe(t.pile.second!.getGUID());
    t.win('Red');
    t.finishBid('Red');
    expect(t.hands.Red![0]).toBe(t.pile.second);
    expect(t.play.bidder.lot).toBe(t.pile.last!.getGUID());
    t.win('White');
    t.finishBid('White');
    t.finishBid('White');
    expect(t.calls).toHaveLength(3);
    expect(t.hands.White![1]).toBe(t.pile.last);
    expect(t.play.auction.current).toBeFalsy();
  });

  test('a reload before and during delivery', () => {
    const waiting = t.card(-21.36);
    t.win('Red');
    t.reload();
    expect(t.calls).toHaveLength(0);
    t.g.Player.Red.seated = false;
    t.finishBid('White', 16);
    expect(t.calls).toHaveLength(1);
    expect(t.hands.Red![0]).toBe(t.lot);
    expect(t.play.auction.award).toBeTruthy();
    t.reload();
    expect(t.calls).toHaveLength(1);
    expect(t.play.bidder.lot).toBe(waiting.getGUID());
    expect(t.decks.dealing()).toBeFalsy();
  });

  test('a stalled deal never replays or advances', () => {
    const waiting = t.card(-21.36);
    t.win('White');
    t.flags.stall = true;
    t.finishBid('White', 0);
    t.reload();
    expect(t.calls).toHaveLength(1);
    expect(waiting.getPosition().x).toBe(-21.36);
    expect(t.decks.dealing()).toBeFalsy();
  });

  test('the hand reports delivery before the card leaves the well', () => {
    const waiting = t.card(-21.36);
    t.win('White');
    t.lot.deal = (_n: number, color: string) => {
      t.receive(t.lot, color);
      t.s.wait(() => t.lot.setPosition([30, 2, 20]), 16);
    };
    t.finishBid('White', 12);
    expect(t.decks.dealing()).toBeTruthy();
    expect(waiting.getPosition().x).toBe(-21.36);
    t.s.flush();
    expect(t.play.bidder.lot).toBe(waiting.getGUID());
    expect(t.decks.dealing()).toBeFalsy();
  });

  test('a slow departure keeps the waiting pile and explains how to continue', () => {
    const waiting = t.card(-21.36);
    t.win('White');
    t.lot.deal = (_n: number, color: string) => {
      t.receive(t.lot, color);
      t.s.wait(() => t.lot.setPosition([30, 2, 20]), 150);
    };
    t.finishBid('White');
    expect(t.hands.White![0]).toBe(t.lot);
    expect(t.decks.dealing()).toBeFalsy();
    expect(waiting.getPosition().x).toBe(-21.36);
    expect(t.s.messages.public.at(-1)).toContain('set-aside cards');
  });

  test('waiting cards locked during delivery', () => {
    const waiting = t.pair();
    t.win('White');
    t.finishBid('White', 1);
    waiting.setLock(true);
    t.s.flush();
    expect(t.hands.White![0]).toBe(t.lot);
    expect(t.decks.dealing()).toBeFalsy();
    expect(waiting.isDestroyed()).toBe(false);
    expect(t.s.messages.public.at(-1)).toContain('set-aside cards');
  });

  test('the host can restart a won lot', () => {
    t.win('White');
    expect(t.bidOption('Restart this lot', 'White')).toBe(true);
    expect(t.play.bidder.turn).toBe(1);
    expect(t.play.bidder.amount).toBe(0);
    expect(t.calls).toHaveLength(0);
  });

  const refusals: [string, (table: AuctionTable, waiting: () => Record<string, never>) => void][] = [
    [
      'nobody won',
      (table) => {
        table.finishBid('White');
        table.finishBid('Red');
      },
    ],
    [
      'the lot was replaced',
      (table) => {
        table.win('White');
        table.lot.destruct();
        table.card(-19.03);
      },
    ],
    [
      'a second card sits in the lot well',
      (table) => {
        table.win('White');
        table.card(-19.03);
      },
    ],
    [
      'a second card waits',
      (table) => {
        table.win('White');
        table.card(-21.36);
      },
    ],
    [
      'the lot is face up',
      (table) => {
        table.win('White');
        table.lot.is_face_down = false;
      },
    ],
    [
      'a player holds the lot',
      (table) => {
        table.win('White');
        table.lot.held_by_color = 'White';
      },
    ],
    [
      'the lot is locked',
      (table) => {
        table.win('White');
        table.lot.setLock(true);
      },
    ],
    [
      'the waiting card is a traitor',
      (table, waiting) => {
        table.win('White');
        (waiting() as unknown as { data: { GMNotes: string } }).data.GMNotes = 'dz:traitor';
      },
    ],
    [
      'the winner has no hand',
      (table) => {
        table.win('White');
        table.g.Player.White.getHandCount = () => 0;
      },
    ],
    [
      "the winner's hand is full",
      (table) => {
        table.win('White');
        table.receive(table.card(30), 'White');
        table.receive(table.card(30), 'White');
      },
    ],
  ];
  test.each(refusals)('refuses the take when %s', (_name, setup) => {
    const waiting = t.card(-21.36);
    setup(t, () => waiting as never);
    t.finishBid('White');
    expect(t.calls).toHaveLength(0);
    expect(waiting.getPosition().x).toBe(-21.36);
  });

  test('a manual take and a changed waiting pile', () => {
    const waiting = t.card(-21.36);
    t.win('White');
    t.lot.setPosition([30, 1, 20]);
    t.decks.drop(t.lot, t.play, 'White');
    t.s.flush();
    expect(t.calls).toHaveLength(0);
    expect(t.play.bidder.lot).toBe(waiting.getGUID());
    const nextLot = t.card(-21.36);
    t.win('Red');
    t.finishBid('Red', 1);
    nextLot.destruct();
    const replacement = t.card(-21.36);
    t.s.flush();
    expect(t.calls).toHaveLength(1);
    expect(t.hands.Red![0]).toBe(waiting);
    expect(replacement.getPosition().x).toBe(-21.36);
  });
});
