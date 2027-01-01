import { createBidHandoff } from './bidHandoff';
import { sync as recordHistory } from './bidHistory';
import type { BidEvent } from './bidHistory';
import { canOpen, challengers, change, chooseOpener, createBidRound, duration, maximum, open } from './bidRound';
import type { BidTable, Eligible, NextSeat, Receipt, Round, Stations } from './bidRound';
import { createBidSettlement, receipt, sold } from './bidSettlement';
import type { Refresh, SettlementServices } from './bidSettlement';

type Services = SettlementServices & {
  nextSeat: NextSeat;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
};
export type Action =
  | 'opener'
  | 'start'
  | 'moderate'
  | 'finish'
  | 'pay'
  | 'reset'
  | 'crest'
  | 'timeout'
  | 'type'
  | 'adjust';

type Turn = {
  bid: Round;
  opened: boolean;
  event?: BidEvent;
};
type BidRequest = {
  action: Action;
  value?: string | number;
  color?: PlayerColor;
  stations?: Stations;
  update?: Refresh;
  won: boolean;
  paid?: Receipt;
};

function allFull(stations?: Stations) {
  const keys = Object.keys(stations ?? {});
  return keys.length > 0 && keys.every((key) => !!stations?.[key]?.full);
}

function restoreSale(lot: string, bid: Round | undefined, paid: Receipt) {
  if (sold(bid) && bid.lot === lot && bid.amount > 0) {
    if (!paid.winner) {
      paid.winner = bid.high;
      paid.amount = bid.amount;
      paid.opener = bid.opener;
    }
    if (bid.high === paid.winner && bid.amount === paid.amount) {
      return bid;
    }
  }
  return { lot, high: paid.winner, amount: paid.amount, opener: paid.opener };
}

function clearLot(bid: Round) {
  if (bid.turn) {
    bid.high = undefined;
    bid.amount = 0;
  }
  bid.lot = undefined;
  bid.turn = undefined;
  bid.start = undefined;
}

