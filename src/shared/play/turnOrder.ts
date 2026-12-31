export const TABLE_SECTOR_COUNT = 18;

/** A crest directly under the storm goes last. Sector numbers start at zero. */
export function stormDistance(storm: number, sector: number) {
  const distance = (storm - sector + TABLE_SECTOR_COUNT) % TABLE_SECTOR_COUNT;
  return distance === 0 ? TABLE_SECTOR_COUNT : distance;
}

export function compareStormSeats(left: { distance: number; seat: number }, right: { distance: number; seat: number }) {
  return left.distance === right.distance ? left.seat - right.seat : left.distance - right.distance;
}

type Placement = { priority: number; rank: number; order: number };

/** Within one phase, break ties by storm rank and then by each author's list order. */
export function comparePhaseOrder(left: Placement, right: Placement) {
  if (left.priority !== right.priority) {
    return left.priority - right.priority;
  }
  return left.rank === right.rank ? left.order - right.order : left.rank - right.rank;
}

/** A pass lasts until the next raise. The high bidder can never outbid themselves. */
export function bidChallengers<Id extends string | number>(
  eligible: readonly Id[],
  high: Id | undefined,
  passed: (this: void, id: Id) => boolean
) {
  return eligible.filter((id) => id !== high && !passed(id));
}

/** Start after the previous bidder even if their crest has since flipped down. */
export function nextBidder<Id extends string | number>(
  order: readonly Id[],
  eligible: readonly Id[],
  from: Id | null
): Id | null {
  if (eligible.length === 0) {
    return null;
  }
  const start = from === null ? -1 : order.indexOf(from);
  for (let step = 1; step <= order.length; step++) {
    const candidate = order[(start + step) % order.length]!;
    if (eligible.includes(candidate)) {
      return candidate;
    }
  }
  return eligible[0]!;
}
