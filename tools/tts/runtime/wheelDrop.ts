import { hasHolder } from './hands';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { vector } from './vector';
import type { WheelControls } from './wheelControls';
import { distanceSquared, leader, loose, onFan } from './wheelGeometry';
import { display, frozen, identify } from './wheelState';
import type { Dial, Paint, Piece, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

export function createWheelDrop(
  { seats, forces, plan, planPieces, occupant, payments, spice }: WheelServices,
  paint: Paint,
  { privateOwner, canHandle }: Station,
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

  function kind(object: GObject, mode: string, revealedOwner?: string): Piece['kind'] | undefined {
    const tag = object.getGMNotes() ?? '';
    const seat = taggedSeat(tag, 'dz:leader:');
    if (seat !== undefined) {
      /**
       * Harkonnen can use a captured leader privately.
       * Keep the printed faction for public drops and returns.
       */
      const printed = seats()[seat - 1];
      return printed && (!revealedOwner || printed === revealedOwner) ? 'leader' : undefined;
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

  function receiveRevealed(object: GObject, wheel: GObject, piece: Piece['kind']) {
    if (piece === 'card') {
      return undefined;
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
    const piece = kind(object, mode, dial?.revealed ? owner : undefined);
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
      return undefined;
    }
    if (dial?.revealed) {
      return receiveRevealed(object, wheel, piece);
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
    /**
     * TTS can send a drop after a rejected pickup.
     * Leave the portrait on its wheel, clear of the reserve layout.
     */
    if (play.plans && object.getGMNotes()?.startsWith('dz:leader:')) {
      const [planned] = planPieces.owner(play, object);
      if (planned !== undefined) {
        return true;
      }
    }
    const [discOwner] = forces.identify(object);
    if (discOwner) {
      if (color === discOwner) {
        dropDisc(object, play, color);
      }
      return forces.home(object, play);
    }
    const owner = identify(object)?.owner;
    if (owner) {
      /* Right a wheel knocked over in transit without exposing a hidden plan. */
      const dial = play.wheels?.[owner];
      if (dial?.pledge || dial?.opening) {
        return true;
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
