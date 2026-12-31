import { hasHolder, inHandOrHidden, zoneCount } from './hands';

const names = { traitors: 'traitor', skills: 'Leader Skill', treachery: 'Treachery', fate: 'Fate' };
type Kind = keyof typeof names;
type Target = { count: number; color: PlayerSeatColor; key: string };
type Cards = {
  piles: GObject[];
  count: number;
  held: Partial<Record<PlayerSeatColor, number>>;
};

type Request = {
  kind: Kind;
  role: string;
  opening: { players: { seat: number; count: number }[]; count: number };
  seat?: number;
  seats: readonly PlayerSeatColor[];
  dealt: Partial<Record<string, number>>;
  cards: Cards;
  stack: (this: void, cards: Cards, role: string) => GObject | undefined;
  count: (this: void, pile: GObject, role: string) => number;
  rescan: (this: void) => LuaMultiReturn<[Cards | undefined, string?]>;
  home: (this: void, pile: GObject, landed: (this: void) => void) => void;
  done: (this: void, problem?: string) => void;
};

function recipients({ opening, seat, seats, dealt, kind, cards }: Request) {
  const orders: Target[] = [];
  // Only treachery uses each faction's own starting hand size.
  const fixedCount = { traitors: opening.count, skills: 2, fate: 1, treachery: undefined }[kind];
  let wanted = 0;
  let found = false;
  for (const row of opening.players) {
    if (seat === undefined || seat === row.seat) {
      found = true;
      const key = String(row.seat);
      const count = fixedCount ?? row.count;
      if (count > 0 && dealt[key] === undefined) {
        const color = seats[row.seat - 1];
        if (!color || zoneCount(color) < 1) {
          return 'A player has no hand zone.';
        }
        const present = cards.held[color] ?? 0;
        if (present >= count) {
          dealt[key] = present;
        } else if (present > 0) {
          return 'Check the deal and finish by hand.';
        } else {
          orders.push({ count, color, key });
          wanted += count;
        }
      }
    }
  }
  return found ? { orders, wanted } : 'Choose a faction at this table.';
}

function shortDeck({ seat, dealt, cards, kind, opening }: Request) {
  // Only quote a single public pile before the first deal. Later counts can reveal hands.
  if (
    seat !== undefined ||
    Object.values(dealt).some((n) => n !== undefined) ||
    cards.piles.length !== 1 ||
    inHandOrHidden(cards.piles[0])
  ) {
    return 'There are too few cards. Check the deck and finish by hand.';
  }
  const supply = `The ${names[kind]} deck has ${cards.count} ${cards.count === 1 ? 'card' : 'cards'}. `;
  if (kind === 'traitors' && cards.count >= opening.players.length) {
    const each = Math.floor(cards.count / opening.players.length);
    return supply + `Type ${each} over the gold phase icon, then click Deal.`;
  }
  return supply + 'Deal by hand or skip this deck.';
}

export function start(request: Request) {
  const { cards, kind, dealt, done, role } = request;
  const plan = recipients(request);
  if (typeof plan === 'string') {
    return done(plan);
  }
  const { orders, wanted } = plan;
  if (wanted === 0) {
    return done();
  }
  if (wanted > cards.count) {
    return done(shortDeck(request));
  }
  if (kind === 'treachery' && cards.piles.length !== 1) {
    return done('Stack the treachery deck first.');
  }
  const pile = request.stack(cards, role);
  if (!pile) {
    return done('Stack the cards together first.');
  }
  let total = cards.count;
  const wasDeck = total > 1;

  function ready(piece: GObject | undefined): piece is GObject {
    return (
      piece !== undefined &&
      !piece.isDestroyed() &&
      !piece.getLock() &&
      piece.is_face_down &&
      !hasHolder(piece.held_by_color) &&
      request.count(piece, role) === total &&
      Math.max(1, piece.getQuantity()) === total
    );
  }

  function send(piece: GObject, target: Target) {
    if (!ready(piece)) {
      done('Check the last deal and finish by hand.');
      return false;
    }
    // A save can outlive the native deal callback. Reserve the seat before issuing it.
    dealt[target.key] = target.count;
    if (piece.deal(target.count, target.color) === false) {
      dealt[target.key] = undefined;
      done('The hand transfer failed. Check the deck before dealing again.');
      return false;
    }
    total -= target.count;
    return true;
  }

  function complete() {
    Wait.frames(() => done(), 30);
  }

  function distribute() {
    if (!ready(pile)) {
      return done('Check the deck before continuing.');
    }
    if (kind !== 'treachery' && wasDeck) {
      pile.shuffle();
    }
    for (const target of orders) {
      if (total === 1 && wasDeck) {
        // The deck can disappear a few frames before its last card appears on the table.
        Wait.frames(() => {
          const [last, problem] = request.rescan();
          if (!last || last.count !== 1 || last.held[target.color] !== undefined) {
            return done(problem ?? 'Check the last card and finish by hand.');
          }
          if (send(last.piles[0], target)) {
            complete();
          }
        }, 30);
        return;
      }
      if (!send(pile, target)) {
        return;
      }
    }
    complete();
  }

  if (kind === 'treachery') {
    return distribute();
  }
  Wait.frames(() => {
    if (!ready(pile)) {
      return done('Stack the cards face down first.');
    }
    request.home(pile, () => Wait.frames(distribute, 12));
  }, 4);
}
