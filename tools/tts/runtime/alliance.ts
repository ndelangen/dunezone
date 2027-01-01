import { createStandMotion } from './allianceMotion';
import { byTag, createStands, plateTag, snapTag, standHeight, standTag } from './allianceStands';
import type { Kit } from './allianceStands';
import { between, destinations, leave, restoreOffers, unite, withdraw } from './allianceState';
import type { Alliances, Dock, Docks, Hover, Pair, Play, Rows } from './allianceState';
import { hasHolder } from './hands';
import { cleanName } from './label';
import type { Place } from './layoutPlan';
import * as motion from './motion';
import { taggedSeat } from './ring';

type Active = Play & { alliances: Alliances };
type StandDrop = {
  object: GObject;
  from: number;
  p: Vector;
  scale: number;
  target?: number;
  contact?: GObject;
  plate?: number;
};

function standSeat(piece: GObject) {
  return taggedSeat(piece.getGMNotes(), standTag);
}

function hoverChanged(old?: Hover, next?: Hover) {
  if (!old || !next) {
    return old !== next;
  }
  return old.offer.to !== next.offer.to || old.index !== next.index || old.count !== next.count;
}

function available(piece: GObject) {
  return !hasHolder(piece.held_by_color) && !motion.busy(piece);
}

function bothPublic(table: Kit['table'], first: GObject, second: GObject) {
  return !table.privateZone(first) && !table.privateZone(second);
}

