import { hasHolder } from './hands';
import * as motion from './motion';
import { distanceSquared } from './wheelGeometry';
import type { WheelReveal } from './wheelReveal';
import { committed, identify, pending } from './wheelState';
import type { Dial, Flip, Paint, Seal, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

export type WheelFlips = ReturnType<typeof createWheelFlips>;

function beside(a: GObject, b: GObject) {
  const reach = 2.25 * (a.getScale().x + b.getScale().x) + 1.5;
  return distanceSquared(a.getPosition(), b.getPosition()) <= reach ** 2;
}

export function createWheelFlips(
  { planPieces, table }: WheelServices,
  paint: Paint,
  { room, canHandle, privateOwner }: Station,
  { commit }: WheelReveal
) {
  /* Native requests and rotation events for different players can arrive interleaved. */
  const flips: Partial<Record<string, Flip>> = {};

  function together(seal: Seal) {
    const a = getObjectFromGUID(seal.wheel);
    const b = getObjectFromGUID(seal.other);
    return (
      a &&
      b &&
      identify(b)?.owner === seal.opponent &&
      beside(a, b) &&
      room(a) &&
      room(b) &&
      !privateOwner(a) &&
      !privateOwner(b)
    );
  }

  function withdraw(play: WheelPlay, owner: string, dial: Dial, turnBack: boolean) {
    const wheel = dial.seal && getObjectFromGUID(dial.seal.wheel);
    planPieces.lock(play, owner, false);
    dial.seal = undefined;
    if (wheel) {
      paint(wheel, owner, dial);
      if (turnBack && !hasHolder(wheel.held_by_color)) {
        motion.home(wheel, undefined, [0, wheel.getRotation().y, 0]);
      }
    }
    printToAll(owner + ' withdrew. Both plans stay hidden.');
  }

  /*
   * A lone wheel can reveal.
   * A player between two opponents must pick one first.
   */
  function neighbor(object: GObject, owner: string, play: WheelPlay) {
    let candidate: GObject | undefined;
    for (const other of getObjects()) {
      const color = identify(other)?.owner;
      if (color && color !== owner && beside(object, other) && !privateOwner(other)) {
        const dial = play.wheels?.[color];
        if (!dial?.revealed && !dial?.opening) {
          if (candidate || hasHolder(other.held_by_color) || pending(play, color)) {
            return { ambiguous: true };
          }
          candidate = other;
        }
      }
    }
    return { other: candidate };
  }

  type Waiting = NonNullable<ReturnType<typeof pending>>;

  function validSeal(play: WheelPlay, { first, seal, dial }: Waiting) {
    if (together(seal) && planPieces.signature(play, first, true) === seal.inventory) {
      return true;
    }
    withdraw(play, first, dial, true);
    return false;
  }

  /*
   * An absent opponent permits a solo flip.
   * Return false to reject a broken pairing.
   */
  function partner(object: GObject, owner: PlayerColor, play: WheelPlay): GObject | false | undefined {
    const waiting = pending(play, owner);
    if (!waiting) {
      const match = neighbor(object, owner, play);
      if (match.ambiguous) {
        table.notify('Set just the two opposing wheels side by side.', owner);
        return false;
      }
      return match.other;
    }
    if (!validSeal(play, waiting)) {
      return false;
    }
    const { seal } = waiting;
    const other = getObjectFromGUID(seal.wheel);
    if (seal.other !== object.getGUID() || !other || hasHolder(other.held_by_color)) {
      return false;
    }
    return other;
  }

  function request(object: GObject, owner: PlayerColor, play: WheelPlay) {
    flips[owner] = undefined;
    if (play.battle) {
      return false;
    }
    if (privateOwner(object) || hasHolder(object.held_by_color)) {
      table.notify('Set the wheel down outside the shield before flipping it.', owner);
      return false;
    }
    const other = partner(object, owner, play);
    if (other === false) {
      return false;
    }
    if (!room(object) || (other && !room(other))) {
      table.notify('Move the battle closer to the map so both plans stay in view.', owner);
      return false;
    }
    const inventory = planPieces.signature(play, owner);
    if (inventory === undefined) {
      return false;
    }
    flips[owner] = { wheel: object.getGUID(), other: other?.getGUID(), inventory };
    return true;
  }

  function cancel(object: GObject) {
    motion.home(object, undefined, [0, object.getRotation().y, 0]);
  }

  function sealedWheel(play: WheelPlay, waiting: Waiting, requested: Flip) {
    const { seal } = waiting;
    if (seal.wheel !== requested.other || seal.other !== requested.wheel || !validSeal(play, waiting)) {
      return undefined;
    }
    const sealed = getObjectFromGUID(seal.wheel);
    if (!sealed || hasHolder(sealed.held_by_color)) {
      return undefined;
    }
    return sealed;
  }

  function openOrSeal(object: GObject, owner: string, play: WheelPlay, dial: Dial, requested: Flip) {
    const waiting = pending(play, owner);
    if (waiting) {
      const sealed = sealedWheel(play, waiting, requested);
      if (!sealed) {
        cancel(object);
        return;
      }
      commit(sealed, waiting.first, waiting.dial, play, object);
      commit(object, owner, dial, play, sealed);
      return;
    }
    const { other, ambiguous } = neighbor(object, owner, play);
    if (ambiguous || requested.other !== other?.getGUID()) {
      cancel(object);
      return;
    }
    if (!other) {
      commit(object, owner, dial, play);
      return;
    }
    planPieces.lock(play, owner, true);
    const opponent = identify(other)!.owner;
    dial.seal = { wheel: requested.wheel, other: other.getGUID(), inventory: requested.inventory, opponent };
    play.wheels![owner] = dial;
    paint(object, owner, dial);
    printToAll(
      owner + ' sealed a plan. ' + opponent + ' can flip to reveal both. Flip the sealed wheel again to withdraw.'
    );
  }

  function consumeRequest(object: GObject, owner: string, play: WheelPlay) {
    const requested = flips[owner];
    flips[owner] = undefined;
    if (
      play.battle ||
      !requested ||
      requested.wheel !== object.getGUID() ||
      privateOwner(object) ||
      hasHolder(object.held_by_color) ||
      !room(object) ||
      requested.inventory !== planPieces.signature(play, owner)
    ) {
      return undefined;
    }
    return requested;
  }

  function rotate(object: GObject, flip: number, oldFlip: number, play: WheelPlay, color: PlayerColor) {
    const owner = identify(object)?.owner;
    if (!owner || flip === oldFlip) {
      return;
    }
    play.wheels ??= {};
    const dial: Dial = play.wheels[owner] ?? { value: 0 };
    if (!canHandle(object, owner, dial, color) || committed(dial, play)) {
      return;
    }
    if (dial.revealed) {
      dial.revealed = false;
      play.wheels[owner] = undefined;
      paint(object, owner);
      return;
    }
    if (dial.seal) {
      withdraw(play, owner, dial, false);
      return;
    }
    const requested = consumeRequest(object, owner, play);
    if (!requested) {
      cancel(object);
      return;
    }
    openOrSeal(object, owner, play, dial, requested);
  }

  return { request, rotate, together, withdraw };
}
