import { useEffect, useRef, useState } from 'react';

/** A running cooldown as `LabeledAction` draws it: how long it lasts and the moment it ends, so a button mounted midway picks the drain up where it is. */
export type CooldownDrain = Readonly<{ durationMs: number; endsAt: number }>;

/**
 * A short rest after a press, for an action that must not run again straight away: placing spice, rolling the storm.
 *
 * Call `start` in the press handler, after the action has run.
 * While `cooling`, give the button a `disabledReason`, and hand `drain` to `LabeledAction`'s `cooldown` so the wait shows on the button.
 * Keep the hook in a component that stays mounted for as long as the limit should hold: a cooldown kept inside a panel is forgotten when the panel closes.
 *
 * This hook owns the timing and nothing visual.
 * One timeout ends the rest, so nothing re-renders while it runs;
 * a `start` during a rest begins it again from the full length.
 */
export function useCooldown(durationMs: number) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopTimer = () => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };
  useEffect(
    () => () => {
      stopTimer();
    },
    []
  );

  const start = () => {
    stopTimer();
    setEndsAt(Date.now() + durationMs);
    timer.current = setTimeout(() => {
      timer.current = null;
      setEndsAt(null);
    }, durationMs);
  };

  const drain: CooldownDrain | undefined = endsAt === null ? undefined : { durationMs, endsAt };
  return { cooling: endsAt !== null, drain, start };
}
