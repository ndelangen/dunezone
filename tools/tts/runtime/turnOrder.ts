import { comparePhaseOrder, compareStormSeats, nextBidder, stormDistance } from '../../../src/shared/play/turnOrder';

type Ring = {
  sectors: (this: void) => number[];
  initial: (this: void, seat: number, count: number) => number;
};
type Table = { count: number; storm: number };
type Seat = { seat: number };
type Phase = { before?: undefined } | (Seat & { before: string; priority: number; order: number });
type Positioned = { entry: Phase; rank: number; order: number; priority: number };
type Station = { down?: boolean; full?: boolean };
type Stations = Partial<Record<string | number, Station>>;

function canBid(station: Station) {
  return !station.down && !station.full;
}

function insertPhases(entries: Phase[], extras: Positioned[], start: number) {
  extras.sort((a, b) => comparePhaseOrder(a, b));
  for (let j = 0; j < extras.length; j++) {
    entries[start + j] = extras[j].entry;
  }
}

/* Game state uses one-based seat numbers. A saved ring can have gaps and a sector can be zero. */
export function createTurnOrder(ring: Ring) {
  function distance(seat: number, storm: number, count: number, sectors?: readonly number[]) {
    const sector = sectors?.[seat - 1] ?? ring.initial(seat, count);
    return stormDistance(storm, sector);
  }

  function ranked<T extends Seat>(play: Table, rows: readonly T[]) {
    const sectors = ring.sectors();
    return rows
      .map((row) => ({
        row,
        seat: row.seat,
        distance: distance(row.seat, play.storm, play.count, sectors),
      }))
      .sort((a, b) => compareStormSeats(a, b));
  }

  function inOrder<T extends Seat>(play: Table & { tanks?: readonly T[] }) {
    return ranked(play, play.tanks ?? []).map(({ row }) => row);
  }

  function seats(play: Table) {
    const rows: Seat[] = [];
    for (let seat = 1; seat <= play.count; seat++) {
      rows.push({ seat });
    }
    return ranked(play, rows).map(({ seat }) => seat);
  }

  /* Table stations use string keys. A live subset of eligible bidders uses numbers. */
  function nextSeat(play: Table, stations: Stations, after?: number, backwards?: boolean) {
    const order = seats(play);
    if (backwards) {
      order.reverse();
    }
    const eligible = order.filter((seat) => {
      const station = stations[seat] ?? stations[String(seat)];
      return station !== undefined && canBid(station);
    });
    return nextBidder(order, eligible, after ?? null);
  }

  /* A turn sequence stores indices into the roster, which need not match seat numbers. */
  function reorder(play: { order: Seat[]; storm?: number; count: number; ring?: number[] }, sequence: number[]) {
    const sectors = play.ring ?? ring.sectors();
    const positions = sequence.map((id) => {
      const seat = play.order[id - 1].seat;
      const rank = play.storm === undefined ? seat : distance(seat, play.storm, play.count, sectors);
      return { id, seat, distance: rank };
    });
    positions.sort((a, b) => compareStormSeats(a, b));
    for (let i = 0; i < positions.length; i++) {
      sequence[i] = positions[i].id;
    }
  }

  /* Sort only the declarations preceding each standard step, keeping their object identities. */
  function phases(entries: Phase[], storm: number, count: number) {
    const sectors = ring.sectors();
    let extras: Positioned[] = [];
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.before !== undefined) {
        const rank = distance(entry.seat, storm, count, sectors);
        extras.push({ entry, rank, priority: entry.priority, order: entry.order });
      } else if (extras.length > 0) {
        insertPhases(entries, extras, i - extras.length);
        extras = [];
      }
    }
  }

  return { distance, inOrder, seats, nextSeat, phases, reorder };
}
