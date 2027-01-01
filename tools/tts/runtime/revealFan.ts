import { hasHolder } from './hands';
import * as motion from './motion';
import type { FanServices } from './revealOutlines';
import { createOutlines } from './revealOutlines';
import type { Kind, Pose } from './revealPose';
import { poseAt, slot } from './revealPose';
import type { Destination } from './revealSpace';
import { blocked } from './revealSpace';
import { vector } from './vector';

const prefix = 'dz:fan:';
const loadingPrefix = 'dz:fan-load:';

type Original = { memo?: string; target?: Destination; scale?: VectorTuple };
type Item = Original & ReturnType<typeof slot> & { marker?: string };
type StoredItem = Omit<Item, 'size'> & { size?: number };
export type RevealSpot = {
  x: number;
  y: number;
  z: number;
  sx: number;
  cards: Destination[];
  fan?: Record<string, StoredItem>;
};
type Landing = Original & Pose & { clear?: boolean };
type Saved = Original & Partial<Pose> & { target: Destination; scale: VectorTuple };

function trigger(piece: GObject, enabled: boolean) {
  for (const collider of piece.getComponentsInChildren?.('Collider') ?? []) {
    collider.set('isTrigger', enabled);
  }
}

/* A collision may have imparted momentum before a saved fan loads. */
function suspend(piece: GObject) {
  trigger(piece, true);
  motion.halt(piece);
}

function solid(piece: GObject) {
  trigger(piece, false);
}

function hover(piece: GObject, moving: boolean) {
  piece.use_gravity = false;
  piece.interactable = !moving;
  piece.setLock(moving);
  trigger(piece, true);
}

function importing(piece: GObject) {
  return piece.spawning || piece.loading_custom;
}

function place(piece: GObject, { pos, rot }: Pose) {
  if (importing(piece)) {
    hover(piece, true);
    piece.setPosition(vector(pos[0], -7, pos[2]));
    return false;
  }
  /* A custom model can replace its collider during import. Disable the new one before raising it. */
  trigger(piece, true);
  piece.setRotation(rot);
  piece.setPosition(pos);
  return true;
}

function tuple({ x, y, z }: Vector): VectorTuple {
  return [x, y, z];
}

/* Stage the original beneath the crest. Its first visible motion is the shared flip. */
function take(
  piece: GObject,
  spot: RevealSpot,
  { kind, index: i, count }: { kind: Kind; index: number; count: number }
) {
  const id = piece.getGUID();
  const item: Item = slot(spot, kind, i, count);
  spot.fan ??= {};
  spot.fan[id] = item;
  item.memo = piece.memo;
  item.marker = 'dz:fan-draw:' + id;
  piece.memo = item.marker;
  hover(piece, true);
  piece.setPosition(vector(spot.x, -7, spot.z));
  piece.setRotation(vector(0, 180, 90));
  /* Release overlapping portraits in a stack over their reserved centre. */
  item.target =
    kind === 'leader' ? { x: spot.x, z: spot.z, y: 2 + (count - i) * 0.15, yaw: 0, leader: true } : spot.cards[i - 1];
  item.scale = tuple(piece.getScale());
  piece.setScale(vector(item.size, 1, item.size));
}

function read(piece: GObject, tag: string) {
  const memo = piece.memo;
  if (!memo?.startsWith(tag) || memo.length <= tag.length) {
    return undefined;
  }
  try {
    const item = JSON.decode<Partial<Landing>>(memo.slice(tag.length));
    if (item && typeof item === 'object') {
      return item;
    }
  } catch {
    /* Imported objects may have unrelated memos. */
  }
  return undefined;
}

function hasPose(item: Partial<Landing>): item is Landing {
  return item.pos !== undefined && item.rot !== undefined;
}

function saved(piece: GObject): Saved | undefined {
  const item = read(piece, prefix);
  if (item?.scale && item.target) {
    return { ...item, scale: item.scale, target: item.target };
  }
  return undefined;
}

function deferred(piece: GObject) {
  const item = read(piece, loadingPrefix);
  if (item && hasPose(item)) {
    return item;
  }
  return undefined;
}

function find(id: string, item: StoredItem) {
  const piece = motion.find(id);
  if (!piece || piece.isDestroyed()) {
    return undefined;
  }
  if (!item.marker || piece.memo === item.marker) {
    return piece;
  }
  return undefined;
}

