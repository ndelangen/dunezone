import { TABLE_SECTOR_COUNT, tableSectorCenterAngle } from '../../../src/shared/play/tableSettings';
import { hasHolder } from './hands';
import * as motion from './motion';
import type { ClockPlay } from './moveClock';
import { spawnRim, waitForSupport } from './ringFrame';
import type { FrameServices } from './ringFrame';
import { digits } from './spiceTags';
import { vector } from './vector';

type Point = { x: number; z: number };
type Play = Pick<ClockPlay, 'count' | 'ring' | 'order' | 'turns'> & { stormGuid?: string };
type Services = FrameServices & {
  radius: number;
  version: string;
  sizes: { seatSectors: number[] }[];
  table: {
    ring: { inner: number; outer: number };
    station: (this: void, count: number, seat: number, across: number, depth: number) => Point;
    notify: (this: void, message: string, color: PlayerColor) => void;
    participating: (this: void, color: PlayerColor) => boolean;
  };
};
type Swap = { seat: number; token: GObject };
type Tokens = Partial<Record<number, GObject>>;

const half = 1.3;
const depth = 0.22;
const step = (2 * Math.PI) / TABLE_SECTOR_COUNT;
const scenery = ['map', 'terrain', 'letters', 'storm', 'decal', 'inlay', 'table', 'hand', 'private', 'beacon'];

export function taggedSeat(tag: string | undefined, prefix = 'dz:faction:') {
  if (tag?.startsWith(prefix)) {
    return digits(tag.slice(prefix.length));
  }
  return undefined;
}

/* TTS reports single precision coordinates. Keep points on dividers in the sector starting there. */
function sectorAt({ x, z }: Point) {
  const sector = Math.floor(Math.atan2(-z, x) / step + 0.0000001);
  return (sector + TABLE_SECTOR_COUNT) % TABLE_SECTOR_COUNT;
}

function yaw(sector: number) {
  return (90 + ((sector + 0.5) * 360) / TABLE_SECTOR_COUNT) % 360;
}

function rotation(play: Pick<Play, 'count' | 'ring'>, seat: number) {
  const sector = play.ring?.[seat - 1];
  return sector === undefined ? 180 - ((seat - 1) * 360) / play.count : yaw(sector);
}

function tracking(turns: Play['turns']) {
  return turns && (turns.movement || turns.battle);
}

/* A player can finish a turn while someone else holds the crest. */
function faceDown(play: Play, seat: number, original: boolean) {
  const { turns } = play;
  if (!turns || !tracking(turns)) {
    return original;
  }
  return turns.done.some((id) => play.order[id - 1].seat === seat);
}

/* TTS ignores scaleY on a custom tile. Reload older tiles once to rebuild their colliders. */
function fit(token: GObject) {
  const tile = token.getCustomObject();
  if (tile && 'thickness' in tile && tile.thickness !== undefined && Math.abs(tile.thickness - depth) > 0.001) {
    tile.thickness = depth;
    token.setCustomObject(tile);
    token = token.reload();
  }
  token.use_grid = false;
  token.use_snap_points = false;
  token.setScale(vector(half, 1, half));
  return token;
}

function occupant(ring: number[], sector: number, count: number) {
  for (let i = 0; i < count; i++) {
    if (ring[i] === sector) {
      return i + 1;
    }
  }
  return undefined;
}

function distance({ x, z }: Point) {
  return Math.sqrt(x ** 2 + z ** 2);
}

/* A hovering alliance offer follows its crest. A loose offer still takes space. */
function decoration(piece: GObject) {
  const tag = piece.getGMNotes() ?? '';
  if (piece.type === '3DText' || tag.startsWith('dz:bay:tray:')) {
    return true;
  }
  if (piece.use_gravity === false && taggedSeat(tag, 'dz:alliance:') !== undefined) {
    return true;
  }
  if (!tag.startsWith('dz:')) {
    return false;
  }
  const end = tag.indexOf(':', 3);
  return scenery.includes(end < 0 ? tag.slice(3) : tag.slice(3, end));
}

