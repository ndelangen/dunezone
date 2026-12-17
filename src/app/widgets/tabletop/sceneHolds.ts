import { createContext, use, useLayoutEffect } from 'react';

/**
 * What the table's opening waits on besides its first frames: a part that must be drawn before the frame lifts takes a hold.
 * A part stuck on the GPU asks for a new renderer: `startAfresh` answers whether one is coming, and a part it refuses offers its own retry.
 */
export type SceneHolds = Readonly<{ hold: () => () => void; startAfresh: (by: 'stall' | 'person') => boolean }>;

export const SceneHoldsContext = createContext<SceneHolds | null>(null);

/**
 * Keeps the table's opening waiting while `waiting` is true, so the frame lifts onto that part already drawn, not before it.
 * Taken in a layout effect, so the hold is in before the renderer's next frame can count towards the opening.
 */
export function useSceneHold(waiting: boolean) {
  const holds = use(SceneHoldsContext);
  useLayoutEffect(() => (waiting && holds ? holds.hold() : undefined), [waiting, holds]);
}

/** Starts the table on a new renderer, when it lets one start; null outside a table. */
export function useStartAfresh(): SceneHolds['startAfresh'] | null {
  return use(SceneHoldsContext)?.startAfresh ?? null;
}
