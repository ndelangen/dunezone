import type { SettlementServices } from './bidSettlement';
import { hasHolder, seatOf } from './hands';
import * as motion from './motion';
import { phaseAt } from './order';
import { bankSpot, close, createPaymentCases, findCase, isSpice, onBank, reserve } from './paymentCases';
import type { BankSettings } from './paymentCases';
import { createPaymentCrests, updateCrestText } from './paymentCrests';
import type { PaymentPlay } from './paymentLabel';
import { taggedSeat } from './ring';
import { quantity } from './spiceSpot';
import { plateSeat, recipient, well } from './spiceTags';
import type { createTableKit } from './tableKit';
import { vector } from './vector';

type Services = Pick<
  ReturnType<typeof createTableKit>,
  'pieces' | 'table' | 'seats' | 'seating' | 'ring' | 'spots' | 'shield' | 'label' | 'delivery'
>;
type TransferPlay = Parameters<Services['delivery']['plan']>[0];
type Play = TransferPlay & Parameters<Services['ring']['home']>[1] & { payments?: unknown };
type Confirm = Parameters<SettlementServices['auction']>[4];
type Target = { token: GObject; seat: number };
type Order = { amount: number } & ({ payee: number; confirm: Confirm } | { point: Vector });

type PhaseState = Pick<PaymentPlay, 'phases' | 'phaseStep'>;
function phase(play: PhaseState) {
  const step = phaseAt(play.phases, play.phaseStep ?? 0);
  return step?.before === undefined ? step?.id : undefined;
}

function inBattle(play: PhaseState) {
  return phase(play) === 'battle';
}

function resting(piece?: GObject): piece is GObject {
  return !!piece && !piece.isDestroyed() && !motion.busy(piece) && !hasHolder(piece.held_by_color);
}