function blocks(piece: GObject, target: VectorTuple) {
  if (decoration(piece)) {
    return false;
  }
  const p = piece.getPosition();
  if (p.x === undefined || p.z === undefined || (p.y !== undefined && p.y < 0)) {
    return false;
  }
  if (piece.type === 'Tile' || piece.type === 'Custom_Tile') {
    return (p.x - target[0]) ** 2 + (p.z - target[2]) ** 2 < (half + piece.getScale().x) ** 2;
  }
  const bounds = piece.getBounds?.() ?? piece.getBoundsNormalized();
  const q = bounds.center ?? p;
  const dx = Math.max(0, Math.abs(q.x - target[0]) - bounds.size.x / 2);
  const dz = Math.max(0, Math.abs(q.z - target[2]) - bounds.size.z / 2);
  return dx ** 2 + dz ** 2 < half ** 2;
}

function canSwap(piece: GObject) {
  return !piece.getLock() && !motion.busy(piece) && !hasHolder(piece.held_by_color);
}

function blocksLanding(piece: GObject, target: VectorTuple, origin?: VectorTuple) {
  return blocks(piece, target) || (origin && blocks(piece, origin));
}

/* Both landing spots must be clear. The storm marker can share a sector with a crest. */
function clearance(
  token: GObject,
  storm: string | undefined,
  target: VectorTuple,
  other?: number,
  origin?: VectorTuple
) {
  let swap: Swap | undefined;
  for (const piece of getObjects()) {
    if (other !== undefined && taggedSeat(piece.getGMNotes()) === other) {
      if (swap || !canSwap(piece)) {
        return undefined;
      }
      swap = { seat: other, token: piece };
    } else if (piece !== token && piece.getGUID() !== storm && blocksLanding(piece, target, origin)) {
      return undefined;
    }
  }
  if (other === undefined || swap) {
    return { swap };
  }
  return undefined;
}

