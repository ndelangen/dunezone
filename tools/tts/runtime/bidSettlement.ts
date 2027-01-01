import type { BidTable, Receipt, Round, Stations } from './bidRound';

type Sale = Round & { lot: string; high: number; amount: number };
type Choice = { bid: Sale; seat: number; color: PlayerColor; actor: string | true; lot: string; price: number };
type Confirm = (this: void, delivered: number, recipient?: Receipt['recipient']) => void;
export type Refresh = (this: void, play: BidTable) => void;
export type SettlementServices = {
  viewer: (this: void, color: PlayerColor) => string | true | undefined;
  seats: (this: void) => readonly PlayerSeatColor[];
  auction: (
    this: void,
    play: BidTable,
    seat: number,
    amount: number,
    payee: number,
    confirm: Confirm,
    color: PlayerColor
  ) => PlayerSeatColor | undefined;
};

export function sold(bid?: Round): bid is Sale {
  return !!bid?.lot && !bid.turn && !!bid.high && bid.amount !== undefined;
}

export function receipt(
  play: { bidder?: Pick<Round, 'payment'>; auction: { payment?: Receipt }; phaseStep?: number },
  lot?: string
) {
  const payment = play.bidder?.payment ?? play.auction.payment;
  return payment && payment.lot === lot && payment.step === play.phaseStep ? payment : undefined;
}

// A manual lot keeps its own receipt so the physical card can still be claimed.
function record(play: BidTable, bid: Sale) {
  const owner = bid.manualStep !== undefined ? bid : play.auction;
  const payment: Receipt = {
    lot: bid.lot,
    step: play.phaseStep,
    winner: bid.high,
    amount: bid.amount,
    opener: bid.opener,
  };
  owner.payment = payment;
  return { owner, payment };
}

export function createBidSettlement(services: SettlementServices) {
  // Save the sale. Only the live delivery callback can confirm how much arrived.
  const paying = new Set<Receipt>();
  let choice: Choice | undefined;

  function paymentStatus(play: BidTable, bid: Round) {
    const payment = receipt(play, bid.lot);
    if (!payment) {
      return undefined;
    }
    if (paying.has(payment)) {
      return 'Paying';
    }
    return payment.recipient !== undefined ? 'Paid' : 'Check payment';
  }

  function cancel() {
    const close = choice !== undefined;
    choice = undefined;
    return close;
  }

  function manual(play: BidTable, color: PlayerColor) {
    const bid = play.bidder;
    if (sold(bid) && services.seats()[bid.high - 1] === color && !receipt(play, bid.lot)) {
      cancel();
      record(play, bid);
      return true;
    }
    return undefined;
  }

  function pay(play: BidTable, bid: Sale, payee: number, update: Refresh, color: PlayerColor) {
    const { owner, payment } = record(play, bid);
    paying.add(payment);
    function confirm(delivered: number, recipient?: Receipt['recipient']) {
      paying.delete(payment);
      if (delivered === bid.amount) {
        payment.recipient = recipient;
      }
      if (play.bidder === bid && receipt(play, bid.lot) === payment) {
        update(play);
      }
    }
    if (!services.auction(play, bid.high, bid.amount, payee, confirm, color)) {
      owner.payment = undefined;
      paying.delete(payment);
    }
  }

  function choosing(bid?: Round) {
    if (
      choice &&
      choice.bid === bid &&
      choice.lot === bid.lot &&
      choice.price === bid.amount &&
      !bid.turn &&
      choice.seat === bid.high &&
      choice.actor === services.viewer(choice.color)
    ) {
      return choice;
    }
    return undefined;
  }

  function settling(play: BidTable) {
    const bid = play.bidder;
    const payment = bid && receipt(play, bid.lot);
    return choosing(bid) ?? (payment && paying.has(payment));
  }

  function validPayee(value: number | string, winner: number, stations: Stations): value is number {
    return typeof value === 'number' && (value === 0 || (value !== winner && !!stations[String(value)]));
  }

  /* Any helper can open the picker. Charge only the winner's reserve. */
  function select(
    play: BidTable,
    bid: Round,
    color: PlayerColor,
    value: number | string | undefined,
    stations: Stations,
    update?: Refresh
  ) {
    if (!sold(bid)) {
      return;
    }
    const picker = choosing(bid);
    const actor = services.viewer(color);
    if (value === undefined) {
      if (!picker && actor !== undefined) {
        choice = { bid, color, actor, seat: bid.high, lot: bid.lot, price: bid.amount };
      }
      return;
    }
    if (picker?.color !== color) {
      return;
    }
    cancel();
    if (update && validPayee(value, bid.high, stations)) {
      pay(play, bid, value, update, color);
    }
  }

  return { paymentStatus, cancel, manual, choosing, settling, select };
}
