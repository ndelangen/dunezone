import { hasHolder, seatOf } from './hands';
import { cleanName } from './label';

const labels = {
  current: 'the current lot',
  waiting: 'the waiting pile',
  treachery: 'the treachery draw pile',
};
type Slot = keyof typeof labels;
type Target = Pick<GObject, 'type' | 'is_face_down' | 'getGUID'> & { held_by_color?: GObject['held_by_color'] | '' };
export type BidSlots = Partial<Record<Slot, Target>> & { conflicts: Partial<Record<Slot, boolean>> };
type PeekEvent = { color: PlayerColor; action: 'peek' | 'search'; slot: Slot; card?: string; number?: number };
type PeekAudit = { step?: number; events: PeekEvent[]; cards: Record<string, number[]> };

export type BidEvent = { seat: number; timeout?: boolean } & (
  | { kind: 'bid'; amount: number }
  | { kind: 'skip' | 'pass' | 'back' }
);
type HistoryEntry = {
  number?: number;
  opener?: number;
  events: BidEvent[];
  peeks: number[];
  peekAfter?: number[];
  interrupted?: boolean;
  restarted?: boolean;
  unsold?: boolean;
  winner?: number;
  amount?: number;
};

export type Auction = {
  current?: string;
  order?: { step?: number; waiting?: { guid: string }; treachery?: { guid: string } };
  lotStep?: number;
  lotGuid?: string;
  number?: number;
  history?: HistoryEntry[];
  peeks?: PeekAudit;
};
export type BidPlay = {
  phaseStep?: number;
  tanks?: readonly { seat: number; name?: string }[];
  auction?: Auction;
};
export type Bid = { lot?: string; opener?: number; turn?: number; high?: number; amount?: number; unsold?: boolean };

const pileSlots = ['waiting', 'treachery'] as const;
const tableSlots = ['current', ...pileSlots] as const;

function guidOf(object: Target) {
  const guid = object.getGUID();
  return guid === '' ? undefined : guid;
}

/* Once a card leaves its well, only the saved deal can tell us where it came from. */
function heldSlot(object: Target, auction: Auction, step: number | undefined) {
  const guid = guidOf(object);
  if (!guid) {
    return undefined;
  }
  if (object.type === 'Card' && auction.current === guid) {
    return 'current';
  }
  const order = auction.order;
  if (order && order.step === step) {
    return pileSlots.find((slot) => order[slot]?.guid === guid);
  }
  return undefined;
}

function slotOf(object: Target, auction: Auction, step: number | undefined, slots: BidSlots) {
  const held = hasHolder(object.held_by_color) ? heldSlot(object, auction, step) : undefined;
  return held ?? tableSlots.find((slot) => slots[slot] === object && !slots.conflicts[slot]);
}

function reader(play: BidPlay, seats: readonly PlayerSeatColor[], player: PlayerColor | Pick<Player, 'color'>) {
  const color = typeof player === 'string' ? player : player.color;
  const seat = seatOf(seats, color);
  const name = play.tanks?.find((row) => row.seat === seat)?.name;
  const actor = name === undefined ? color : `${cleanName(name, 'preserve')} (${color})`;
  return { color, seat, actor };
}

const verbs: Partial<Record<string, Partial<Record<PeekEvent['action'], string>>>> = {
  Card: { peek: 'peeked at' },
  Deck: { peek: 'peeked under', search: 'searched' },
};

function inspection(object: Target, action: string) {
  if (action !== 'search' && action !== 'peek') {
    return undefined;
  }
  const verb = verbs[object.type]?.[action];
  if (verb && object.is_face_down) {
    return { action, verb } as const;
  }
  return undefined;
}

function currentAudit(auction: Auction, step: number | undefined) {
  if (!auction.peeks || auction.peeks.step !== step) {
    auction.peeks = { step, cards: {}, events: [] };
  }
  return auction.peeks;
}

function rememberReader(audit: PeekAudit, guid: string, seat: number | undefined) {
  const readers = (audit.cards[guid] ??= []);
  if (seat !== undefined && !readers.includes(seat)) {
    readers.push(seat);
  }
}

function lotNumber(auction: Auction, step: number | undefined, guid: string) {
  if (auction.lotStep === step && auction.lotGuid === guid) {
    return auction.number;
  }
  return undefined;
}