export function createRing(services: Services) {
  const { table, top, radius, sizes } = services;
  let sectors: number[] = [];

  function initial(seat: number, count: number) {
    return sizes[count - 2].seatSectors[seat - 1];
  }

  function spot(sector: number, down?: boolean) {
    const angle = tableSectorCenterAngle(sector);
    /* Custom tiles pivot at the back face. */
    return vector(radius * Math.cos(angle), top + 0.012 + (down ? depth : 0), -radius * Math.sin(angle));
  }

  function snap(sector: number): LuaMultiReturn<[VectorTuple, number]> {
    return $multi(spot(sector), yaw(sector));
  }

  /* Queues in old saves can still point at shields. Stage each crest under its socket. */
  function stage(data: GObjectData, count: number) {
    const seat = taggedSeat(data.GMNotes);
    if (seat === undefined) {
      return undefined;
    }
    const [p, angle] = snap(initial(seat, count));
    const t = data.Transform;
    t.posX = p[0];
    t.posY = p[1] + 0.45;
    t.posZ = p[2];
    t.rotY = angle;
    t.scaleX = half;
    t.scaleY = 1;
    t.scaleZ = half;
    return true;
  }

  function home(
    token: GObject,
    play: Play,
    seat: number,
    canRelease?: (this: void, token: GObject) => boolean,
    down?: boolean
  ) {
    const sector = play.ring?.[seat - 1];
    if (sector === undefined) {
      const p = table.station(play.count, seat, 4.67, 7.6);
      let turn: VectorTuple | undefined;
      if (down !== undefined) {
        turn = vector(0, token.getRotation().y, down ? 180 : 0);
      }
      motion.home(token, vector(p.x, 0.74, p.z), turn, undefined, canRelease);
      return;
    }
    down ??= faceDown(play, seat, token.is_face_down);
    const target = spot(sector, down);
    const arriving = token.getPosition().y > target[1] + 0.3;
    function rebound() {
      if (arriving && Time?.time !== undefined && play.ring?.[seat - 1] === sector && !hasHolder(token.held_by_color)) {
        motion.arc(token, target, 0, 0.19, 0.14);
      }
    }
    motion.home(token, target, vector(0, yaw(sector), down ? 180 : 0), rebound, canRelease);
  }

  /* In older saves a crest at the shield keeps its initial sector. A crest on the ring keeps its spot. */
  function restore(play: Play, ring: number[], tokens: Tokens) {
    for (let seat = 1; seat <= play.count; seat++) {
      const token = tokens[seat];
      let saved = play.ring?.[seat - 1];
      if (saved === undefined && token) {
        const p = token.getPosition();
        const r = distance(p);
        if (r >= table.ring.inner && r <= table.ring.outer) {
          saved = sectorAt(p);
        }
      }
      if (saved !== undefined && saved !== ring[seat - 1]) {
        const other = occupant(ring, saved, play.count);
        if (other !== undefined) {
          ring[other - 1] = ring[seat - 1];
        }
        ring[seat - 1] = saved;
      }
    }
    sectors = ring;
    play.ring = ring;
  }

  function prepareRing(count: number) {
    const tokens: Tokens = {};
    const ring: number[] = [];
    let frame: GObject | undefined;
    const revision = services.version + ':satin:' + count;
    for (let seat = 1; seat <= count; seat++) {
      ring.push(initial(seat, count));
    }
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      if (tag === 'dz:inlay:rim') {
        if (!frame && piece.memo === revision) {
          frame = piece;
        } else {
          piece.destruct();
        }
      }
      const seat = taggedSeat(tag);
      if (seat !== undefined && ring[seat - 1] !== undefined) {
        tokens[seat] = fit(piece);
      }
    }
    frame ??= spawnRim(ring, services, snap);
    frame.memo = revision;
    frame.interactable = false;
    return { ring, frame, tokens };
  }

  function start(play: Play) {
    const { ring, frame, tokens } = prepareRing(play.count);
    restore(play, ring, tokens);
    const ready = waitForSupport(frame, top);
    function land(seat: number, token: GObject) {
      if (token.isDestroyed() || play.ring !== ring) {
        return;
      }
      if (motion.stowed(token)) {
        if (!ready(token)) {
          Wait.frames(() => land(seat, token), 2);
          return;
        }
        motion.unstow(token, true);
      }
      home(token, play, seat, ready);
    }
    for (let seat = 1; seat <= play.count; seat++) {
      const token = tokens[seat];
      if (token) {
        land(seat, token);
      }
    }
  }

  /* Keep the last landing while the crest travels to a shield, a spice pile or another player. */
  function drop(token: GObject, play: Play, color: PlayerColor): LuaMultiReturn<[boolean?, boolean?]> {
    const seat = taggedSeat(token.getGMNotes());
    const { ring } = play;
    if (seat === undefined || ring?.[seat - 1] === undefined) {
      return $multi();
    }
    const p = token.getPosition();
    const r = distance(p);
    const target = sectorAt(p);
    const origin = ring[seat - 1];
    if (r < 13.5 || r > table.ring.outer || target === origin || !table.participating(color)) {
      home(token, play, seat);
      return $multi();
    }
    const other = occupant(ring, target, play.count);
    const landing = clearance(
      token,
      play.stormGuid,
      spot(target),
      other,
      other === undefined ? undefined : spot(origin)
    );
    if (!landing) {
      table.notify('Clear both spots and unlock the crests to trade sectors.', color);
      home(token, play, seat);
      return $multi();
    }
    const { swap } = landing;
    if (swap) {
      ring[swap.seat - 1] = origin;
      home(swap.token, play, swap.seat);
    }
    ring[seat - 1] = target;
    home(token, play, seat);
    return $multi(true, swap !== undefined);
  }

  return {
    depth,
    sectors: () => sectors,
    initial,
    sectorAt,
    snap,
    stage,
    rotation,
    tracking,
    faceDown,
    home,
    start,
    drop,
  };
}
