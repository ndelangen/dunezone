import { cardX, standHeight, usesWell } from './allianceStands';
import type { Kit, Reserves } from './allianceStands';
import { withdraw } from './allianceState';
import type { Hover, Pair, Play, Tickets } from './allianceState';
import { shortestTurn, wrap } from './animation';
import { hasHolder } from './hands';
import * as motion from './motion';
import { vector } from './vector';

type Spin = { piece: GObject; position: VectorTuple; angle: number; offer: Pair };
type Arrange = (this: void, play: Play, focus?: number) => void;
type HoverLayout = { center: { x: number; z: number }; angle: number; scale: number; top: number };

function floating(piece: GObject, hover: boolean) {
  piece.use_gravity = !hover;
  for (const collider of piece.getComponentsInChildren?.('Collider') ?? []) {
    collider.set('isTrigger', hover);
  }
}

/* The first row fits two turning stands between adjacent crests. Each outer row fits three. */
export function hoverPosition({ index, count }: Hover, { center, angle, scale, top }: HoverLayout) {
  const pitch = 2.16 * scale;
  const row = Math.floor(index / 3);
  const first = row === 0 ? 1 : row * 3;
  const width = Math.min(row === 0 ? 2 : 3, count - first + 1);
  const x = (index - first - (width - 1) / 2) * pitch;
  const z = row * pitch;
  const c = Math.cos(angle * (Math.PI / 180));
  const s = Math.sin(angle * (Math.PI / 180));
  return vector(center.x + c * x + s * z, top + 1.08 + row * 0.32, center.z - s * x + c * z);
}

function rotate(spin: Spin, delta: number) {
  const { piece, position: q } = spin;
  const p = piece.getPosition();
  /* Native drops and late collider loads can restore gravity after landing. */
  if (piece.use_gravity) {
    floating(piece, true);
  }
  if ((p.x - q[0]) ** 2 + (p.y - q[1]) ** 2 + (p.z - q[2]) ** 2 > 0.01 ** 2) {
    piece.setPosition(q);
  }
  spin.angle = wrap(spin.angle + 12 * delta);
  piece.setRotation(vector(0, spin.angle, 0));
}

function aligned(angle: number) {
  return Math.abs(shortestTurn(0, angle)) < 1;
}

function offerExpired(offer: Pair, delta: number) {
  offer.remaining = (offer.remaining ?? 60) - delta;
  return offer.remaining <= 0.00001;
}

function released(piece: GObject) {
  return !piece.isDestroyed() && !hasHolder(piece.held_by_color);
}

function canReturn(piece: GObject) {
  if (!released(piece) || piece.getLock()) {
    return false;
  }
  return !motion.busy(piece);
}

