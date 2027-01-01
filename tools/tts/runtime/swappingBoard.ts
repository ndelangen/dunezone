import { hasHolder } from './hands';
import * as motion from './motion';
import type { createSetupProgress } from './setupProgress';
import { position as place } from './stationModel';
import type { Unplaced } from './stationModel';
import type { Offer, SwapState } from './swappingOffers';
import type { createTableKit } from './tableKit';
import { vector } from './vector';

export type Services = Pick<
  ReturnType<typeof createTableKit>,
  'seats' | 'table' | 'pieces' | 'seating' | 'medal' | 'flat' | 'lettering' | 'inlay' | 'sheets'
>;
export type Progress = Pick<ReturnType<typeof createSetupProgress>, 'stage' | 'clear'>;
export type Draw = {
  origins: Partial<Record<string, { p: VectorTuple; radius: number }>>;
  claim: (this: void, id: string, data: GObjectData) => GObject | undefined;
};
type Item = {
  key: string;
  object: GObject;
  p: VectorTuple;
  yaw: number;
  spawning: boolean;
  seat?: number;
  offer?: Offer;
  width?: number;
  revealed?: boolean;
  rotation?: VectorTuple;
  note?: string;
  incoming?: boolean;
  routes?: VectorLineParameter[];
};
type Options = { from?: VectorTuple; concealed?: boolean; claim?: Draw['claim']; id?: string };
export type Board = ReturnType<typeof createSwapBoard>;
const prefix = 'dz:swap:';
export const ring = 11.55;

export function held(object: GObject) {
  return hasHolder(object.held_by_color);
}

export function home(item: Item) {
  if (!item.spawning) {
    motion.home(item.object, item.p, vector(0, item.yaw, 0));
  }
}

function prepare(key: string, data: Unplaced, p: VectorTuple, angle: number, { from, concealed }: Options) {
  /* Dark glass shows pieces parked directly below the play area. */
  const start = concealed ? motion.below : (from ?? p);
  place(data, start[0], start[1], start[2], angle);
  if (concealed || from) {
    data.Locked = true;
  }
  data.GMNotes = prefix + key;
  data.Hands = false;
  data.Sticky = false;
  data.Snap = false;
  data.Grid = false;
  data.DragSelectable = false;
  return data;
}

function hitRadius(kind: string, exact: boolean) {
  if (kind === 'target:') {
    return exact ? 1.56 : 2.18;
  }
  return exact ? 2.05 : 3.2;
}

function clear() {
  for (const object of getObjects()) {
    if (object.getGMNotes()?.startsWith(prefix)) {
      object.destruct();
    }
  }
}

export function createSwapBoard({ seats, pieces, seating, lettering }: Services) {
  const stage: { active?: SwapState; objects: Record<string, Item>; dealing: boolean; repair: boolean } = {
    objects: {},
    dealing: false,
    repair: false,
  };

  function position(seat: number, radius: number, height: number, side = 0) {
    const angle = ((seat - 1) * 2 * Math.PI) / seats().length;
    return vector(
      radius * Math.sin(angle) + side * Math.cos(angle),
      height,
      -radius * Math.cos(angle) + side * Math.sin(angle)
    );
  }

  function yaw(seat: number) {
    return (-(seat - 1) * 360) / seats().length;
  }

  function anyHeld() {
    return seating.busy() || Object.values(stage.objects).some(({ object }) => !object.isDestroyed() && held(object));
  }

  function put(key: string, piece: Unplaced, p: VectorTuple, angle = 0, options: Options = {}): Item {
    const { from, claim, id } = options;
    const data = prepare(key, piece, p, angle, options);
    function spawned() {
      if (stage.objects[key] === item) {
        item.spawning = false;
        home(item);
      }
    }
    const object =
      (id !== undefined ? claim?.(id, data) : undefined) ??
      spawnObjectData({ data, callback_function: from ? spawned : undefined });
    const item = { key, object, p, yaw: angle, spawning: from !== undefined };
    stage.objects[key] = item;
    object.interactable = !data.Locked;
    if (key.startsWith('crest:') || key.startsWith('offer:')) {
      object.measure_movement = true;
    }
    if (from) {
      motion.stage(object, p);
    }
    return item;
  }

  function remove(key: string) {
    const item = stage.objects[key];
    delete stage.objects[key];
    if (item && !item.object.isDestroyed()) {
      item.object.destruct();
    }
  }

  function label(key: string, text: string, p: VectorTuple, size: number, color: string, angle?: number) {
    if (key === 'title') {
      const heading = lettering.caption(text, 14, 0.0105, p[0], p[2]);
      if (heading) {
        put(key, heading, vector(p[0], heading.Transform.posY, p[2]), angle);
        return;
      }
    }
    const data = {
      Name: '3DText',
      Locked: true,
      Tooltip: false,
      Text: { Text: text, colorstate: pieces.tint(color), fontSize: size },
      Transform: { rotX: 90, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    };
    put(key, data, p, angle);
  }

  function write(key: string, text: string) {
    const item = stage.objects[key];
    if (item && !item.object.isDestroyed()) {
      item.object.TextTool?.setValue(text);
    }
  }

  function message(text: string) {
    write('status', text);
  }

  function locate(object: GObject) {
    if (stage.repair) {
      return undefined;
    }
    const tag = object.getGMNotes();
    if (tag?.startsWith(prefix)) {
      const item = stage.objects[tag.slice(prefix.length)];
      if (item && item.object.getGUID() === object.getGUID()) {
        return item;
      }
    }
    return undefined;
  }

  function droppedOn(p: Vector, exact = false) {
    for (let seat = 1; seat <= seats().length; seat++) {
      for (const kind of ['target:', 'crest:']) {
        const q = stage.objects[kind + seat]?.p;
        const radius = hitRadius(kind, exact);
        if (q && (p.x - q[0]) ** 2 + (p.z - q[2]) ** 2 < radius ** 2) {
          return { seat, p: q, radius };
        }
      }
    }
    return undefined;
  }

  // Keep the seat locations fixed while the original pieces fly to their new homes.
  function exchange(kind: 'crest:' | 'target:', a: number, b: number) {
    const left = stage.objects[kind + a];
    const right = stage.objects[kind + b];
    [left.object, right.object] = [right.object, left.object];
    left.object.setGMNotes(prefix + left.key);
    right.object.setGMNotes(prefix + right.key);
    home(left);
    home(right);
  }

  return {
    stage,
    position,
    yaw,
    held: anyHeld,
    put,
    remove,
    label,
    write,
    message,
    locate,
    droppedOn,
    exchange,
    clear,
  };
}
