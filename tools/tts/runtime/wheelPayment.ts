import { hasHolder } from './hands';
import { distanceSquared } from './wheelGeometry';
import { display, identify } from './wheelState';
import type { Dial, Paint, Payment, Piece, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

export type WheelPayment = ReturnType<typeof createWheelPayment>;

export function createWheelPayment({ seats, table, spice, payments }: WheelServices, paint: Paint, { room }: Station) {
  function offer(play: WheelPlay, wheel: GObject, pieces: Piece[], dial: Dial) {
    if (
      !payments.inBattle(play) ||
      !dial.counts ||
      dial.spice === undefined ||
      dial.spice <= 0 ||
      wheel.getGMNotes().endsWith(':basic') ||
      pieces.some((piece) => piece.kind === 'spice')
    ) {
      return;
    }
    dial.payment = { wheel: wheel.getGUID(), step: play.phaseStep, status: 'open' };
  }

  function paymentWheel(token: GObject, color: string, payment: Payment) {
    const wheel = getObjectFromGUID(payment.wheel);
    if (
      !wheel ||
      (display(wheel) ?? identify(wheel))?.owner !== color ||
      hasHolder(wheel.held_by_color) ||
      table.inHandOrHidden(wheel) ||
      !room(wheel)
    ) {
      return undefined;
    }
    if (distanceSquared(token.getPosition(), wheel.getPosition()) > (1.72 * wheel.getScale().x) ** 2) {
      return undefined;
    }
    return wheel;
  }

  function battlePayment(token: GObject, play: WheelPlay, actor: PlayerColor) {
    const seat = payments.battleSeat(token, actor);
    if (seat === undefined) {
      return undefined;
    }
    const color = seats()[seat - 1];
    const dial = play.wheels?.[color];
    const payment = dial?.payment;
    if (!dial?.revealed || !payment || payment.step !== play.phaseStep || !payments.inBattle(play)) {
      return undefined;
    }
    const wheel = paymentWheel(token, color, payment);
    if (!wheel) {
      return undefined;
    }
    return { seat, color, dial, payment, wheel };
  }

  function settle(token: GObject, play: WheelPlay, actor: PlayerColor) {
    const target = battlePayment(token, play, actor);
    if (!target) {
      return undefined;
    }
    const { seat, color, dial, payment, wheel } = target;
    payments.home(token, play, seat);
    if (payment.status !== 'open') {
      return true;
    }
    const status = (value: Payment['status']) => {
      payment.status = value;
      if (!wheel.isDestroyed() && play.wheels?.[color] === dial) {
        paint(wheel, color, dial, play);
      }
    };
    status('sending');
    const started = payments.bank(seat, dial.spice!, (delivered) => {
      if (delivered === dial.spice) {
        status('paid');
        printToAll(color + ' paid ' + delivered + ' spice to the bank for battle.');
      } else {
        status('check');
        printToAll(color + ' paid ' + delivered + ' of ' + dial.spice + ' spice. Check the balance by hand.');
      }
    });
    if (!started) {
      status('open');
    }
    return true;
  }

  function manual(play: WheelPlay, color: string) {
    const dial = play.wheels?.[color];
    if (dial?.opening) {
      dial.opening.battleStep = undefined;
      spice.refund(play, color);
    }
    if (dial?.payment?.status === 'open') {
      dial.payment.status = 'manual';
      const wheel = getObjectFromGUID(dial.payment.wheel);
      if (wheel) {
        paint(wheel, color, dial, play);
      }
    }
  }

  function phase(play: WheelPlay) {
    for (const color in play.wheels ?? {}) {
      manual(play, color);
      if (!payments.inBattle(play)) {
        spice.refund(play, color);
      }
    }
  }

  return { offer, settle, manual, phase };
}
