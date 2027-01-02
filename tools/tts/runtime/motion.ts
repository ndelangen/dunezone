import { seatColors } from '../seatColors';
import { run } from './animation';
import { hasHolder, isCardOrDeck } from './hands';
import { vector } from './vector';

export { loaded, reveal, run, sweep } from './animation';

/* Park colliders beyond the largest table. */
export const below: VectorTuple = [42, -5, 42];
const hidden: PlayerColor[] = ['Grey', 'Black', ...seatColors];
const landing = 'dz:landing:';
const storage = 'dz:stowed:';
type Point = VectorTuple | { x: number; y: number; z: number };
type Destination = { position?: VectorTuple; rotation?: VectorTuple; locked: boolean; interactive: boolean };
type Flight = Destination & { staged?: boolean; memo?: string };
type Pending = Record<string, Destination>;
type Landing = [number, number, number, string?, boolean?];
type Stowed = [number, boolean, string, number?, number?, VectorTuple?];
type Callback = (this: void) => void;
type Key = GObject | string;
const moves = new Map<Key, Flight>();
const parking = new Map<Key, object>();

function xyz(point: Point): VectorTuple {
  if ('x' in point) {
    return [point.x, point.y, point.z];
  }
  return [point[0], point[1], point[2]];
}

/**
 * Clear a piece's momentum.
 * TTS keeps a locked piece kinematic, and a new one for its first few frames, and Unity logs a warning if a script sets a kinematic body's velocity.
 * Such a body has no momentum to clear.
 */
export function halt(piece: GObject) {
  if (piece.getComponent?.('Rigidbody')?.get('isKinematic') === true) {
    return;
  }
  piece.setVelocity?.(vector(0, 0, 0));
  piece.setAngularVelocity?.(vector(0, 0, 0));
}

/* TTS assigns the permanent GUID in the spawn callback. */
function key(piece: GObject): Key {
  if (piece.spawning) {
    return piece;
  }
  const id = piece.getGUID();
  return id === undefined || id === '' ? piece : id;
}

function current(piece: GObject) {
  return moves.get(key(piece)) ?? moves.get(piece);
}

export function busy(piece: GObject) {
  return current(piece) !== undefined;
}

/* A second drop in the same frame must leave the first piece room to land. */
export function landingPoint(piece: GObject) {
  const point = current(piece)?.position;
  return point ? { x: point[0], z: point[2] } : piece.getPosition();
}

/* A payment can grow while its pile is moving. */
export function interactive(piece: GObject, enabled: boolean) {
  const flight = current(piece);
  if (flight) {
    flight.interactive = enabled;
  } else {
    piece.interactable = enabled;
  }
}

export function cancel(piece: GObject) {
  const id = key(piece);
  moves.delete(id);
  moves.delete(piece);
  parking.delete(id);
  parking.delete(piece);
}

function hold(piece: GObject, id: Key, flight: Flight) {
  moves.set(id, flight);
  piece.interactable = false;
  piece.setLock(true);
}

/* Saves made before the spawn callback carry the landing point in the piece's memo. */
export function stage(piece: GObject, position: Point, locked = false) {
  const point = xyz(position);
  const memo = piece.memo ?? '';
  const saved: Landing = [...point];
  if (memo !== '' || locked) {
    saved[3] = memo;
  }
  if (locked) {
    saved[4] = true;
  }
  piece.memo = landing + JSON.encode(saved);
  hold(piece, key(piece), { position: point, locked, interactive: true, staged: true, memo });
}

function settle(piece: GObject, move: Destination) {
  if (move.position) {
    piece.setPosition(move.position);
  }
  if (move.rotation) {
    piece.setRotation(move.rotation);
  }
  piece.setLock(move.locked);
  piece.interactable = move.interactive;
}

function destination(piece: GObject, prev?: Flight, position?: Point, rotation?: Point): Destination {
  return {
    locked: prev?.locked ?? piece.getLock(),
    interactive: prev?.interactive ?? piece.interactable !== false,
    position: position ? xyz(position) : prev?.position,
    rotation: rotation ? xyz(rotation) : prev?.rotation,
  };
}

function begin(piece: GObject, position?: Point, rotation?: Point) {
  if (piece.isDestroyed() || hasHolder(piece.held_by_color)) {
    return undefined;
  }
  const id = key(piece);
  const prev = moves.get(id) ?? moves.get(piece);
  if (prev?.staged) {
    piece.memo = prev.memo;
  }
  const move = destination(piece, prev, position, rotation);
  moves.delete(piece);
  hold(piece, id, move);
  return { id, move };
}

/* A replacement flight owns the lock and callback, even after a delayed spawn. */
function active(piece: GObject, id: Key, move: Destination) {
  if (moves.get(id) !== move) {
    return false;
  }
  if (piece.isDestroyed()) {
    moves.delete(id);
    return false;
  }
  return true;
}

function startGlide(piece: GObject, move: Destination) {
  if (move.rotation) {
    piece.setRotationSmooth(move.rotation, false, true);
  }
  if (move.position) {
    piece.setPositionSmooth(move.position, false, true);
  }
  return Time?.time !== undefined && piece.isSmoothMoving !== undefined ? Time.time + 4 : undefined;
}

type ReleaseCheck = (this: void, piece: GObject) => boolean;

function readyToLand(piece: GObject, deadline: number | undefined, canRelease?: ReleaseCheck) {
  const beforeDeadline = deadline !== undefined && Time.time < deadline;
  if (beforeDeadline && piece.isSmoothMoving()) {
    return false;
  }
  /* The landing surface can still be downloading after the flight ends. */
  return !canRelease || canRelease(piece);
}

