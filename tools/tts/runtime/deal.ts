import { hasHolder, inHandOrHidden, zoneCount } from './hands';
import type { Ledger, Opening } from './openingState';

const names = { traitors: 'traitor', skills: 'Leader Skill', treachery: 'Treachery', fate: 'Fate' };
export type Kind = keyof typeof names;
type Recipient = Opening['players'][number];
type Target = { count: number; color: PlayerSeatColor; key: string };
export type Cards = {
  piles: GObject[];
  count: number;
  held: Partial<Record<PlayerSeatColor, number>>;
};

type Request = {
  kind: Kind;
  role: string;
  opening: Pick<Opening, 'players' | 'count'>;
  seat?: number;
  seats: readonly PlayerSeatColor[];
  dealt: Ledger;
  cards: Cards;
  stack: (this: void, cards: Cards, role: string) => GObject | undefined;
  count: (this: void, pile: GObject, role: string) => number;
  rescan: (this: void) => Cards | string;
  home: (this: void, pile: GObject, landed: (this: void) => void) => void;
  done: (this: void, problem?: string) => void;
};

function orderFor({ opening, seats, dealt, kind, cards }: Request, row: Recipient): Target | string | undefined {
  const key = String(row.seat);
  const count = { traitors: opening.count, skills: 2, fate: 1, treachery: row.count }[kind];
  if (count <= 0 || dealt[key] !== undefined) {
    return undefined;
  }
  const color = seats[row.seat - 1];
  if (zoneCount(color) < 1) {
    return 'A player has no hand zone.';
  }
  const present = cards.held[color] ?? 0;
  if (present >= count) {
    dealt[key] = present;
    return undefined;
  }
  if (present > 0) {
    return 'Check the deal and finish by hand.';
  }
  return { count, color, key };
}

function recipients(request: Request) {
  const { opening, seat } = request;
  const players = seat === undefined ? opening.players : opening.players.filter((row) => row.seat === seat);
  if (players.length === 0) {
    return 'Choose a faction at this table.';
  }
  const orders: Target[] = [];
  for (const row of players) {
    const order = orderFor(request, row);
    if (typeof order === 'string') {
      return order;
    }
    if (order) {
      orders.push(order);
    }
  }
  return orders;
}

/* Only quote a single public pile before the first deal. Later counts can reveal hands. */
function canShowCount({ seat, dealt, cards }: Request) {
  if (seat !== undefined || cards.piles.length !== 1) {
    return false;
  }
  return !Object.values(dealt).some((n) => n !== undefined) && !inHandOrHidden(cards.piles[0]);
}

function shortDeck(request: Request) {
  if (!canShowCount(request)) {
    return 'There are too few cards. Check the deck and finish by hand.';
  }
  const { cards, kind, opening } = request;
  const supply = `The ${names[kind]} deck has ${cards.count} ${cards.count === 1 ? 'card' : 'cards'}. `;
  if (kind === 'traitors' && cards.count >= opening.players.length) {
    const each = Math.floor(cards.count / opening.players.length);
    return supply + `Type ${each} over the gold phase icon, then click Deal.`;
  }
  return supply + 'Deal by hand or skip this deck.';
}

function preparePile(request: Request, orders: Target[]) {
  const { cards, kind, role } = request;
  const wanted = orders.reduce((total, order) => total + order.count, 0);
  if (wanted > cards.count) {
    return shortDeck(request);
  }
  if (kind === 'treachery' && cards.piles.length !== 1) {
    return 'Stack the treachery deck first.';
  }
  return request.stack(cards, role) ?? 'Stack the cards together first.';
}

function canDraw(piece: GObject | undefined): piece is GObject {
  if (!piece || piece.isDestroyed()) {
    return false;
  }
  if (piece.getLock() || !piece.is_face_down) {
    return false;
  }
  return !hasHolder(piece.held_by_color);
}

function dealFrom(request: Request, pile: GObject, orders: Target[]) {
  const { kind, dealt, done, role } = request;
  let total = request.cards.count;
  const wasDeck = total > 1;

  function ready(piece: GObject | undefined): piece is GObject {
    if (!canDraw(piece)) {
      return false;
    }
    return request.count(piece, role) === total && Math.max(1, piece.getQuantity()) === total;
  }

  function send(piece: GObject, target: Target) {
    if (!ready(piece)) {
      done('Check the last deal and finish by hand.');
      return false;
    }
    /* A save can outlive the native deal callback. Reserve the seat before issuing it. */
    dealt[target.key] = target.count;
    if (piece.deal(target.count, target.color) === false) {
      delete dealt[target.key];
      done('The hand transfer failed. Check the deck before dealing again.');
      return false;
    }
    total -= target.count;
    return true;
  }

  function complete() {
    Wait.frames(() => done(), 30);
  }

  function sendLastCard(target: Target) {
    const last = request.rescan();
    if (typeof last === 'string') {
      done(last);
      return;
    }
    if (last.count !== 1 || last.held[target.color] !== undefined) {
      done('Check the last card and finish by hand.');
      return;
    }
    if (send(last.piles[0], target)) {
      complete();
    }
  }

  function sendOrders() {
    for (const target of orders) {
      if (total === 1 && wasDeck) {
        /* The deck can disappear a few frames before its last card appears on the table. */
        Wait.frames(() => sendLastCard(target), 30);
        return;
      }
      if (!send(pile, target)) {
        return;
      }
    }
    complete();
  }

  function distribute() {
    if (!ready(pile)) {
      done('Check the deck before continuing.');
      return;
    }
    if (kind !== 'treachery' && wasDeck) {
      pile.shuffle();
    }
    sendOrders();
  }

  function moveToCenter() {
    if (!ready(pile)) {
      done('Stack the cards face down first.');
      return;
    }
    request.home(pile, () => Wait.frames(distribute, 12));
  }

  if (kind === 'treachery') {
    distribute();
    return;
  }
  Wait.frames(moveToCenter, 4);
}

export function start(request: Request) {
  const orders = recipients(request);
  if (typeof orders === 'string') {
    request.done(orders);
    return;
  }
  if (orders.length === 0) {
    request.done();
    return;
  }
  const pile = preparePile(request, orders);
  if (typeof pile === 'string') {
    request.done(pile);
    return;
  }
  dealFrom(request, pile, orders);
}
