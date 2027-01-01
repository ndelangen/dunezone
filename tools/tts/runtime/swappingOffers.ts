import { stripMarkup } from './label';
import type { FactionColors } from './seatPlan';

export type Faction = FactionColors & {
  id: string;
  name: string;
  variantName?: string;
  token?: string;
  emblemObj?: string;
  sheet?: unknown;
  ready?: boolean;
};

// Seat numbers in the save and on the physical tokens start at one.
export type Offer = { origin: number; target: number; fromId: string; toId: string };
export type SwapState = { picks: Faction[]; offers: Offer[]; busy?: boolean | object };

export function proposal({ picks }: SwapState, origin: number, target: number): Offer {
  return { origin, target, fromId: picks[origin - 1].id, toId: picks[target - 1].id };
}

// Offers bind two particular variants, even after a save and reload.
export function valid({ picks }: SwapState, offer: Offer) {
  const a = picks[offer.origin - 1];
  const b = picks[offer.target - 1];
  return !!a && !!b && a !== b && !a.ready && !b.ready && a.id === offer.fromId && b.id === offer.toId;
}

export function waiting({ picks }: SwapState) {
  const missing: number[] = [];
  for (let i = 0; i < picks.length; i++) {
    if (!picks[i].ready) {
      missing.push(i + 1);
    }
  }
  return missing;
}

export function bySeat({ picks, offers }: SwapState) {
  const rows = picks.map((): { incoming: Offer[]; outgoing: number[] } => ({ incoming: [], outgoing: [] }));
  for (const offer of offers) {
    rows[offer.target - 1].incoming.push(offer);
    rows[offer.origin - 1].outgoing.push(offer.target);
  }
  return rows;
}

/*
 * Offers fan out in arcs just outside the receiving token, facing its player.
 * Each arc holds two more offers than the one inside it; fifteen fit in three arcs.
 */
function offerDiameter(count: number) {
  if (count <= 3) {
    return 1.9;
  }
  return count <= 7 ? 1.5 : 1.2;
}

type Arc = { radius: number; step: number; columns: number; first: number };

/* Offer index to arc: arcs hold 5, 7, then 9 offers. */
function arcOf(index: number, count: number, diameter: number, scale: number, ring: number, sector: number): Arc {
  let row = 0;
  let first = 0;
  while (index >= first + 5 + 2 * row) {
    first += 5 + 2 * row;
    row++;
  }
  const columns = Math.min(count - first, 5 + 2 * row);
  const radius = 1.95 + diameter / 2 + row * (diameter + 0.22 * scale);
  let step = (diameter + 0.18 * scale) / radius;
  if (columns > 1 && ring > 0) {
    /* The outermost offer may turn until its rim nears the line halfway to the next seat. */
    const margin = diameter / 2 + 0.1 * scale;
    const reach = (ring * Math.sin(sector) - margin * Math.cos(sector)) / radius;
    step = Math.min(step, (sector + Math.asin(Math.max(-1, Math.min(1, reach)))) / ((columns - 1) / 2));
  }
  return { radius, step, columns, first };
}

/* Every offer to one crest has the same size: the largest that keeps each arc from overlapping itself. */
function fittedDiameter(count: number, scale: number, ring: number, sector: number) {
  let diameter = offerDiameter(count) * scale;
  for (let attempt = 0; attempt < 12; attempt++) {
    let fits = true;
    for (let index = 0; index < count && fits; index++) {
      const { radius, step, columns } = arcOf(index, count, diameter, scale, ring, sector);
      fits = columns < 2 || radius * step >= diameter + 0.1 * scale;
    }
    if (fits) {
      return diameter;
    }
    diameter *= 0.92;
  }
  return diameter;
}

/*
 * The first arc clears the crest's rim at every table size; only the offers shrink with the table.
 * Given the crest's distance from the centre and half the angle between seats, an arc also stays on its own seat's side.
 */
export function offerSlot(index: number, count: number, scale = 1, ring = 0, sector = Math.PI / 2) {
  const diameter = fittedDiameter(count, scale, ring, sector);
  const { radius, step, columns, first } = arcOf(index, count, diameter, scale, ring, sector);
  const angle = (index - first - (columns - 1) / 2) * step;
  return { side: radius * Math.sin(angle), depth: radius * Math.cos(angle), diameter };
}

/*
 * Seats nobody sits in never hold up setup. Setup starts by itself once every seated player is ready.
 * Start works earlier, once at most one seat could still trade.
 */
export function settled(state: SwapState, seated: (this: void, seat: number) => boolean) {
  const open = waiting(state);
  /* A table with nobody seated, such as a spectating host, waits until every crest is ready. */
  const anyone = state.picks.some((_, i) => seated(i + 1));
  const missing = anyone ? open.filter((seat) => seated(seat)) : open;
  const done = missing.length === 0;
  return { missing, done, startable: done || open.length <= 1 };
}

function collapseSpaces(plain: string) {
  let text = '';
  for (const char of plain) {
    if (' \t\r\n\v\f'.includes(char)) {
      if (!text.endsWith(' ')) {
        text += ' ';
      }
    } else {
      text += char;
    }
  }
  return text;
}

export function short(name: string, limit: number) {
  const text = collapseSpaces(stripMarkup(name));
  if (text.length <= limit) {
    return text;
  }
  /* The original label drops the trailing UTF-8 sequence at the cut, even if complete. */
  let end = limit - 1;
  while (end > 0 && text.charCodeAt(end - 1) >= 128 && text.charCodeAt(end - 1) <= 191) {
    end--;
  }
  const first = text.charCodeAt(end - 1);
  if (first < 194 || first > 244 || end === 0) {
    return text.slice(0, limit - 1) + '…';
  }
  return text.slice(0, end - 1) + '…';
}

export function note(
  state: SwapState,
  seats: readonly PlayerSeatColor[],
  { incoming, outgoing }: ReturnType<typeof bySeat>[number]
) {
  const count = incoming.length;
  const sent = outgoing.length;
  if (count === 1 && sent === 0) {
    const source = incoming[0].origin - 1;
    return seats[source] + ' offers ' + short(state.picks[source].name, 16);
  }
  if (sent === 1 && count === 0) {
    return 'Offered to ' + seats[outgoing[0] - 1];
  }
  return count + sent > 0 ? `${count} received   /   ${sent} sent` : 'Open to trade';
}
