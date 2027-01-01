import type { Auction, Bid, BidPlay } from './bidHistory';
import { cleanName } from './label';

type Phase = { id: string; label?: string; before?: string };
type PaymentAuction = Auction & { prepared?: number; standalone?: { step: number } };
type PaymentBid = Bid & { manualStep?: number };
type Lot = { actor: number; number: number; kind: 'Card' | 'Lot'; history?: NonNullable<Auction['history']> };

export type PaymentPlay = BidPlay & {
  auction?: PaymentAuction;
  bidder?: PaymentBid;
  order?: NonNullable<BidPlay['tanks']>;
  opening?: { steps?: { title?: string }[]; index: number };
  turns?: { movement?: boolean; done: number[]; sequence: number[] };
  phases?: Phase[];
  suddenDeath?: boolean;
  battleSerial?: number;
  paymentTurn?: number;
};

function clean(text = '') {
  return cleanName(text, 'collapse');
}

function matchesLot(auction: PaymentAuction, bid: PaymentBid, step?: number) {
  const { lot } = bid;
  if (lot === undefined || lot !== auction.current) {
    return false;
  }
  return auction.lotStep === step && auction.lotGuid === lot;
}

/* A winning bid still identifies the card until another lot opens. */
function bidderForLot(auction: PaymentAuction, bid: PaymentBid, step?: number) {
  if (bid.unsold || auction.prepared !== undefined) {
    return undefined;
  }
  if (matchesLot(auction, bid, step)) {
    return bid.turn ?? bid.high;
  }
  return undefined;
}

function lotKind(phase: Phase, auction: PaymentAuction, bid: PaymentBid, step?: number) {
  const bidding = phase.id === 'bidding' && phase.before === undefined;
  if (bid.manualStep === undefined) {
    return bidding ? 'Card' : undefined;
  }
  if (bid.manualStep !== step) {
    return undefined;
  }
  if (bidding || auction.standalone?.step === step) {
    return 'Lot';
  }
  return undefined;
}

function lot(play: PaymentPlay, phase: Phase): Lot | undefined {
  const { auction, bidder: bid, phaseStep } = play;
  if (!auction || !bid) {
    return undefined;
  }
  const { number = 0 } = auction;
  const actor = bidderForLot(auction, bid, phaseStep);
  if (actor === undefined || number < 1) {
    return undefined;
  }
  const kind = lotKind(phase, auction, bid, phaseStep);
  if (kind) {
    return { actor, number, kind, history: auction.history };
  }
  return undefined;
}

function currentPhase(play: PaymentPlay) {
  const { phases = [], phaseStep = 0 } = play;
  if (phases.length === 0) {
    return undefined;
  }
  const phase = phases[phaseStep % phases.length];
  const turn = 1 + Math.floor(phaseStep / phases.length);
  return { phase, turn, item: lot(play, phase) };
}

function phaseTitle(phase: Phase) {
  const title = clean(phase.label);
  const useId = title === '' || title === phase.id;
  if (phase.before !== undefined || !useId) {
    return title;
  }
  const words = clean(phase.id).replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function caption(prefix: string, title: string) {
  return title === '' ? prefix : `${prefix} · ${title}`;
}

function when(play: PaymentPlay) {
  const { opening } = play;
  const setup = opening?.steps?.[opening.index - 1];
  if (setup) {
    return caption('Setup', clean(setup.title));
  }
  const current = currentPhase(play);
  if (!current) {
    return undefined;
  }
  const { turn, phase, item } = current;
  const prefix = play.suddenDeath ? 'Sudden death' : `Turn ${turn}`;
  const stamp = caption(prefix, phaseTitle(phase));
  return item ? `${stamp} · ${item.kind} ${item.number}` : stamp;
}

function activeColor() {
  if (typeof Turns !== 'undefined' && Turns.enable) {
    return Turns.turn_color ?? '';
  }
  return '';
}

function movingSeat(turns: NonNullable<PaymentPlay['turns']>, order: PaymentPlay['order']) {
  const next = turns.sequence.find((id) => !turns.done.includes(id));
  return next === undefined ? undefined : order?.[next - 1]?.seat;
}

/* A restart keeps its public card number. The attempt and event counts
   distinguish later payments even when the same bidder acts again. */
function bidTurn(item: Lot) {
  const { actor, number, history = [] } = item;
  const event = history.at(-1)?.events?.length ?? 0;
  return { number, attempt: history.length, event, actor };
}

function paymentTurn(play: PaymentPlay) {
  const item = currentPhase(play)?.item;
  if (item) {
    return bidTurn(item);
  }
  const { turns, paymentTurn: event = 0 } = play;
  if (turns?.movement) {
    const actor = movingSeat(turns, play.order) ?? activeColor();
    return { number: 0, attempt: 0, event: turns.done.length, actor };
  }
  return { number: 0, attempt: 0, event, actor: activeColor() };
}

/* Existing pile memos store these eight fields in order. */
function group(play: PaymentPlay, seat: number) {
  const { number, attempt, event, actor } = paymentTurn(play);
  const { phaseStep = 0, opening, battleSerial = 0 } = play;
  return [seat, phaseStep, opening?.index ?? 0, battleSerial, number, attempt, event, actor].join(':');
}

function factionName(play: PaymentPlay, seat: number) {
  const { tanks = [], order = tanks } = play;
  for (const member of order) {
    const name = member.seat === seat ? clean(member.name) : '';
    if (name !== '') {
      return name;
    }
  }
  return undefined;
}

export function createPaymentLabel(seats: (this: void) => readonly PlayerSeatColor[]) {
  function faction(play: PaymentPlay, seat = 0) {
    if (seat === 0) {
      return 'the bank';
    }
    return factionName(play, seat) ?? seats()[seat - 1] ?? `Seat ${seat}`;
  }

  function name(play: PaymentPlay, seat?: number) {
    const stamp = when(play);
    const sender = `Spice from ${faction(play, seat)}`;
    return stamp ? `${sender}\n${stamp}` : sender;
  }
  return { faction, name, group };
}