export function createBidder(services: Services) {
  const { nextSeat, seats } = services;
  const gold = services.tint('#F5C572');
  const mint = services.tint('#87DFD6');
  const { advance, reconcile, moderate } = createBidRound(nextSeat);
  const { paymentStatus, cancel, manual, choosing, settling, select } = createBidSettlement(services);
  const { pickerTurn, handoff } = createBidHandoff(seats);
  let pointed: GObject | undefined;

  function pointAt(crest?: GObject, raised?: boolean) {
    if (pointed && pointed !== crest && !pointed.isDestroyed()) {
      pointed.highlightOff();
    }
    pointed = crest;
    crest?.highlightOn(raised ? gold : mint);
  }

  function startManual(play: BidTable, eligible: Eligible, seat: number, color: PlayerColor) {
    const { auction, bidder } = play;
    if (!eligible[seat] || bidder?.turn) {
      return false;
    }
    if (settling(play)) {
      printToColor('Finish the payment first.', color);
      return false;
    }
    auction.serial = (auction.serial ?? 0) + 1;
    auction.current = `manual:${auction.serial}`;
    play.bidder = open(auction.current, seat);
    play.bidder.manualStep = play.phaseStep;
    return true;
  }

  // Until the clock starts, losing the last bidder only clears the pointer.
  function preview(play: BidTable, lot: string, eligible: Eligible, opener?: number) {
    let bid = play.bidder;
    if (bid?.lot !== lot) {
      bid = open(lot, nextSeat(play, eligible, bid?.opener));
      play.bidder = bid;
      play.auction.nextOpener = undefined;
    } else if (!bid.turn || !eligible[bid.turn]) {
      bid.turn = nextSeat(play, eligible, bid.turn) ?? undefined;
    }
    bid.opener = bid.turn;
    if (opener !== undefined) {
      chooseOpener(play, bid, opener, eligible);
    }
    pointAt(bid.turn ? eligible[bid.turn]?.faction : undefined);
  }

  function currentTurn(
    play: BidTable,
    eligible: Eligible,
    lot?: string,
    paid?: Receipt,
    action?: Action
  ): Turn | undefined {
    const bid = play.bidder;
    const opened = action === 'start';
    if (!lot) {
      if (!bid) {
        return undefined;
      }
      clearLot(bid);
      return { bid, opened };
    }
    if (paid) {
      return { bid: restoreSale(lot, bid, paid), opened };
    }
    if (bid?.lot !== lot || (!bid.opener && !bid.unsold && Object.keys(eligible).length > 0)) {
      const choice = play.auction.nextOpener;
      const chosen = choice && choice.lot !== lot && eligible[choice.seat] ? choice.seat : undefined;
      return { bid: open(lot, chosen ?? nextSeat(play, eligible, bid?.opener)), opened: true };
    }
    const event = !bid.paused && action !== 'moderate' ? reconcile(play, bid, eligible) : undefined;
    return { bid, opened, event };
  }

  function applyBid(play: BidTable, eligible: Eligible, turn: Turn, { action, value, color, won }: BidRequest) {
    const { bid } = turn;
    if (bid.paused) {
      if (color) {
        printToColor('Bidding is paused.', color);
      }
      return undefined;
    }
    if (action === 'finish' && won && bid.high) {
      cancel();
      return seats()[bid.high - 1];
    }
    if (!bid.turn) {
      return undefined;
    }
    if (action === 'finish' || action === 'timeout') {
      turn.event = advance(play, bid, eligible, action);
    } else if (typeof value === 'number') {
      change(bid, action === 'type' ? value : (bid.amount ?? 0) + value);
    }
    return undefined;
  }

  function applyAction(play: BidTable, eligible: Eligible, turn: Turn, request: BidRequest) {
    const { bid } = turn;
    const { action, value, color, won, paid, stations, update } = request;
    if (action === 'opener') {
      if (!turn.opened && typeof value === 'number') {
        chooseOpener(play, bid, value, eligible);
      }
      return undefined;
    }
    if (action === 'moderate') {
      if (!paid && !bid.unsold && typeof value === 'string' && color) {
        const result = moderate(play, bid, eligible, value, color);
        turn.bid = result.bid;
        turn.event = result.event;
        turn.opened = !!result.opened;
        cancel();
      }
      return undefined;
    }
    if (action === 'pay' && won && !paid && color && stations) {
      select(play, bid, color, value, stations, update);
      return undefined;
    }
    return applyBid(play, eligible, turn, request);
  }

  function saveTurn(
    play: BidTable,
    eligible: Eligible,
    { bid, opened, event }: Turn,
    previous?: number,
    paid?: Receipt,
    stations?: Stations
  ) {
    play.bidder = bid;
    if (opened) {
      play.auction.nextOpener = undefined;
    }
    if (!bid.turn) {
      bid.paused = undefined;
    }
    if (bid.lot) {
      bid.seconds ??= duration;
    }
    /* A sole bidder can edit until they confirm. Losing the last challenger ends a contested bid. */
    if (bid.start && !bid.paused) {
      bid.start.solo = challengers(bid, eligible).length === 0;
    }
    if (
      bid.lot &&
      !bid.turn &&
      !bid.high &&
      !paid &&
      ((previous && bid.opener) || (!bid.opener && allFull(stations)))
    ) {
      bid.unsold = true;
    }
    recordHistory(play, bid, !opened && event, opened);
    pointAt(bid.turn ? eligible[bid.turn]?.faction : undefined, !!bid.start);
  }

  function reset(play: BidTable) {
    if (play.auction !== undefined) {
      play.auction.nextOpener = undefined;
    }
    recordHistory(play);
    pointAt();
    play.bidder = undefined;
    cancel();
  }

  function checkPayment(play: BidTable, lot?: string, action?: Action) {
    const bid = play.bidder;
    const paid = receipt(play, lot);
    const won = !!lot && sold(bid) && bid.lot === lot && bid.amount > 0;
    if (!won || paid || action === 'reset') {
      cancel();
    }
    return { paid, won };
  }

  function sync(
    play: BidTable,
    eligible?: Eligible,
    action?: Action,
    color?: PlayerColor,
    value?: string | number,
    stations?: Stations,
    update?: Refresh
  ) {
    const { auction } = play;
    if (!eligible || !play.tanks) {
      reset(play);
      return undefined;
    }
    if (auction.nextOpener && auction.nextOpener.step !== play.phaseStep) {
      auction.nextOpener = undefined;
    }
    const lot = auction.current;
    const bid = play.bidder;
    if (lot && auction.prepared !== undefined) {
      preview(play, lot, eligible, action === 'opener' && typeof value === 'number' ? value : undefined);
      return undefined;
    }
    const previous = bid?.turn;
    const { paid, won } = checkPayment(play, lot, action);
    const turn = currentTurn(play, eligible, lot, paid, action);
    if (!turn) {
      return undefined;
    }
    /* A hand can fill on the same frame as a click. Never give that click to the next seat. */
    let winner: PlayerSeatColor | undefined;
    if (action && action !== 'start' && action !== 'crest' && action !== 'reset' && previous === turn.bid.turn) {
      winner = applyAction(play, eligible, turn, { action, value, color, stations, update, won, paid });
    }
    saveTurn(play, eligible, turn, previous, paid, stations);
    return winner;
  }

  return {
    maximum,
    duration,
    nextSeat,
    canOpen,
    paymentStatus,
    cancel,
    manual,
    choosing,
    settling,
    pickerTurn,
    handoff,
    startManual,
    sync,
  };
}