export function createRevealFan(services: FanServices) {
  const { outline, forget, touch, start, mark } = createOutlines(services);
  const waiting = new WeakMap<GObject, string>();

  function loading(spot: RevealSpot) {
    const fan = spot.fan ?? {};
    for (const id in fan) {
      const piece = find(id, fan[id]);
      if (piece && importing(piece)) {
        return true;
      }
    }
    return false;
  }

  function pose(spot: RevealSpot, angle: number, lift: number) {
    const fan = spot.fan ?? {};
    for (const id in fan) {
      const item = fan[id];
      const piece = find(id, item);
      if (piece) {
        place(piece, poseAt(spot, item, angle, lift));
      }
    }
  }

  function release(piece: GObject) {
    piece.use_gravity = true;
    piece.interactable = true;
    solid(piece);
    piece.setLock(false);
    outline(piece, true);
  }

  function display(piece: GObject) {
    const memo = piece.memo;
    hover(piece, false);
    suspend(piece);
    outline(piece, false);
    Wait.frames(() => {
      if (piece.isDestroyed() || piece.memo !== memo) {
        return;
      }
      if (importing(piece)) {
        restore(piece);
      } else {
        trigger(piece, true);
      }
    }, 2);
  }

  function putAway(piece: GObject, item: Original, objects: GObject[]) {
    const target = item.target;
    if (!target || !item.scale) {
      return false;
    }
    if (!target.leader && blocked(target, objects, prefix)) {
      return false;
    }
    piece.memo = item.memo ?? '';
    piece.setScale(item.scale);
    place(piece, { pos: [target.x, target.y ?? 2, target.z], rot: [0, (target.yaw + 180) % 360, 0] });
    release(piece);
    return true;
  }

  /* An import can outlast the animation and a second save. Put the landing pose on the piece. */
  function waitForImport(piece: GObject, item: Landing) {
    const ticket = loadingPrefix + JSON.encode(item);
    piece.memo = ticket;
    waiting.set(piece, ticket);
    function loaded() {
      if (waiting.get(piece) !== ticket) {
        return;
      }
      if (piece.isDestroyed() || piece.memo !== ticket) {
        waiting.delete(piece);
        return;
      }
      if (importing(piece)) {
        Wait.frames(loaded, 2);
      } else {
        waiting.delete(piece);
        settle(piece, item);
      }
    }
    Wait.frames(loaded, 2);
  }

  function settle(piece: GObject, item: Landing) {
    const readyToClear = item.clear && !importing(piece);
    if (readyToClear && putAway(piece, item, getObjects())) {
      return;
    }
    if (!place(piece, item)) {
      waitForImport(piece, item);
    } else if (item.scale) {
      const { scale, memo, target, pos, rot } = item;
      piece.memo = prefix + JSON.encode({ scale, memo, target, pos, rot });
      display(piece);
    } else {
      /* Older saves kept portraits at full size. */
      piece.memo = item.memo ?? '';
      release(piece);
    }
  }

  function restore(piece: GObject) {
    if (waiting.has(piece)) {
      return;
    }
    const delayed = deferred(piece);
    if (delayed) {
      settle(piece, delayed);
      return;
    }
    const item = saved(piece);
    if (!item) {
      return;
    }
    if (hasPose(item)) {
      settle(piece, item);
    } else if (importing(piece)) {
      const r = piece.getRotation();
      settle(piece, { ...item, pos: tuple(piece.getPosition()), rot: [r.x ?? 0, r.y, r.z] });
    } else {
      display(piece);
    }
  }

  function finish(spot: RevealSpot) {
    const fan = spot.fan ?? {};
    for (const id in fan) {
      const item = fan[id];
      let piece = find(id, item);
      /* Earlier saves could store a provisional GUID during extraction. */
      if (!piece && item.marker) {
        piece = getObjects().find((candidate) => candidate.memo === item.marker);
      }
      if (piece) {
        const { scale, memo, target } = item;
        settle(piece, { ...poseAt(spot, item, 180, 0), scale, memo, target });
      }
    }
    spot.fan = undefined;
  }

  function pick(piece: GObject) {
    const item = saved(piece);
    if (item) {
      piece.memo = item.memo ?? '';
      piece.setScale(item.scale);
      release(piece);
    }
  }

  function clearPiece(piece: GObject, objects: GObject[]) {
    const item = saved(piece);
    if (item) {
      if (!importing(piece)) {
        putAway(piece, item, objects);
        return;
      }
      restore(piece);
    }
    const delayed = deferred(piece);
    if (delayed?.target && !delayed.clear) {
      delayed.clear = true;
      settle(piece, delayed);
    }
  }

  function clear() {
    const objects = getObjects();
    for (const piece of objects) {
      if (!hasHolder(piece.held_by_color)) {
        clearPiece(piece, objects);
      }
    }
  }

  return { forget, touch, start, mark, suspend, solid, slot, take, loading, pose, restore, finish, pick, clear };
}
