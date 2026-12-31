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
    if (!bid || bid.lot !== lot) {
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
      if (auction !== undefined) {
        auction.nextOpener = undefined;
      }
      recordHistory(play);
      pointAt();
      play.bidder = undefined;
      cancel();
      return;
    }
    if (auction.nextOpener && auction.nextOpener.step !== play.phaseStep) {
      auction.nextOpener = undefined;
    }
    const lot = auction.current;
    let bid = play.bidder;
    if (lot && auction.prepared !== undefined) {
      preview(play, lot, eligible, action === 'opener' && typeof value === 'number' ? value : undefined);
      return;
    }
    const previous = bid?.turn;
    const paid = receipt(play, lot);
    const won = !!lot && sold(bid) && bid.lot === lot && bid.amount > 0;
    if (!won || paid || action === 'reset') {
      cancel();
    }
    let winner: PlayerSeatColor | undefined;
    let event: BidEvent | undefined;
    let opened = action === 'start';
    if (!lot) {
      if (!bid) {
        return;
      }
      clearLot(bid);
    } else if (paid) {
      bid = restoreSale(lot, bid, paid);
    } else if (!bid || bid.lot !== lot || (!bid.opener && !bid.unsold && Object.keys(eligible).length > 0)) {
      const choice = auction.nextOpener;
      const chosen = choice && choice.lot !== lot && eligible[choice.seat] ? choice.seat : undefined;
      bid = open(lot, chosen ?? nextSeat(play, eligible, bid?.opener));
      opened = true;
    } else if (!bid.paused && action !== 'moderate') {
      event = reconcile(play, bid, eligible);
    }
    // A hand can fill on the same frame as a click. Never give that click to the next seat.
    if (action && action !== 'start' && action !== 'crest' && action !== 'reset' && previous === bid.turn) {
      if (action === 'opener') {
        if (!opened && typeof value === 'number') {
          chooseOpener(play, bid, value, eligible);
        }
      } else if (action === 'moderate') {
        if (!paid && !bid.unsold && typeof value === 'string' && color) {
          const result = moderate(play, bid, eligible, value, color);
          bid = result.bid;
          event = result.event;
          opened = !!result.opened;
          cancel();
        }
      } else if (action === 'pay' && won && !paid && color && stations) {
        select(play, bid, color, value, stations, update);
      } else if (bid.paused) {
        if (color) {
          printToColor('Bidding is paused.', color);
        }
      } else if (action === 'finish' && won && bid.high) {
        cancel();
        winner = seats()[bid.high - 1];
      } else if (bid.turn) {
        if (action === 'finish' || action === 'timeout') {
          event = advance(play, bid, eligible, action);
        } else if (typeof value === 'number') {
          change(bid, action === 'type' ? value : (bid.amount ?? 0) + value);
        }
      }
    }

    play.bidder = bid;
    if (opened) {
      auction.nextOpener = undefined;
    }
    if (!bid.turn) {
      bid.paused = undefined;
    }
    if (bid.lot) {
      bid.seconds ??= duration;
    }
    // A sole bidder can edit until they confirm. Losing the last challenger ends a contested bid.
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