function atHome(piece: GObject, q: { x: number; z: number }, y: number, heading: number) {
  const p = piece.getPosition();
  const r = piece.getRotation();
  if (motion.busy(piece)) {
    return false;
  }
  const inPlace = (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < 0.04 ** 2 && Math.abs(p.y - y) < 0.04;
  return inPlace && aligned(r.x ?? 0) && aligned(r.y - heading) && aligned(r.z);
}

export function createStandMotion({ table, ring }: Kit, top: number, arrange: Arrange) {
  let returns: Tickets = {};
  let flights: Tickets = {};
  let spinning: Record<string, Spin> = {};
  let reserves: Reserves = {};

  function start(play: Play) {
    returns = play.order ? (play.alliances?.returning ?? {}) : {};
    spinning = {};
    flights = {};
    reserves = {};
    if (play.order) {
      for (const row of play.tanks ?? []) {
        reserves[row.seat] = row;
      }
    }
  }

  function stopWatching(piece: GObject) {
    const id = piece.getGUID();
    if (flights[id]) {
      delete flights[id];
      piece.unregisterCollisions();
    }
  }

  /* A dropped stand can touch another base just after release. Ignore later bumps. */
  function watchDrop(piece: GObject) {
    if (!piece.registerCollisions) {
      return;
    }
    const id = piece.getGUID();
    const ticket = {};
    flights[id] = ticket;
    piece.registerCollisions(false);
    Wait.time(() => {
      if (flights[id] === ticket) {
        if (piece.isDestroyed()) {
          delete flights[id];
        } else {
          stopWatching(piece);
        }
      }
    }, 1);
  }

  function destroy(tag: string, guid: string) {
    delete spinning[tag];
    delete returns[tag];
    delete flights[guid];
  }

  function move(piece: GObject, hover: boolean) {
    const tag = piece.getGMNotes();
    delete returns[tag];
    delete spinning[tag];
    stopWatching(piece);
    floating(piece, hover);
  }

  function pick(piece: GObject, stand: boolean) {
    const tag = piece.getGMNotes();
    delete returns[tag];
    if (stand) {
      delete spinning[tag];
      stopWatching(piece);
      if (piece.use_gravity === false) {
        floating(piece, false);
      }
    }
  }

  function returnStand(play: Play, seat: number, piece: GObject) {
    move(piece, false);
    const centered = usesWell(piece, reserves[seat]);
    const q = table.station(play.count, seat, centered ? cardX : 7.05, centered ? table.reserveDepth : 7.6);
    const y = centered && piece.getData().CustomMesh ? standHeight(table.scale(play.count)) : 0.74;
    const heading = (centered ? 0 : 180) - ((seat - 1) * 360) / play.count;
    if (!atHome(piece, q, y, heading)) {
      motion.home(piece, vector(q.x, y, q.z), vector(0, heading, 0));
    }
  }

  function hoverStand(play: Play, piece: GObject, hover: Hover, crest?: GObject) {
    if (!crest) {
      return;
    }
    const target = hover.offer.to;
    const angle = ring.rotation(play, target);
    let center: { x: number; z: number } = crest.getPosition();
    const sector = play.ring?.[target - 1];
    if (sector !== undefined) {
      const [spot] = ring.snap(sector);
      center = { x: spot[0], z: spot[2] };
    }
    const position = hoverPosition(hover, { center, angle, scale: table.scale(play.count), top });
    const tag = piece.getGMNotes();
    const heading = spinning[tag]?.angle ?? angle;
    move(piece, true);
    motion.home(piece, position, vector(0, heading, 0), () => {
      if (released(piece)) {
        floating(piece, true);
        spinning[tag] = { piece, angle: heading, position, offer: hover.offer };
      }
    });
  }

  /* Count only time spent hovering. Automatic reflow and save/load preserve time left. */
  function tick(play: Play, delta?: number) {
    if (delta === undefined || !play.alliances) {
      return;
    }
    let expired = false;
    for (const tag in spinning) {
      const spin = spinning[tag];
      const { piece, offer } = spin;
      if (!released(piece) || motion.busy(piece)) {
        delete spinning[tag];
      } else if (offerExpired(offer, delta)) {
        delete spinning[tag];
        withdraw(play.alliances, offer.from);
        expired = true;
      } else {
        rotate(spin, delta);
      }
    }
    if (expired) {
      arrange(play);
    }
  }

  function later(play: Play, seat: number, piece: GObject) {
    if (!play.alliances || !usesWell(piece, reserves[seat])) {
      return;
    }
    const key = piece.getGMNotes();
    const ticket = {};
    returns[key] = ticket;
    play.alliances.returning = returns;
    Wait.time(() => {
      if (returns[key] !== ticket) {
        return;
      }
      delete returns[key];
      if (canReturn(piece) && table.stationsOpen(play)) {
        arrange(play, seat);
      }
    }, 10);
  }

  return {
    start,
    destroy,
    pick,
    watchDrop,
    watching: (piece: GObject) => !!flights[piece.getGUID()],
    returnStand,
    hoverStand,
    tick,
    later,
    reserves: () => reserves,
  };
}
