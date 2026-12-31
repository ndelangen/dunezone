import { wrap } from './animation';
import * as motion from './motion';
import type { WheelFlips } from './wheelFlips';
import { manualStrength } from './wheelGeometry';
import { instructions } from './wheelModel';
import { committed, display, frozen, identify } from './wheelState';
import type { Dial, Paint, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

export type WheelControls = ReturnType<typeof createWheelControls>;

export function createWheelControls(
  { plan, forces, spice, table }: WheelServices,
  paint: Paint,
  { privateDraft, canHandle }: Station,
  { request }: WheelFlips
) {
  function set(object: GObject, play: WheelPlay, owner: string, mode: string, value: number) {
    play.wheels ??= {};
    const dial: Dial = play.wheels[owner] ?? { value: 0 };
    dial.value = manualStrength(mode, value, !!dial.counts);
    play.wheels[owner] = dial;
    paint(object, owner, dial, play);
    plan.change(object, owner);
  }

  function commit(
    object: GObject,
    color: PlayerColor,
    play: WheelPlay,
    amount?: number,
    step?: number,
    flip?: boolean
  ) {
    const [owner, index] = forces.identify(object);
    if (!owner) {
      return false;
    }
    const binding = play.dials?.[owner];
    if (!binding || owner !== color) {
      return true;
    }
    play.wheels ??= {};
    const old: Dial = play.wheels[owner] ?? { value: 0 };
    if (frozen(old)) {
      return true;
    }
    for (const wheel of getObjects()) {
      if (identify(wheel)?.owner === owner) {
        let dial: Dial | undefined;
        let error: string | undefined;
        if (privateDraft(wheel, owner)) {
          const [edited, reason] = spice.edit(play, owner, binding, old, index, amount, step, flip);
          dial = edited;
          error = typeof reason === 'string' ? reason : undefined;
        } else {
          const [edited, reason] = forces.edit(binding, old, index, amount, step, flip);
          dial = edited;
          error = typeof reason === 'string' ? reason : undefined;
          if (dial) {
            spice.refund(play, owner);
          }
        }
        if (!dial) {
          if (error) {
            table.notify(error, color);
          }
          return true;
        }
        play.wheels[owner] = dial;
        paint(wheel, owner, dial, play);
        plan.change(wheel, owner);
        return true;
      }
    }
    return true;
  }

  function increment(object: GObject, color: PlayerColor, play: WheelPlay) {
    return commit(object, color, play, undefined, 1, false);
  }

  function number(object: GObject, color: PlayerColor, value: number, play: WheelPlay) {
    if (commit(object, color, play, value)) {
      return true;
    }
    const tag = identify(object);
    if (!tag) {
      return;
    }
    if (color === tag.owner && !frozen(play.wheels?.[tag.owner])) {
      set(object, play, tag.owner, tag.mode, value);
    }
    return true;
  }

  // A spin changes the private dial without turning the crest in view of the table.
  function tryRotate(
    object: GObject,
    flip: number,
    oldFlip: number,
    play: WheelPlay,
    color: PlayerColor,
    spin: number,
    oldSpin: number
  ) {
    if (display(object)) {
      return false;
    }
    const tag = identify(object);
    if (!tag) {
      const step = wrap(spin - oldSpin) > 180 ? -1 : 1;
      return !commit(object, color, play, undefined, step, flip !== oldFlip);
    }
    const { owner, mode } = tag;
    const dial = play.wheels?.[owner];
    if (!canHandle(object, owner, dial, color) || committed(dial, play)) {
      return false;
    }
    if (dial?.revealed) {
      return dial.payment?.status !== 'sending';
    }
    if (dial?.seal) {
      return flip !== oldFlip;
    }
    if (flip !== oldFlip) {
      return request(object, owner as PlayerSeatColor, play);
    }
    if (spin !== oldSpin) {
      const step = mode === 'advanced' ? 0.5 : 1;
      set(object, play, owner, mode, (dial?.value ?? 0) + (wrap(spin - oldSpin) > 180 ? -step : step));
    }
    return false;
  }

  // Locked wheels cannot rotate natively. Keep fractional changes in their context menus.
  function pin(wheel: GObject, play: WheelPlay) {
    const tag = identify(wheel);
    if (!tag) {
      return;
    }
    wheel.setLock(true);
    wheel.setDescription(instructions);
    wheel.clearContextMenu();
    const step = tag.mode === 'advanced' ? '0.5' : '1';
    const change = (color: PlayerColor, delta: number) => {
      if (color === tag.owner && wheel.interactable && !motion.busy(wheel)) {
        tryRotate(wheel, 0, 0, play, color, delta, 0);
      }
    };
    wheel.addContextMenuItem('Add ' + step + ' strength', (color) => change(color, 15));
    wheel.addContextMenuItem('Subtract ' + step + ' strength', (color) => change(color, -15));
  }

  return { increment, number, tryRotate, pin };
}
