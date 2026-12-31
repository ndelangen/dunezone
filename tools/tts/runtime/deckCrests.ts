import type { Eligible, Station } from './bidRound';
import { inspected } from './deckPiles';
import type { DeckPlay, Table } from './deckState';
import { busy, home } from './motion';
import { taggedSeat } from './ring';
import type { createRing } from './ring';
import { vector } from './vector';

type Ring = Pick<ReturnType<typeof createRing>, 'rotation' | 'snap' | 'depth'>;
type Flip = { down: boolean };

function tryRotate(object: GObject, flip: number, oldFlip: number, play: DeckPlay, color: PlayerColor) {
  const seat = taggedSeat(object.getGMNotes());
  if (flip !== oldFlip && seat !== undefined && play.auction?.fullCrests?.[String(seat)] === object.getGUID()) {
    printToColor('This crest turns back when the faction has room for a card.', color);
    return false;
  }
  return true;
}

function recordFlip(auction: DeckPlay['auction'], key: string, id: string, full?: boolean) {
  auction.fullCrests ??= {};
  const automaticFlips = auction.fullCrests;
  if (full) {
    automaticFlips[key] = id;
  } else {
    delete automaticFlips[key];
    if (Object.keys(automaticFlips).length === 0) {
      auction.fullCrests = undefined;
    }
  }
}

export function createDeckCrests({ seats, bidding, hand, update }: Table, ring: Ring) {
  const flips: Partial<Record<string, Flip>> = {};
  const waiting: Partial<Record<string, boolean>> = {};

  function retryAfterLanding(play: DeckPlay, crest: GObject, id: string) {
    if (waiting[id]) {
      return;
    }
    waiting[id] = true;
    function retry() {
      if (!crest.isDestroyed() && busy(crest)) {
        Wait.frames(retry, 3);
        return;
      }
      delete waiting[id];
      if (!crest.isDestroyed()) {
        update(play);
      }
    }
    Wait.frames(retry, 3);
  }

  function flipCrest(play: DeckPlay, seat: number, crest: GObject, id: string, full?: boolean) {
    const sector = play.ring?.[seat - 1];
    let position: VectorTuple | undefined;
    if (sector !== undefined) {
      [position] = ring.snap(sector);
      if (full) {
        position[1] += ring.depth;
      }
    }
    const change = { down: full === true };
    flips[id] = change;
    home(crest, position, vector(0, ring.rotation(play, seat), full ? 180 : 0), () => {
      if (flips[id] === change) {
        delete flips[id];
      }
    });
    return change.down;
  }

  /* A full hand turns the crest over. Only undo a flip the auction made. */
  function sittingOut(play: DeckPlay, key: string, crest?: GObject, full?: boolean) {
    if (!crest) {
      return false;
    }
    const { auction } = play;
    const id = crest.getGUID();
    const automatic = auction.fullCrests?.[key] === id;
    const down = flips[id]?.down ?? crest.is_face_down;
    if (!automatic && (down || !full)) {
      return down;
    }
    if (automatic && down && full) {
      return true;
    }
    if (inspected(crest)) {
      return full === true;
    }
    if (busy(crest)) {
      retryAfterLanding(play, crest, id);
      return full === true;
    }
    recordFlip(auction, key, id, full);
    return flipCrest(play, Number(key), crest, id, full);
  }

  function participants(play: DeckPlay) {
    const show = bidding(play);
    const stations: Record<string, Station> = {};
    const bidders: Eligible = {};
    for (const row of play.tanks ?? []) {
      stations[String(row.seat)] = {};
    }
    for (const piece of getObjects()) {
      const seat = taggedSeat(piece.getGMNotes());
      if (seat !== undefined) {
        const key = String(seat);
        if (!play.tanks || stations[key]) {
          stations[key] ??= {};
          stations[key].faction = piece;
        }
      }
    }
    const keys = Object.keys(stations);
    let active = 0;
    for (const key of keys) {
      const seat = Number(key);
      const station = stations[key];
      if (show) {
        const color = seats()[seat - 1];
        const [held] = hand.held(color, undefined, play);
        const limit = hand.handLimit(play, color);
        station.held = held;
        station.limit = limit;
        station.full = held >= limit;
      }
      station.down = !play.auction.standalone && sittingOut(play, key, station.faction, station.full);
      if (!station.down && !station.full) {
        active++;
        bidders[seat] = station;
      }
    }
    return { active: keys.length > 0 ? active : play.roster.length, bidders, stations };
  }

  function rotate(object: GObject, flip: number, oldFlip: number, play: DeckPlay) {
    if (taggedSeat(object.getGMNotes()) === undefined) {
      return;
    }
    if (flip !== oldFlip && bidding(play)) {
      /* The requested face is available before the crest finishes turning. */
      const id = object.getGUID();
      const change = { down: ((flip % 360) + 360) % 360 === 180 };
      flips[id] = change;
      update(play, 'crest');
      Wait.frames(() => {
        if (flips[id] === change) {
          delete flips[id];
          update(play);
        }
      }, 22);
    } else {
      Wait.frames(
        () => {
          update(play);
        },
        flip === oldFlip ? 1 : 22
      );
    }
  }
  return { participants, tryRotate, rotate };
}
