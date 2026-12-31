import { createStandMotion } from './allianceMotion';
import { byTag, createStands, plateTag, snapTag, standHeight, standTag } from './allianceStands';
import type { Kit } from './allianceStands';
import { between, destinations, leave, restoreOffers, unite, withdraw } from './allianceState';
import type { Alliances, Dock, Docks, Pair, Play, Rows } from './allianceState';
import { hasHolder } from './hands';
import { cleanName } from './label';
import type { Place } from './layoutPlan';
import * as motion from './motion';
import { taggedSeat } from './ring';

type Active = Play & { alliances: Alliances };
type StandDrop = { object: GObject; p: Vector; scale: number; target?: number; contact?: GObject; plate?: number };

function standSeat(piece: GObject) {
  return taggedSeat(piece.getGMNotes(), standTag);
}

function changed(old: Dock | undefined, dock: Dock) {
  return (
    old?.partner !== dock.partner ||
    old?.hover?.offer.to !== dock.hover?.offer.to ||
    old?.hover?.index !== dock.hover?.index ||
    old?.hover?.count !== dock.hover?.count
  );
}

/* An ambiguous or private target cancels the entire drop. */
function recordTarget(hit: StandDrop, table: Kit['table'], piece: GObject, owner?: number, to?: number) {
  const { p, object, scale } = hit;
  const q = piece.getPosition();
  const distance = (p.x - q.x) ** 2 + (p.z - q.z) ** 2;
  const radius = to === undefined ? scale * 0.98 : piece.getScale().x;
  const inRange = distance <= radius ** 2;
  if (!inRange) {
    return true;
  }
  if (owner !== undefined) {
    if (hit.plate !== undefined || table.privateZone(piece) || table.privateZone(object)) {
      return false;
    }
    hit.plate = owner;
  } else if (to !== undefined) {
    if (hasHolder(piece.held_by_color) || hit.target !== undefined || table.privateZone(piece)) {
      return false;
    }
    hit.target = to;
  } else if (Math.abs(p.y - q.y) <= 3 * scale) {
    if (hit.contact) {
      return false;
    }
    hit.contact = piece;
  }
  return true;
}

