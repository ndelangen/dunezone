import type { WheelPlay, WheelServices } from './wheelState';

/*
 * The reveal pays the spice reserved behind the shield.
 * A manual payment before the disclosure returns that reservation, so the reveal stops and asks for a fresh ready.
 */
export function createWheelPayment({ spice, payments }: WheelServices) {
  function manual(play: WheelPlay, color: string) {
    const dial = play.wheels?.[color];
    if (dial?.opening) {
      spice.refund(play, color);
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

  return { manual, phase };
}
