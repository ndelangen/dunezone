import { STORM_SPIN_MS } from '@shared/play/stormSpin';
import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Whether Place storm randomly is cooling down, and the press that starts the wait at once (#3049).
 * A random placement landing starts it too, for every viewer, so nobody draws again while the marker still spins;
 * one that had already landed when the control appeared starts none.
 */
export function useStormSpinCooldown(spinEventId: string | null): readonly [cooling: boolean, start: () => void] {
  /* Counts the waits started, so a second start during a wait runs the full time again. */
  const [waits, setWaits] = useState(0);
  const [cooling, setCooling] = useState(false);
  const start = useCallback(() => {
    setCooling(true);
    setWaits((count) => count + 1);
  }, []);
  const seen = useRef(spinEventId);
  useEffect(() => {
    if (spinEventId !== null && spinEventId !== seen.current) {
      seen.current = spinEventId;
      start();
    }
  }, [spinEventId, start]);
  useEffect(() => {
    if (waits === 0) {
      return undefined;
    }
    const timer = setTimeout(() => setCooling(false), STORM_SPIN_MS);
    return () => clearTimeout(timer);
  }, [waits]);
  return [cooling, start];
}