export function home(piece: GObject, position?: Point, rotation?: Point, done?: Callback, canRelease?: ReleaseCheck) {
  const flight = begin(piece, position, rotation);
  if (!flight) {
    return;
  }
  const { move, id } = flight;
  const deadline = startGlide(piece, move);
  function finish() {
    if (!active(piece, id, move)) {
      return;
    }
    if (!readyToLand(piece, deadline, canRelease)) {
      Wait.frames(finish, 2);
      return;
    }
    moves.delete(id);
    settle(piece, move);
    done?.();
  }
  if (deadline !== undefined) {
    Wait.frames(finish, 2);
  } else {
    finish();
  }
}

export function arc(piece: GObject, position: Point, delay: number, duration: number, lift: number, done?: Callback) {
  const flight = begin(piece, position);
  if (!flight?.move.position) {
    return;
  }
  const { id, move } = flight;
  const [x, y, z] = xyz(piece.getPosition());
  const [tx, ty, tz] = flight.move.position;
  run(
    delay,
    duration,
    (t) => {
      if (!active(piece, id, move)) {
        return false;
      }
      piece.setPosition(vector(x + (tx - x) * t, y + (ty - y) * t + lift * Math.sin(Math.PI * t), z + (tz - z) * t));
      return undefined;
    },
    () => {
      moves.delete(id);
      settle(piece, move);
      done?.();
    }
  );
}

/* A reload in TTS runs the script again and starts without flights. Tests keep the module loaded. */
export function forget() {
  moves.clear();
  parking.clear();
}

export function save() {
  let pending: Pending | undefined;
  for (const [id, move] of moves) {
    if (!move.staged) {
      const guid = typeof id === 'string' ? id : id.getGUID();
      if (guid !== undefined && guid !== '') {
        pending ??= {};
        pending[guid] = move;
      }
    }
  }
  return pending;
}

/* On load, getObjects can see a piece before the GUID index does. */
export function find(id: string) {
  return getObjectFromGUID(id) ?? getObjects().find((piece) => piece.getGUID() === id);
}

export function restore(pending?: Pending) {
  for (const [id, move] of Object.entries(pending ?? {})) {
    const piece = find(id);
    if (piece) {
      settle(piece, move);
    }
  }
}

export function resumeSpawn(piece: GObject) {
  const memo = piece.memo ?? '';
  if (memo.startsWith(landing)) {
    const saved = JSON.decode<Landing>(memo.slice(landing.length));
    if (saved) {
      const [x, y, z, prior, locked] = saved;
      piece.memo = prior ?? '';
      settle(piece, { position: [x, y, z], locked: locked === true, interactive: true });
    }
  }
}

export function stowed(piece: GObject) {
  return (piece.memo ?? '').startsWith(storage);
}

function storedPosition(piece: GObject) {
  return JSON.decode<Stowed>((piece.memo ?? '').slice(storage.length));
}

/* Older deck memos can omit either coordinate or store it as text. */
function coordinate(value: unknown, fallback: number) {
  const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) ? parsed : fallback;
}

export function stow(piece: GObject, locked?: boolean, original?: VectorTuple) {
  resumeSpawn(piece);
  cancel(piece);
  const p = piece.getPosition();
  let saved: Stowed | undefined;
  if (!stowed(piece)) {
    const [x, y, z] = original ?? xyz(p);
    saved = [y < 0 ? y + 5 : y, locked ?? piece.getLock(), piece.memo ?? '', x, z];
  }
  piece.setLock(true);
  piece.interactable = false;
  piece.setInvisibleTo(hidden);
  if (isCardOrDeck(piece)) {
    /* Hotseat can expose a hidden deck after a seat change. Shrink it inside the table. */
    saved ??= storedPosition(piece);
    if (saved) {
      const x = coordinate(saved[3], p.x);
      const z = coordinate(saved[4], p.z);
      saved[3] = x;
      saved[4] = z;
      saved[5] ??= xyz(piece.getScale());
      piece.setScale(vector(0.001, 0.001, 0.001));
      piece.setPosition(vector(x / 2, -0.75, z / 2));
    }
  } else if (p.y >= 0) {
    piece.setPosition(vector(p.x, p.y - 5, p.z));
  }
  if (saved) {
    piece.memo = storage + JSON.encode(saved);
  }
}

export function unstow(piece: GObject, enabled: boolean, beforeShow?: (this: void, piece: GObject) => void) {
  if (!stowed(piece)) {
    return;
  }
  const saved = storedPosition(piece);
  if (!saved) {
    return;
  }
  const [y, locked, memo, x, z, scale] = saved;
  const p = piece.getPosition();
  piece.memo = memo;
  piece.setPosition(vector(coordinate(x, p.x), y, coordinate(z, p.z)));
  if (scale) {
    piece.setScale(scale);
  }
  piece.interactable = enabled;
  piece.setLock(locked);
  beforeShow?.(piece);
  piece.setInvisibleTo([]);
}

export function park(piece: GObject) {
  cancel(piece);
  piece.setLock(true);
  piece.interactable = false;
  piece.setInvisibleTo(hidden);
  piece.highlightOff();
  const id = key(piece);
  const ticket = {};
  parking.set(id, ticket);
  piece.setPosition(below);
  /* A native turn can finish after the script has parked the crest. */
  function check() {
    if (parking.get(id) !== ticket || piece.isDestroyed()) {
      return;
    }
    if (piece.getPosition().y > -4) {
      piece.setPosition(below);
    }
  }
  Wait.frames(check, 2);
  Wait.time(() => {
    check();
    if (parking.get(id) === ticket) {
      parking.delete(id);
    }
  }, 0.6);
}

export function unpark(piece: GObject, position: VectorTuple, rotation: VectorTuple) {
  cancel(piece);
  piece.setPosition(position);
  piece.setRotation(rotation);
  piece.setInvisibleTo([]);
}