function targets(table: Kit['table'], object: GObject, from: number, scale: number) {
  const hit: StandDrop = { object, p: object.getPosition(), scale };
  const stands: Record<number, boolean> = {};
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes();
    const to = taggedSeat(tag);
    const stand = taggedSeat(tag, standTag);
    const owner = taggedSeat(tag, plateTag);
    if (stand !== undefined) {
      stands[stand] = true;
    }
    const candidate = to !== undefined || owner !== undefined || (stand !== undefined && stand !== from);
    if (candidate && !recordTarget(hit, table, piece, owner, to)) {
      return;
    }
  }
  /* A stand away from home can be exchanged at its plate. A deleted stand cannot. */
  const { plate, target } = hit;
  if ((plate !== undefined && !stands[plate]) || (target !== undefined && !stands[target])) {
    return;
  }
  return hit;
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
  function arrange(play: Play, focus?: number, moved = false) {
    if (!active(play) || (moved && play.alliances.offers.length === 0)) {
      return;
    }
    const next = destinations(play.alliances, rows);
    const pieces = byTag(getObjects());
    for (const key in next) {
      const seat = Number(key);
      const dock = next[seat];
      const piece = pieces[standTag + seat];
      const plate = pieces[plateTag + seat];
      const old = docks[seat];
      dock.guid = piece?.getGUID();
      if (plate && (!old || old.partner !== dock.partner)) {
        medal.snap(plate, snapTag + (dock.partner ?? seat), 0);
      }
      if (piece && !hasHolder(piece.held_by_color) && (focus === seat || changed(old, dock) || (dock.hover && moved))) {
        if (dock.hover) {
          moves.hoverStand(play, piece, dock.hover, pieces['dz:faction:' + dock.hover.offer.to]);
        } else {
          moves.returnStand(play, dock.partner ?? seat, piece);
        }
      }
    }
    docks = next;
  }

  function restoreWells(play: Play, objects: GObject[], put: Place) {
    stands.restoreWells(play.count, moves.reserves(), objects, put, (seat, piece) => {
      if (play.alliances?.returning?.[piece.getGMNotes()]) {
        moves.later(play, seat, piece);
      }
    });
    arrange(play);
  }

  function destroy(piece: GObject, play: Play) {
    const tag = piece.getGMNotes();
    const seat = taggedSeat(tag, standTag);
    if (seat === undefined) {
      return;
    }
    const guid = docks[seat]?.guid;
    if (guid === undefined || guid !== piece.getGUID() || !play.alliances) {
      return;
    }
    moves.destroy(tag, guid);
    if (withdraw(play.alliances, seat) || leave(play.alliances, seat)) {
      /* TTS still lists the stand during destruction. Wait one frame unless a newer layout ran. */
      const before = docks;
      Wait.frames(() => {
        if (docks === before) {
          arrange(play);
        }
      }, 1);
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

  function offer(play: Active, from: number, to: number) {
    if (from === to || !rows[from] || !rows[to]) {
      return;
    }
    const state = play.alliances;
    const dock = docks[from];
    if (dock?.partner === to || dock?.hover?.offer.to === to) {
      return;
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

  function join(play: Active, from: number | undefined, to: number | undefined, offerOnly = false) {
    if (from === undefined || to === undefined || from === to || !rows[from] || !rows[to]) {
      return;
    }
    const state = play.alliances;
    const pair = state.offers.find((entry) => between(entry, from, to));
    if (pair) {
      return accept(play, pair);
    }
    if (offerOnly) {
      return;
    }
    if (state.pairs.some((entry) => between(entry, from, to))) {
      arrange(play, from);
      return true;
    }
    return accept(play, { from, to, id: ++state.serial });
  }

  function meet(play: Active, piece: GObject, other: GObject) {
    if (hasHolder(other.held_by_color) || motion.busy(other) || table.privateZone(other) || table.privateZone(piece)) {
      return;
    }
    return join(play, standSeat(piece), standSeat(other));
  }

  function contact(play: Play, piece: GObject, other?: GObject) {
    if (!other || !moves.watching(piece) || standSeat(other) === undefined) {
      return;
    }
    if (active(play) && !hasHolder(piece.held_by_color) && !motion.busy(piece)) {
      meet(play, piece, other);
    }
  }

  /* Returning to the original plate takes precedence over touching a visiting ally. */
  function cancelAtHome(play: Active, from: number, dock: Dock | undefined, hit: StandDrop, below: boolean) {
    const { p, target, contact, plate } = hit;
    const homePlate = plate === from;
    const onBoard = target === undefined && p.x ** 2 + p.z ** 2 <= 15.07 ** 2;
    if (!homePlate && target !== from && !onBoard) {
      return false;
    }
    const clear = homePlate || below || !contact;
    if (dock?.partner !== undefined && (clear || standSeat(contact) === dock.partner)) {
      leave(play.alliances, from);
      printToAll(name(from) + ' and ' + name(dock.partner) + ' are no longer allies.');
    } else if (dock?.hover && clear) {
      withdraw(play.alliances, from);
      printToAll(name(from) + ' and ' + name(dock.hover.offer.to) + ' have cancelled the offer.');
    } else {
      return false;
    }
    arrange(play, from);
    return true;
  }

  function resolveDrop(play: Active, from: number, dock: Dock | undefined, hit: StandDrop) {
    const { object, p, scale, target, contact, plate } = hit;
    const below = target !== undefined && contact?.use_gravity === false && p.y <= contact.getPosition().y + 0.3;
    if (cancelAtHome(play, from, dock, hit, below)) {
      return;
    }
    /* Even when a visitor stands on the plate, an offer for its owner takes priority. */
    if (plate !== undefined && plate !== from) {
      const raised = contact && p.y > contact.getPosition().y + 0.9 * scale;
      if (join(play, from, plate, raised)) {
        return;
      }
    }
    if (contact && !below && meet(play, object, contact)) {
      return;
    }
    if (target !== undefined) {
      if (!offer(play, from, target)) {
        arrange(play, from);
      }
    } else if (dock?.hover) {
      arrange(play, from);
    } else {
      moves.watchDrop(object);
      moves.later(play, from, object);
    }
  }

  function drop(object: GObject, play: Play, color: PlayerColor) {
    const from = standSeat(object);
    if (from === undefined || !table.participating(color) || !active(play)) {
      return;
    }
    const dock = docks[from];
    if (dock?.hover) {
      delete dock.hover.offer.remaining;
    }
    const scale = table.scale(play.count);
    const hit = targets(table, object, from, scale);
    if (hit) {
      resolveDrop(play, from, dock, hit);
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