function recordPeek(
  { auction, step }: { auction: Auction; step?: number },
  object: Target,
  event: PeekEvent,
  seat: number | undefined
) {
  const audit = currentAudit(auction, step);
  const guid = object.type === 'Card' ? guidOf(object) : undefined;
  if (guid) {
    event.card = guid;
    rememberReader(audit, guid, seat);
    if (event.slot === 'current') {
      event.number = lotNumber(auction, audit.step, guid);
    }
  }
  audit.events.push(event);
  return event;
}

function subject(event: PeekEvent) {
  if (event.number !== undefined) {
    return `lot ${event.number}`;
  }
  const pile = labels[event.slot];
  return event.card && event.slot !== 'current' ? `the card in ${pile}` : pile;
}

type Inspection = {
  object: Target;
  player: PlayerColor | Pick<Player, 'color'>;
  action: string;
};

/** A deck peek identifies the pile. TTS only identifies a card when a player peeks at it separately. */
export function observe(
  play: BidPlay,
  { object, player, action }: Inspection,
  slots: BidSlots,
  seats: readonly PlayerSeatColor[]
) {
  const { auction, phaseStep } = play;
  const notice = inspection(object, action);
  if (!auction || !notice) {
    return false;
  }
  const slot = slotOf(object, auction, phaseStep, slots);
  if (!slot) {
    return false;
  }
  const { seat, actor, color } = reader(play, seats, player);
  const event = recordPeek({ auction, step: phaseStep }, object, { color, action: notice.action, slot }, seat);
  printToAll(`${actor} ${notice.verb} ${subject(event)}.`);
  return true;
}

export function names(play: BidPlay, lotGuid: string) {
  const audit = play.auction?.peeks;
  return audit && audit.step === play.phaseStep ? (audit.cards[lotGuid] ?? []) : [];
}

function interrupt(entry: HistoryEntry | undefined) {
  if (!entry || entry.unsold) {
    return;
  }
  if (entry.winner === undefined) {
    entry.interrupted = true;
  }
}

function currentHistory(auction: Auction, step: number | undefined) {
  if (auction.lotStep !== step) {
    auction.lotStep = step;
    auction.lotGuid = undefined;
    auction.number = 0;
    auction.history = undefined;
  }
  return auction.history ?? [];
}

function startLot(auction: Auction, lot: string, previous: HistoryEntry | undefined) {
  interrupt(previous);
  auction.lotGuid = lot;
  auction.number = (auction.number ?? 0) + 1;
}

function attempt(auction: Auction, history: HistoryEntry[], lot: string, opened?: boolean) {
  const previous = history.at(-1);
  if (auction.lotGuid !== lot) {
    startLot(auction, lot, previous);
  } else if (opened && previous?.opener !== undefined) {
    previous.restarted = true;
  } else if (previous !== undefined) {
    return previous;
  }
  const entry: HistoryEntry = { number: auction.number, events: [], peeks: [], peekAfter: [] };
  history.push(entry);
  auction.history = history;
  return entry;
}

function recordBid(entry: HistoryEntry, bid: Bid, event?: BidEvent | false) {
  entry.opener = bid.opener ?? entry.opener;
  if (event) {
    entry.events.push(event);
  }
}

function settle(entry: HistoryEntry, bid: Bid) {
  if (bid.unsold) {
    entry.unsold = true;
  } else if (bid.turn === undefined && bid.high !== undefined) {
    entry.winner = bid.high;
    entry.amount = bid.amount;
  }
}

function recordPeeks(entry: HistoryEntry, readers: number[]) {
  /* Old saves only list readers, so place those peeks before the first bid. */
  entry.peekAfter ??= entry.peeks.map(() => 0);
  for (let i = entry.peeks.length; i < readers.length; i++) {
    entry.peeks[i] = readers[i];
    entry.peekAfter[i] = entry.events.length;
  }
}

/** The public log keeps attempts under the same lot number and never includes a card ID. */
export function sync(play: BidPlay, bid?: Bid, event?: BidEvent | false, opened?: boolean) {
  const { auction, phaseStep } = play;
  if (!auction) {
    return;
  }
  const history = currentHistory(auction, phaseStep);
  if (bid?.lot === undefined) {
    interrupt(history.at(-1));
    return;
  }
  const entry = attempt(auction, history, bid.lot, opened);
  recordBid(entry, bid, event);
  settle(entry, bid);
  recordPeeks(entry, names(play, bid.lot));
}