/* Equal distances go to the last pile, as on saved tables. */
function nearestPile(token: GObject) {
  const p = token.getPosition();
  if (p.x ** 2 + p.z ** 2 > 15 ** 2) {
    return undefined;
  }
  let pile: GObject | undefined;
  let best = token.getScale().x ** 2;
  for (const other of getObjects()) {
    if (!hasHolder(other.held_by_color) && isSpice(other) && !motion.busy(other)) {
      const q = other.getPosition();
      const distance = (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
      if (distance <= best && q.x ** 2 + q.z ** 2 <= 15 ** 2) {
        pile = other;
        best = distance;
      }
    }
  }
  return pile;
}

export function createPayments(kit: Services, settings: BankSettings) {
  const { table, seats, seating, pieces, label, delivery, spots, ring, shield } = kit;
  const cases = createPaymentCases(kit, settings);
  const crests = createPaymentCrests(kit);

  function bind(piece: GObject, play: Play) {
    cases.bind(piece, (color, amount) => number(piece, color, amount, play));
  }

  function start(play: Play) {
    delete play.payments;
    spots.restore(play);
    for (const piece of getObjects()) {
      bind(piece, play);
      delivery.bind(piece);
      if (taggedSeat(piece.getGMNotes()) !== undefined) {
        piece.UI.setXml('');
        const description = piece.getData().Description ?? '';
        const updated = updateCrestText(description);
        if (updated !== description) {
          piece.setDescription(updated);
        }
      }
    }
  }

  function activeSeat(piece: GObject, color: PlayerColor) {
    const seat = taggedSeat(piece.getGMNotes());
    if (seat !== undefined && seats()[seat - 1] && table.participating(color)) {
      return seat;
    }
    return undefined;
  }

  function number(piece: GObject, color: PlayerColor, amount: number, play: Play) {
    const source = reserve(piece);
    if (source !== undefined) {
      cases.takeStack(piece, source, color, amount, play);
      return true;
    }
    const seat = activeSeat(piece, color);
    if (seat === undefined) {
      return false;
    }
    if (hasHolder(piece.held_by_color) && piece.held_by_color !== color) {
      return true;
    }
    const valid = amount >= 1 && amount % 1 === 0;
    if (!valid || phase(play) === 'choam-charity') {
      crests.setAmount(seat, piece, color);
      if (valid) {
        cases.charity(seat, amount, color);
      }
    } else {
      crests.setAmount(seat, piece, color, amount);
    }
    return true;
  }

  function rotate(piece: GObject, flip: number, oldFlip: number, play: Play, color: PlayerColor) {
    const seat = activeSeat(piece, color);
    if (seat === undefined) {
      return;
    }
    if (flip !== oldFlip) {
      if (phase(play) !== 'choam-charity') {
        return;
      }
      cases.charity(seat, 1, color);
    }
    Wait.frames(() => {
      if (!piece.isDestroyed()) {
        motion.home(piece, undefined, vector(0, ring.rotation(play, seat), oldFlip));
      }
    }, 16);
  }

  /* A typed order takes precedence over a battle payment. */
  function battleSeat(piece: GObject, color: PlayerColor) {
    const seat = activeSeat(piece, color);
    if (seat !== undefined && crests.typedAmount(seat, color, piece) === undefined) {
      return seat;
    }
    return undefined;
  }

  function receipt(play: PaymentPlay, sender: number, receiver: number, amount: number, confirm?: Confirm) {
    const from = label.faction(play, sender);
    const to = label.faction(play, receiver);
    const target = seats()[receiver - 1] ?? 'the bank';
    return (delivered: number, unsettled?: boolean) => {
      if (unsettled || delivered !== amount) {
        printToAll(`Check the transfer from ${from} to ${to}. ${delivered} of ${amount} spice moved.`);
      } else {
        printToAll(`${from} paid ${to} ${amount} spice.`);
      }
      confirm?.(delivered, unsettled ? undefined : target);
    };
  }

  function deliverToShield(coins: GObject, play: Play, from: number, to: number, color: PlayerColor) {
    const plan = delivery.plan(play, { from, to, color, moving: coins });
    if (!plan) {
      return;
    }
    const amount = quantity(coins);
    if (from === to) {
      delivery.move(coins, plan, (delivered, unsettled) => {
        if (unsettled || delivered !== amount) {
          table.notify('Check the spice by your shield.', color);
        }
      });
    } else {
      delivery.move(coins, plan, receipt(play, from, to, amount));
    }
  }

  function give(coins: GObject, { token, seat: to }: Target, play: Play, color: PlayerColor, onPlate = false) {
    if (!seats()[to - 1] || !resting(coins) || coins.getLock()) {
      return;
    }
    if (!onPlate && recipient(coins) === to) {
      delivery.collect(coins, to, color);
      return;
    }
    const from = seatOf(seats(), color);
    if (from === undefined || !seating.occupant(seats()[from - 1])) {
      return;
    }
    if (from === to && !onPlate) {
      delivery.collect(coins, to, color);
      return;
    }
    if (!resting(token) || table.privateZone(token)) {
      return;
    }
    deliverToShield(coins, play, from, to, color);
  }

  /* Bids use a chosen payee. A typed payment uses the crest's drop position. */
  function matchesOrder(order: Order, token: GObject, receiver?: number) {
    if ('payee' in order) {
      return order.payee === (receiver ?? 0);
    }
    return close(order.point, token.getPosition(), token.getScale().x);
  }

  function destination(order: Order, seat: number, color: PlayerColor) {
    let target: { token: GObject; receiver?: number } | undefined;
    for (const token of getObjects()) {
      const tag = token.getGMNotes();
      const receiver = taggedSeat(tag);
      const eligible = tag === 'dz:bank' || (receiver !== undefined && receiver !== seat);
      if (eligible && matchesOrder(order, token, receiver)) {
        if (target || hasHolder(token.held_by_color)) {
          if ('payee' in order) {
            table.notify("Check the recipient's token. No spice moved.", color);
          }
          return undefined;
        }
        target = { token, receiver };
      }
    }
    if (!target) {
      table.notify('Cancelled. No spice moved.', color);
    }
    return target;
  }

  function transfer(play: TransferPlay, seat: number, color: PlayerColor, order: Order) {
    const target = destination(order, seat, color);
    if (!target) {
      return undefined;
    }
    const source = findCase(seat, true);
    if (!resting(source)) {
      table.notify("Check the paying faction's spice case.", color);
      return undefined;
    }
    const { token, receiver } = target;
    const { amount } = order;
    const done = receipt(play, seat, receiver ?? 0, amount, 'confirm' in order ? order.confirm : undefined);
    if (receiver !== undefined) {
      if (!resting(findCase(receiver, true)) || table.privateZone(token)) {
        table.notify("Check the recipient's crest and spice case.", color);
        return undefined;
      }
      const indices = cases.selectSpice(source, amount, color);
      if (!indices) {
        return undefined;
      }
      const plan = delivery.plan(play, { from: seat, to: receiver, color });
      if (!plan) {
        return undefined;
      }
      delivery.draw({ source, indices, amount }, plan, done);
    } else if (!cases.withdraw(source, amount, color, token, done)) {
      return undefined;
    }
    /* A split payment replaces the wheel's offer for the full cost. */
    return seats()[seat - 1];
  }

  function auction(
    play: TransferPlay,
    seat: number,
    amount: number,
    payee: number,
    confirm: Confirm,
    color: PlayerColor
  ) {
    if (crests.typedAmount(seat, color) !== undefined) {
      table.notify('Flip the crest to cancel your typed payment first.', color);
      return undefined;
    }
    /* Only the owner sees why a transfer failed. */
    const owner = seats()[seat - 1];
    const started = transfer(play, seat, owner, { amount, payee, confirm });
    if (!started && color !== owner) {
      table.notify('Payment failed. No spice moved.', color);
    }
    return started;
  }

  function spiceTargets(p: Vector, color: PlayerColor) {
    let other: Target | undefined;
    let plate: Target | undefined;
    for (const token of getObjects()) {
      const tag = token.getGMNotes();
      const seat = taggedSeat(tag);
      if (seat !== undefined && close(p, token.getPosition(), token.getScale().x)) {
        if (seats()[seat - 1] === color) {
          return { own: { token, seat } };
        }
        other = { token, seat };
      }
      const owner = taggedSeat(tag, well) ?? plateSeat(tag);
      if (owner !== undefined && close(p, token.getPosition(), token.getScale().x)) {
        plate = { token, seat: owner };
      }
    }
    return { other, plate };
  }

  function returnToBank(piece: GObject, bank: GObject) {
    if (hasHolder(bank.held_by_color)) {
      return;
    }
    /* A drop on the bank's face can miss the native trigger. An infinite bag needs no restocking. */
    if (bank.type === 'Infinite') {
      piece.destruct();
    } else {
      pieces.deposit(piece, bank, delivery.clear);
    }
  }

  function dropSpice(piece: GObject, play: Play, color: PlayerColor) {
    const p = piece.getPosition();
    const { own, other, plate } = spiceTargets(p, color);
    if (own) {
      give(piece, own, play, color);
      return;
    }
    const bank = findCase();
    if (bank && onBank(piece, bank, p)) {
      returnToBank(piece, bank);
    } else if (other) {
      give(piece, other, play, color);
    } else if (plate && recipient(piece) === undefined) {
      give(piece, plate, play, color, true);
    }
  }

  function collectPile(
    piece: GObject,
    play: Play,
    seat: number,
    color: PlayerColor
  ): LuaMultiReturn<[PlayerSeatColor?, boolean?]> {
    const pile = nearestPile(piece);
    if (!pile) {
      return $multi();
    }
    ring.home(piece, play, seat);
    const purse = findCase(seat, true);
    if (purse) {
      pieces.deposit(pile, purse, delivery.clear);
    } else {
      table.notify("Check the faction's spice case.", color);
    }
    return $multi(undefined, true);
  }

  function drop(piece: GObject, play: Play, color: PlayerColor): LuaMultiReturn<[PlayerSeatColor?, boolean?]> {
    const seat = taggedSeat(piece.getGMNotes());
    if (seat !== undefined) {
      if (!seats()[seat - 1] || !table.participating(color)) {
        return $multi();
      }
      const amount = crests.typedAmount(seat, color, piece);
      if (amount !== undefined) {
        crests.setAmount(seat, piece, color);
        const point = piece.getPosition();
        ring.home(piece, play, seat);
        return $multi(transfer(play, seat, color, { amount, point }), true);
      }
      if (shield.read(play, seat, piece, color)) {
        ring.home(piece, play, seat);
        return $multi(undefined, true);
      }
      if (phase(play) === 'spice-collection') {
        return collectPile(piece, play, seat, color);
      }
    }
    if (isSpice(piece)) {
      dropSpice(piece, play, color);
    }
    return $multi();
  }

  return {
    bankData: cases.bankData,
    bankSpot,
    place: crests.place,
    cancel: crests.cancel,
    bind,
    start,
    tryRotate: crests.tryRotate,
    isSpice,
    accept: cases.accept,
    enter: cases.enter,
    number,
    rotate,
    battleSeat,
    inBattle,
    bank: cases.bank,
    home: ring.home,
    auction,
    drop,
  };
}
