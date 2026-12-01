/*
 * Temporary, for review (#3046): the looks a ping can take when seen from straight above, where the beam is end-on.
 * `converge` is the look that was picked, kept as the reference; the others are smaller, lighter takes on it.
 * Only a story picks one; with none picked the ping is the beam from every angle, as approved.
 */
export type TopDownPingLook = 'converge' | 'converge-compact' | 'converge-crisp' | 'converge-ring' | 'converge-point';

let picked: TopDownPingLook | null = null;

export const topDownPingLook = () => picked;

/** Picks the look for pings seen from straight above, or none; returns the way back to none. */
export function pickTopDownPingLook(look: TopDownPingLook | null) {
  picked = look;
  return () => {
    picked = null;
  };
}
