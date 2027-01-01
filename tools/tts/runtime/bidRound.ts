import { bidChallengers } from '../../../src/shared/play/turnOrder';
import type { Auction, Bid, BidEvent, BidPlay } from './bidHistory';
import type { createTurnOrder } from './turnOrder';

export const duration = 30;
export const maximum = 999;
type Passes = Partial<Record<string, boolean>>;
type Start = { amount: number; high?: number; passed: Passes; solo?: boolean };
export type Receipt = {
  step?: number;
  lot: string;
  amount?: number;
  winner?: number;
  opener?: number;
  recipient?: PlayerSeatColor | 'the bank';
};
export type Round = Bid & {
  passed?: Passes;
  offers?: Partial<Record<string, number>>;
  start?: Start;
  paused?: boolean;
  seconds?: number;
  manualStep?: number;
  payment?: Receipt;
};
export type BidTable = BidPlay & {
  phaseStep?: number;
  count: number;
  storm: number;
  auction: Auction & {
    count?: number;
    closed?: number;
    fewer?: boolean;
    untimed?: boolean;
    prepared?: number;
    nextOpener?: { seat: number; step?: number; lot: string };
    payment?: Receipt;
    serial?: number;
    standalone?: { owner?: PlayerColor; step: number };
    award?: { lot: string };
    flight?: object;
    returning?: string;
  };
  bidder?: Round;
  queue?: GObjectData[];
};
// The standalone dial has crests but no TTS hand counts.
export type Station<Token = GObject> = { faction?: Token; full?: boolean; down?: boolean } & (
  | { held: number; limit?: number }
  | { held?: undefined; limit?: undefined }
);
export type Eligible = Partial<Record<number, Station>>;
export type Stations = Partial<Record<string, Station>>;
export type NextSeat = ReturnType<typeof createTurnOrder>['nextSeat'];

export function open(lot: string, first?: number | null): Round {
  const seat = first ?? undefined;
  return { lot, opener: seat, turn: seat, amount: 0, passed: {}, offers: {}, seconds: duration };
}

export function canOpen(play: BidTable, bid?: Round) {
  if (!bid?.turn || bid.turn !== bid.opener || bid.paused || bid.high || bid.start) {
    return false;
  }
  if (Object.keys(bid.passed ?? {}).length > 0 || Object.keys(bid.offers ?? {}).length > 0) {
    return false;
  }
  // Corrections can undo the last pass but leave it in the journal.
  const history = play.auction.history;
  return play.auction.prepared !== undefined || !history || history.length === 0 || history.at(-1)!.events.length === 0;
}

export function chooseOpener(play: BidTable, bid: Round, seat: number, eligible: Eligible) {
  const { auction } = play;
  if (
    !eligible[seat] ||
    !bid.lot ||
    bid.lot !== auction.current ||
    bid.unsold ||
    play.queue ||
    auction.award ||
    auction.flight ||
    auction.returning
  ) {
    return;
  }
  if (bid.high && !bid.turn) {
    auction.nextOpener = { seat, step: play.phaseStep, lot: bid.lot };
  } else if (seat !== bid.turn && canOpen(play, bid)) {
    bid.opener = seat;
    bid.turn = seat;
    bid.seconds = duration;
  }
}

function seatNumbers(eligible: Eligible) {
  return Object.keys(eligible).map((key) => Number(key));
}

export function challengers(bid: Round, eligible: Eligible) {
  return bidChallengers(seatNumbers(eligible), bid.high, (seat) => bid.passed?.[String(seat)] === true);
}

function submit(bid: Round, seat: number, action?: string): BidEvent | undefined {
  if (bid.start && bid.amount !== undefined) {
    bid.offers ??= {};
    bid.offers[String(seat)] = bid.amount;
    return { kind: 'bid', seat, amount: bid.amount };
  }
  if (action && bid.high !== seat) {
    bid.passed ??= {};
    bid.passed[String(seat)] = true;
    return { kind: action === 'skip' ? 'skip' : 'pass', seat };
  }
  return undefined;
}

export function change(bid: Round, amount: number) {
  if (amount > maximum || bid.amount === undefined) {
    return;
  }
  if (amount > bid.amount) {
    bid.start ??= { amount: bid.amount, high: bid.high, passed: bid.passed ?? {} };
    bid.passed = {};
    bid.amount = amount;
    bid.high = bid.turn;
  } else if (bid.start) {
    if (amount > bid.start.amount) {
      bid.amount = amount;
    } else {
      bid.passed = bid.start.passed;
      bid.amount = bid.start.amount;
      bid.high = bid.start.high;
      bid.start = undefined;
    }
  }
}

export function createBidRound(nextSeat: NextSeat) {
  function advance(play: BidTable, bid: Round, eligible: Eligible, action?: string) {
    if (!bid.turn) {
      return undefined;
    }
    const event = submit(bid, bid.turn, action);
    if (event && action === 'timeout') {
      event.timeout = true;
    }
    bid.start = undefined;
    const remaining: Eligible = {};
    for (const seat of challengers(bid, eligible)) {
      remaining[seat] = eligible[seat];
    }
    bid.turn = nextSeat(play, remaining, bid.turn) ?? undefined;
    bid.seconds = duration;
    return event;
  }

  function reconcile(play: BidTable, bid: Round, eligible: Eligible) {
    if (bid.turn && (!eligible[bid.turn] || (!bid.start?.solo && challengers(bid, eligible).length === 0))) {
      return advance(play, bid, eligible);
    }
    return undefined;
  }

  function back(play: BidTable, bid: Round, eligible: Eligible, color: PlayerColor): BidEvent | undefined {
    const candidates: Eligible = {};
    for (const seat of seatNumbers(eligible)) {
      if (seat !== bid.high && seat !== bid.turn) {
        candidates[seat] = eligible[seat];
      }
    }
    const seat = nextSeat(play, candidates, bid.turn, true);
    if (!seat) {
      printToColor('No other bidder is available.', color);
      return undefined;
    }
    const event = bid.start && advance(play, bid, eligible);
    if (bid.passed) {
      delete bid.passed[String(seat)];
    }
    bid.turn = seat;
    bid.seconds = duration;
    return event ?? { kind: 'back', seat };
  }

  function correctTurn(play: BidTable, bid: Round, eligible: Eligible, command: string, color: PlayerColor) {
    switch (command) {
      case 'pause':
        bid.paused = true;
        return undefined;
      case 'resume':
        bid.paused = undefined;
        return reconcile(play, bid, eligible);
      case 'skip':
        return advance(play, bid, eligible, command);
      case 'confirm': {
        if (!bid.high) {
          return undefined;
        }
        const event = bid.start && advance(play, bid, eligible);
        bid.turn = undefined;
        return event;
      }
      case 'back':
        return back(play, bid, eligible, color);
    }
    return undefined;
  }

  function moderate(play: BidTable, bid: Round, eligible: Eligible, command: string, color: PlayerColor) {
    if (command === 'restart' && bid.lot) {
      const first = bid.opener && eligible[bid.opener] ? bid.opener : nextSeat(play, eligible, bid.opener);
      const restarted = open(bid.lot, first);
      restarted.manualStep = bid.manualStep;
      return { bid: restarted, opened: true };
    }
    if (command === 'close' && !bid.high) {
      bid.turn = undefined;
      bid.paused = undefined;
      bid.unsold = true;
    }
    const event = bid.turn ? correctTurn(play, bid, eligible, command, color) : undefined;
    return { bid, event };
  }

  return { advance, reconcile, moderate };
}