function nearbyPosition({ p, scale }: StandDrop, piece: GObject, crest = false) {
  const q = piece.getPosition();
  const distance = (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
  const radius = crest ? piece.getScale().x : scale * 0.98;
  return distance <= radius ** 2 ? q : undefined;
}

function recordPlate(hit: StandDrop, table: Kit['table'], piece: GObject, owner: number) {
  if (!nearbyPosition(hit, piece)) {
    return true;
  }
  if (hit.plate !== undefined || !bothPublic(table, piece, hit.object)) {
    return false;
  }
  hit.plate = owner;
  return true;
}

function recordCrest(hit: StandDrop, table: Kit['table'], piece: GObject, to: number) {
  if (!nearbyPosition(hit, piece, true)) {
    return true;
  }
  if (hasHolder(piece.held_by_color) || hit.target !== undefined) {
    return false;
  }
  if (table.privateZone(piece)) {
    return false;
  }
  hit.target = to;
  return true;
}

function recordTarget(hit: StandDrop, table: Kit['table'], piece: GObject, stands: Record<number, boolean>) {
  const tag = piece.getGMNotes();
  const to = taggedSeat(tag);
  if (to !== undefined) {
    return recordCrest(hit, table, piece, to);
  }
  const owner = taggedSeat(tag, plateTag);
  if (owner !== undefined) {
    return recordPlate(hit, table, piece, owner);
  }
  const stand = taggedSeat(tag, standTag);
  if (stand === undefined) {
    return true;
  }
  stands[stand] = true;
  if (stand === hit.from) {
    return true;
  }
  const q = nearbyPosition(hit, piece);
  if (q && Math.abs(hit.p.y - q.y) <= 3 * hit.scale) {
    if (hit.contact) {
      return false;
    }
    hit.contact = piece;
  }
  return true;
}

/* An ambiguous or private target cancels the entire drop. */
function collectTargets(table: Kit['table'], hit: StandDrop) {
  const stands: Record<number, boolean> = {};
  for (const piece of getObjects()) {
    if (!recordTarget(hit, table, piece, stands)) {
      return false;
    }
  }
  /* A stand away from home can be exchanged at its plate. A deleted stand cannot. */
  if (hit.plate !== undefined && !stands[hit.plate]) {
    return false;
  }
  return hit.target === undefined || stands[hit.target] === true;
}

/* Returning to the original plate takes precedence over touching a visiting ally. */
function atHome(dock: Dock, { plate, target, from, p }: StandDrop, visitor?: GObject) {
  if (plate === from) {
    return true;
  }
  const onBoardOrOwnCrest = target === undefined ? p.x ** 2 + p.z ** 2 <= 15.07 ** 2 : target === from;
  if (!onBoardOrOwnCrest || !visitor) {
    return onBoardOrOwnCrest;
  }
  return dock.partner !== undefined && standSeat(visitor) === dock.partner;
}

function visitorAtDrop({ target, contact, p }: StandDrop) {
  if (target === undefined || contact?.use_gravity !== false) {
    return contact;
  }
  /* The crest underneath a hovering offer is still a drop target. */
  return p.y <= contact.getPosition().y + 0.3 ? undefined : contact;
}

function alreadyAt(dock: Dock | undefined, to: number) {
  return dock?.partner === to || dock?.hover?.offer.to === to;
}

export function createAlliance(kit: Kit, ringTop: number) {
  const { table, medal, seats } = kit;
  const stands = createStands(kit);
  const moves = createStandMotion(kit, ringTop, arrange);
  let rows: Rows = {};
  let docks: Docks = {};

  function name(seat: number) {
    return cleanName(rows[seat].name, 'preserve') + ' (' + seats()[seat - 1] + ')';
  }

  function start(play: Play) {
    rows = {};
    docks = {};
    moves.start(play);
    if (!play.order) {
      return;
    }
    for (const row of play.order) {
      rows[row.seat] = row;
    }
    for (const object of getObjects()) {
      const tag = object.getGMNotes() ?? '';
      if (!play.alliances && tag === '') {
        stands.restoreCard(object, rows);
      }
      if (tag.startsWith('dz:pact:') || tag.startsWith('dz:relation:dz:pact:')) {
        object.destruct();
      }
    }
    play.alliances ??= { offers: [], pairs: [], serial: 0 };
    docks = restoreOffers(play.alliances);
  }

  function active(play: Play): play is Active {
    return !!play.alliances && !play.queue && table.stationsOpen(play);
  }

  /* The tag stays with the stand. Each plate accepts the stand that belongs there now. */
  function arrange(play: Play, focus?: number, moved = false, restored?: Record<string, GObject>) {
    if (!active(play)) {
      return;
    }
    if (moved && play.alliances.offers.length === 0) {
      return;
    }
    const next = destinations(play.alliances, rows);
    const pieces = restored ?? byTag(getObjects());

    function shouldMove(seat: number, old: Dock | undefined, dock: Dock) {
      if (seat === focus || old?.partner !== dock.partner) {
        return true;
      }
      if (moved && dock.hover) {
        return true;
      }
      return hoverChanged(old?.hover, dock.hover);
    }

    function arrangeSeat(seat: number) {
      const dock = next[seat];
      const piece = pieces[standTag + seat];
      const plate = pieces[plateTag + seat];
      const old = docks[seat];
      dock.guid = piece?.getGUID();
      const destination = dock.partner ?? seat;
      const needsSnap = !old || old.partner !== dock.partner;
      if (plate && needsSnap) {
        medal.snap(plate, snapTag + destination, 0);
      }
      if (!piece || hasHolder(piece.held_by_color)) {
        return;
      }
      if (!shouldMove(seat, old, dock)) {
        return;
      }
      if (dock.hover) {
        moves.hoverStand(play, piece, dock.hover, pieces['dz:faction:' + dock.hover.offer.to]);
      } else {
        moves.returnStand(play, destination, piece);
      }
    }
    for (const key in next) {
      arrangeSeat(Number(key));
    }
    docks = next;
  }

  function restoreWells(play: Play, objects: GObject[], put: Place) {
    const restored = stands.restoreWells(
      { count: play.count, reserves: moves.reserves(), objects, put },
      (seat, piece) => {
        if (play.alliances?.returning?.[piece.getGMNotes()]) {
          moves.later(play, seat, piece);
        }
      }
    );
    arrange(play, undefined, false, restored);
  }

  /* TTS still lists the stand during destruction. Wait one frame unless a newer layout ran. */
  function arrangeAfterDestroy(play: Play) {
    const before = docks;
    Wait.frames(() => {
      if (docks === before) {
        arrange(play);
      }
    }, 1);
  }

  function destroy(piece: GObject, play: Play) {
    const tag = piece.getGMNotes();
    const seat = taggedSeat(tag, standTag);
    if (seat === undefined) {
      return;
    }
    const guid = docks[seat]?.guid;
    if (guid === undefined || guid !== piece.getGUID()) {
      return;
    }
    if (!play.alliances) {
      return;
    }
    moves.destroy(tag, guid);
    if (withdraw(play.alliances, seat) || leave(play.alliances, seat)) {
      arrangeAfterDestroy(play);
    }
  }

  function pick(piece: GObject) {
    const seat = standSeat(piece);
    const hover = seat === undefined ? undefined : docks[seat]?.hover;
    if (hover) {
      delete hover.offer.remaining;
    }
    moves.pick(piece, seat !== undefined);
  }

  function accept(play: Active, pair: Pair) {
    unite(play.alliances, pair);
    arrange(play);
    printToAll(name(pair.from) + ' and ' + name(pair.to) + ' are allies.');
    return true;
  }

  function validPair(from: number, to: number) {
    return from !== to && !!rows[from] && !!rows[to];
  }

  function offer(play: Active, from: number, to: number) {
    if (!validPair(from, to)) {
      return undefined;
    }
    const state = play.alliances;
    const dock = docks[from];
    if (alreadyAt(dock, to)) {
      return undefined;
    }
    const incoming = state.offers.find((pair) => pair.from === to && pair.to === from);
    if (incoming) {
      return accept(play, incoming);
    }
    withdraw(state, from);
    leave(state, from);
    state.offers.push({ from, to, id: ++state.serial });
    arrange(play, from);
    const ended = dock?.partner === undefined ? '' : ' ended the alliance with ' + name(dock.partner) + ' and';
    printToAll(
      name(from) + ended + ' offers an alliance to ' + name(to) + ". Drop either stand on the other's plate to accept."
    );
    return true;
  }

  function join(play: Active, from: number, to: number, offerOnly = false) {
    if (!validPair(from, to)) {
      return undefined;
    }
    const state = play.alliances;
    const pair = state.offers.find((entry) => between(entry, from, to));
    if (pair) {
      return accept(play, pair);
    }
    if (offerOnly) {
      return undefined;
    }
    if (state.pairs.some((entry) => between(entry, from, to))) {
      arrange(play, from);
      return true;
    }
    return accept(play, { from, to, id: ++state.serial });
  }

  function meet(play: Active, piece: GObject, other: GObject) {
    if (!available(other) || !bothPublic(table, other, piece)) {
      return undefined;
    }
    const from = standSeat(piece);
    const to = standSeat(other);
    if (from !== undefined && to !== undefined) {
      return join(play, from, to);
    }
    return undefined;
  }

  function contact(play: Play, piece: GObject, other?: GObject) {
    if (!other || !moves.watching(piece)) {
      return;
    }
    if (standSeat(other) === undefined || !active(play)) {
      return;
    }
    if (available(piece)) {
      meet(play, piece, other);
    }
  }

  function cancelAtHome(play: Active, dock: Dock | undefined, hit: StandDrop, visitor?: GObject) {
    if (!dock || !atHome(dock, hit, visitor)) {
      return false;
    }
    const { from } = hit;
    if (dock.partner !== undefined) {
      leave(play.alliances, from);
      printToAll(name(from) + ' and ' + name(dock.partner) + ' are no longer allies.');
    } else if (dock.hover) {
      withdraw(play.alliances, from);
      printToAll(name(from) + ' and ' + name(dock.hover.offer.to) + ' have cancelled the offer.');
    } else {
      return false;
    }
    arrange(play, from);
    return true;
  }

  /* Even when a visitor stands on the plate, an offer for its owner takes priority. */
  function joinAtPlate(play: Active, { from, plate, contact, p, scale }: StandDrop) {
    if (plate === undefined || plate === from) {
      return undefined;
    }
    const raised = contact && p.y > contact.getPosition().y + 0.9 * scale;
    return join(play, from, plate, raised);
  }

  function offerOrReturn(play: Active, dock: Dock | undefined, { object, from, target }: StandDrop) {
    if (target !== undefined && offer(play, from, target)) {
      return;
    }
    if (target !== undefined || dock?.hover) {
      arrange(play, from);
      return;
    }
    moves.watchDrop(object);
    moves.later(play, from, object);
  }

  function resolveDrop(play: Active, dock: Dock | undefined, hit: StandDrop) {
    const visitor = visitorAtDrop(hit);
    if (cancelAtHome(play, dock, hit, visitor) || joinAtPlate(play, hit)) {
      return;
    }
    if (visitor && meet(play, hit.object, visitor)) {
      return;
    }
    offerOrReturn(play, dock, hit);
  }

  function drop(object: GObject, play: Play, color: PlayerColor) {
    const from = standSeat(object);
    if (from === undefined) {
      return undefined;
    }
    if (!table.participating(color) || !active(play)) {
      return undefined;
    }
    const dock = docks[from];
    if (dock?.hover) {
      delete dock.hover.offer.remaining;
    }
    const scale = table.scale(play.count);
    const hit: StandDrop = { object, from, p: object.getPosition(), scale };
    if (collectTargets(table, hit)) {
      resolveDrop(play, dock, hit);
    } else {
      arrange(play, from);
    }
    return true;
  }

  return {
    place: stands.place,
    standHeight,
    start,
    restoreWells,
    destroy,
    pick,
    contact,
    drop,
    tick: moves.tick,
    reorder: (play: Play) => arrange(play, undefined, true),
  };
}
