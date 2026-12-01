import { useSyncExternalStore } from 'react';

/*
 * How a ping looks where it landed (#3046).
 * The table shows `chip` until the product owner picks one of the others, which their stories show side by side;
 * the look is the table's, not a player's choice, so nothing stores it.
 */
export const PING_LOOKS = [
  'chip',
  'beacon',
  'pin',
  'sonar',
  'reticle',
  'glow',
  /* The beacon's shorter variations, round 3. */
  'beam',
  'flare',
  'spotlight',
  'pulse',
  'pillar',
] as const;
export type PingLook = (typeof PING_LOOKS)[number];

const DEFAULT_LOOK: PingLook = 'chip';
let look: PingLook = DEFAULT_LOOK;
const listeners = new Set<() => void>();

/** Shows every ping in `next` from now on; with nothing, in the table's own look again. */
export function setPingLook(next: PingLook = DEFAULT_LOOK) {
  look = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const read = () => look;

/** The look pings land in right now, for code outside a render. */
export const currentPingLook = read;

export const usePingLook = () => useSyncExternalStore(subscribe, read, read);
