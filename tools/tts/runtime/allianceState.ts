import type { Row } from './orderRows';
import type { SupplyPlay } from './supplyLayout';

export type Pair = { from: number; to: number; id: number; remaining?: number; hover?: boolean };
export type Tickets = Record<string, object>;
export type Alliances = { offers: Pair[]; pairs: Pair[]; serial: number; returning?: Tickets };
export type Play = SupplyPlay & {
  count: number;
  order?: Row[];
  tanks?: { seat: number; centered?: boolean }[];
  ring?: number[];
  alliances?: Alliances;
};
export type Rows = Record<number, Row>;
export type Hover = { offer: Pair; index: number; count: number };
export type Dock = { partner?: number; guid?: string; hover?: Hover };
export type Docks = Record<number, Dock>;

export function between(pair: Pair, a: number, b: number) {
  return (pair.from === a && pair.to === b) || (pair.to === a && pair.from === b);
}

/* A faction has one physical stand. Moving it leaves incoming offers on the rim. */
export function withdraw(state: Alliances, seat: number) {
  const index = state.offers.findIndex((offer) => offer.from === seat);
  if (index >= 0) {
    return state.offers.splice(index, 1)[0];
  }
  return undefined;
}

export function leave(state: Alliances, seat: number) {
  const index = state.pairs.findIndex((pair) => pair.from === seat || pair.to === seat);
  if (index >= 0) {
    return state.pairs.splice(index, 1)[0];
  }
  return undefined;
}

export function unite(state: Alliances, pair: Pair) {
  for (const seat of [pair.from, pair.to]) {
    withdraw(state, seat);
    leave(state, seat);
  }
  delete pair.remaining;
  state.pairs.push(pair);
}

function savedStands(state: Alliances) {
  const hovered: Record<number, Pair> = {};
  const occupied: Record<number, boolean> = {};
  for (const pair of state.pairs) {
    occupied[pair.from] = true;
    occupied[pair.to] = true;
  }
  for (const offer of state.offers) {
    if (offer.hover) {
      hovered[offer.from] = offer;
    }
  }
  return { hovered, occupied };
}

/* Old saves can contain stale offer tiles. Prefer the hovering stand, then the last offer. */
export function restoreOffers(state: Alliances) {
  const docks: Docks = {};
  const { hovered, occupied } = savedStands(state);
  for (let i = state.offers.length - 1; i >= 0; i--) {
    const offer = state.offers[i];
    const seat = offer.from;
    if (hovered[seat] === offer) {
      const old = leave(state, seat);
      if (old) {
        /* The first layout must send the former partner home. */
        docks[old.from === seat ? old.to : old.from] = { partner: seat };
      }
    } else if (occupied[seat] || hovered[seat]) {
      state.offers.splice(i, 1);
    }
    occupied[seat] = true;
    delete offer.hover;
  }
  return docks;
}

export function destinations(state: Alliances, rows: Rows) {
  const docks: Docks = {};
  const groups: Record<number, Pair[]> = {};
  for (const key in rows) {
    docks[Number(key)] = {};
  }
  for (const { from, to } of state.pairs) {
    docks[from] = { partner: to };
    docks[to] = { partner: from };
  }
  for (const offer of state.offers) {
    groups[offer.to] ??= [];
    groups[offer.to].push(offer);
  }
  for (const group of Object.values(groups)) {
    group.forEach((offer, i) => {
      docks[offer.from].hover = { offer, index: i + 1, count: group.length };
    });
  }
  return docks;
}
