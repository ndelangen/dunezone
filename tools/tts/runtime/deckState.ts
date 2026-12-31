import type { createAuction } from './auction';
import type { CountPlay } from './bidCounts';
import type { Action } from './bidder';
import type { BidTable } from './bidRound';
import type { Order, Pile, createPiles } from './deckPiles';
import type { HandDropPlay, createHandDrop } from './handDrop';
import type { OrderPlay } from './order';
import type { PlanPiecesPlay } from './planPieces';
import type { SupplyPlay } from './supplyLayout';

type Deal = { step?: number; count: number };
export type Split = Deal & Pile;
export type Refill = Deal & { draw?: Pile; spent: Pile; order?: Pile['cards'] };
export type Award = {
  step?: number;
  lot: string;
  owner: PlayerSeatColor;
  waiting?: string;
  size?: number;
  bonus?: 'requested' | 'sent';
  before?: Record<string, boolean>;
};

// Keep every in-flight operation on its original save key. The callbacks themselves do not survive reload.
export type DeckPlay = BidTable &
  CountPlay &
  SupplyPlay &
  PlanPiecesPlay &
  HandDropPlay &
  Pick<OrderPlay, 'ring' | 'phases'> & {
    roster: string[];
    auction: {
      preparedLot?: string;
      preview?: { step?: number; lot: string };
      fullCrests?: Partial<Record<string, string>>;
      standalone?: { turn?: ColorLiteral; untimed?: boolean };
      order?: Order;
      flight?: Order;
      split?: Split;
      refill?: Refill;
      award?: Award;
      limits?: Partial<Record<PlayerSeatColor, number>>;
    };
  };

export type Bids = ReturnType<typeof createAuction>;
type Hand = ReturnType<typeof createHandDrop<DeckPlay>>;
export type Update = (
  this: void,
  play: DeckPlay,
  action?: Action,
  color?: PlayerColor,
  value?: string | number
) => [number, PlayerSeatColor | undefined];
export type Table = ReturnType<typeof createPiles> & {
  update: Update;
  bidding: (this: void, play: DeckPlay) => boolean;
  dialOpen: (this: void, play: DeckPlay) => boolean;
  automated: (this: void, play: DeckPlay) => boolean;
  seats: (this: void) => readonly PlayerSeatColor[];
  bids: Bids;
  hand: Hand;
  transfer: ReturnType<typeof createTransfer>;
  notify: (this: void, message: string, color: PlayerSeatColor) => void;
  participating: (this: void, color: PlayerColor) => boolean | undefined;
};

export function closed(play: DeckPlay) {
  return play.auction.closed !== undefined && play.auction.closed === play.phaseStep;
}

// Starting a new move invalidates callbacks from the previous one, including delayed drops.
export function createTransfer() {
  let serial = 0;
  let busy = false;
  function cancel() {
    serial++;
    busy = false;
  }
  function finish() {
    busy = false;
  }
  function moving(frames?: number) {
    serial++;
    busy = true;
    const token = serial;
    if (frames !== undefined) {
      Wait.frames(() => {
        if (token === serial) {
          finish();
        }
      }, frames);
    }
    return token;
  }
  function stop() {
    finish();
    printToAll('Check the face-down treachery piles before continuing the auction.');
  }
  return { moving, stop, cancel, finish, busy: () => busy, token: () => serial };
}
