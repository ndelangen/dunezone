import { hasHolder } from './hands';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { vector } from './vector';
import type { WheelControls } from './wheelControls';
import type { WheelFlips } from './wheelFlips';
import { distanceSquared, leader, loose, onFan } from './wheelGeometry';
import type { WheelPayment } from './wheelPayment';
import { display, frozen, identify, pending } from './wheelState';
import type { Dial, Paint, Piece, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

export function createWheelDrop(
  { seats, forces, plan, planPieces, occupant, payments, spice }: WheelServices,
  paint: Paint,
  { privateOwner, canHandle }: Station,
  payment: WheelPayment,
  { together, withdraw }: WheelFlips,
  { increment }: WheelControls
) {
  function accept(container: GObject, object: GObject, play: WheelPlay) {
    /* Prevent TTS from combining overlapping cards into a deck. */
    const [disc] = forces.identify(object);
    if (disc || identify(object) || display(object) || identify(container)) {
      return false;
    }
    const [pieceOwner] = planPieces.owner(play, object);
    const [containerOwner] = planPieces.owner(play, container);
    return !pieceOwner && !containerOwner;
  }

  function kind(object: GObject, owner: string, mode: string): Piece['kind'] | undefined {
    const tag = object.getGMNotes() ?? '';
    const seat = taggedSeat(tag, 'dz:leader:');
    if (seat !== undefined && seats()[seat - 1] === owner) {
      return 'leader';
    }
    if (tag === 'dz:spice' && mode !== 'basic') {
      return 'spice';
    }
    if (object.type === 'Card' && tag !== 'dz:traitors') {
      return 'card';
    }
    return undefined;
  }

  function outsideWheel(object: GObject, wheel: GObject, piece: Piece['kind']) {
    const p = object.getPosition();
    const center = wheel.getPosition();
    const scale = wheel.getScale().x;
    return (
      distanceSquared(p, center) > (2.25 * scale) ** 2 &&
      (piece !== 'card' || !onFan(p.x - center.x, p.z - center.z, scale, wheel.getRotation().y))
    );
  }

  function receiveRevealed(object: GObject, wheel: GObject, piece: Piece['kind'], play: WheelPlay, owner: string) {
    if (piece === 'card') {
      return undefined;
    }
    if (piece === 'spice') {
      payment.manual(play, owner);
    }
    const point = piece === 'leader' ? leader : loose;
    motion.home(
      object,
      wheel.positionToWorld(vector(point.x, -0.34, point.z)),
      piece === 'leader' ? [0, 180, object.is_face_down ? 180 : 0] : undefined
    );
    return true;
  }

  function fundDrop(play: WheelPlay, owner: string, wheel: GObject, dial?: Dial) {
    spice.refund(play, owner);
    const binding = play.dials?.[owner];
    if (dial?.spice !== undefined && dial.spice > 0 && binding && play.wheels) {
      const [funded] = spice.edit(play, owner, { binding, old: dial, index: 0, amount: dial.spice });
      if (funded) {
        play.wheels[owner] = funded;
        paint(wheel, owner, funded, play);
      }
    }
  }

  function dropKind(object: GObject, owner: string, mode: string, dial?: Dial) {
    const piece = kind(object, owner, mode);
    if ((dial?.revealed || dial?.opening) && mode !== 'basic' && payments.isSpice(object)) {
      return 'spice';
    }
    return piece;
  }

  function dropTarget(object: GObject, wheel: GObject, play: WheelPlay, color: PlayerColor) {
    const tag = identify(wheel) ?? display(wheel);
    if (!tag) {
      return undefined;
    }
    const { owner, mode } = tag;
    const dial = play.wheels?.[owner];
    if (!canHandle(wheel, owner, dial, color) || (dial?.station && wheel.getGUID() !== dial.floating)) {
      return undefined;
    }
    const piece = dropKind(object, owner, mode, dial);
    if (!piece || outsideWheel(object, wheel, piece)) {
      return undefined;
    }
    return { owner, dial, piece };
  }

  function receive(object: GObject, wheel: GObject, play: WheelPlay, color: PlayerColor) {
    const target = dropTarget(object, wheel, play, color);
    if (!target) {
      return undefined;
    }
    const { owner, dial, piece } = target;
    if (dial?.opening) {
      if (piece === 'spice' && !dial.opening.home) {
        payment.manual(play, owner);
      }
      return undefined;
    }
    if (dial?.revealed) {
      return receiveRevealed(object, wheel, piece, play, owner);
    }
    if (privateOwner(wheel) !== owner || frozen(dial) || !planPieces.add(play, owner, wheel, object, piece)) {
      return undefined;
    }
    if (piece === 'spice') {
      fundDrop(play, owner, wheel, dial);
    }
    plan.change(wheel, color);
    return true;
  }

  function dropDisc(object: GObject, play: WheelPlay, owner: PlayerColor) {
    const p = object.getPosition();
    for (const wheel of getObjects()) {
      if (
        identify(wheel)?.owner === owner &&
        !hasHolder(wheel.held_by_color) &&
        !wheel.is_face_down &&
        privateOwner(wheel) === owner &&
        distanceSquared(p, wheel.getPosition()) <= (2.25 * wheel.getScale().x) ** 2
      ) {
        return increment(object, owner, play);
      }
    }
    return undefined;
  }

  function drop(object: GObject, play: WheelPlay, color: PlayerColor) {
    const [discOwner] = forces.identify(object);
    if (discOwner) {
      if (color === discOwner) {
        dropDisc(object, play, color);
      }
      return forces.home(object, play);
    }
    if (payment.settle(object, play, color)) {
      return true;
    }
    const owner = identify(object)?.owner;
    if (owner) {
      /* Right a wheel knocked over in transit without exposing a hidden plan. */
      const dial = play.wheels?.[owner];
      if (dial?.pledge || dial?.opening) {
        return true;
      }
      const waiting = pending(play, owner);
      if (waiting && !together(waiting.seal)) {
        withdraw(play, waiting.first, waiting.dial, true);
      }
      const seat = owner as PlayerSeatColor;
      const actor = occupant(seat);
      motion.home(object, undefined, [0, object.getRotation().y, frozen(dial) ? 180 : 0], () => {
        if (color === owner && actor && actor === occupant(seat)) {
          plan.change(object, owner);
        }
      });
      return true;
    }
    for (const wheel of getObjects()) {
      if (receive(object, wheel, play, color)) {
        return true;
      }
    }
    return undefined;
  }

  return { accept, drop };
}
