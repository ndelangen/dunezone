import type { Battle, Control, Point } from './battleState';
import { sides } from './battleState';
import { nativeTextOffset } from './label';
import * as motion from './motion';
import type { createPieces } from './pieces';
import { vector } from './vector';

export type Pieces = Pick<ReturnType<typeof createPieces>, 'model' | 'tint'>;
export type Button = 'cancel' | 'left' | 'right' | 'choice';
type Part = Button | 'claim' | 'panel' | 'pointer-left' | 'pointer-right';
type Placement = Point & { kind: string; data: GObjectData; active: boolean };
type Caption = Pick<Point, 'x' | 'z'> & { text: string; size: number; tint: string; height?: number };
type Item = {
  object: GObject;
  kind: string;
  pos: VectorTuple;
  rot: VectorTuple;
  active: boolean;
  used: boolean;
  loading: boolean;
  ready?: boolean;
};

const prefix = 'dz:battle:';
const controls: readonly Control[] = ['control', 'plan', 'left', 'right', 'none'];
export const ground = '#211C16';

function colliderMesh(part: Part, pointer: boolean) {
  if (pointer) {
    return 'point-collider';
  }
  return part === 'claim' ? 'claim-collider' : undefined;
}

export function model(pieces: Pieces, part: Part, tint: string) {
  const pointer = part === 'pointer-left' || part === 'pointer-right';
  const mesh = pieces.model('/obj/battle/' + part + '.obj');
  const collider = colliderMesh(part, pointer);
  const color = pieces.tint(tint);
  if (pointer || part === 'panel') {
    color.a = 0.86;
  }
  return {
    Name: 'Custom_Model',
    ColorDiffuse: color,
    HideWhenFaceDown: pointer ? undefined : false,
    CustomMesh: {
      MeshURL: mesh,
      ColliderURL: collider ? pieces.model('/obj/battle/' + collider + '.obj') : mesh,
      Convex: part !== 'panel',
      MaterialIndex: 3,
      TypeIndex: 0,
      CastShadows: !pointer && part !== 'panel',
      CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
    },
    Transform: { posX: 0, posY: -7, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

/* Trigger colliders receive the mouse without pushing a moving wheel. */
export function colliders(object: GObject, interactive: boolean) {
  object.interactable = interactive;
  for (const collider of object.getComponentsInChildren?.('Collider') ?? []) {
    if (interactive) {
      collider.set('isTrigger', true);
    } else {
      collider.set('enabled', false);
    }
  }
}

function float(object: GObject, interactive: boolean) {
  object.use_gravity = false;
  colliders(object, interactive);
}

export function preparePiece(data: GObjectData, key: string, interactive: boolean) {
  data.GMNotes = prefix + key;
  data.Hands = false;
  data.Sticky = false;
  data.Grid = false;
  data.Snap = false;
  data.Locked = true;
  data.DragSelectable = false;
  data.Tooltip = interactive;
  data.Transform.posY = -7;
}

function restore() {
  for (const object of getObjects()) {
    if (object.getGMNotes().startsWith(prefix)) {
      float(object, false);
      object.destruct();
    }
  }
}

function move(item: Item, pos: VectorTuple, active: boolean) {
  item.used = true;
  if (Math.abs(item.pos[0] - pos[0]) + Math.abs(item.pos[2] - pos[2]) > 0.001) {
    item.pos = pos;
    if (!item.loading) {
      motion.home(item.object, pos, item.rot, () => float(item.object, active));
    }
  }
}

function reusable(item: Item | undefined, target: Placement) {
  if (item?.kind !== target.kind || item.active !== target.active) {
    return false;
  }
  return !item.object.isDestroyed();
}

export function createBattlePieces(pieces: Pieces) {
  const items: Record<string, Item> = {};

  function erase(key: string) {
    const item = items[key];
    delete items[key];
    if (item && !item.object.isDestroyed()) {
      item.object.destruct();
    }
  }

  function current(key: string, item: Item, object: GObject) {
    return items[key] === item && !object.isDestroyed();
  }

  /* TTS can replace the imported collider after the spawn callback. Keep it below the table until then. */
  function present(key: string, item: Item, active: boolean, object: GObject) {
    if (!current(key, item, object)) {
      return;
    }
    if (object.spawning || object.loading_custom) {
      Wait.frames(() => present(key, item, active, object), 2);
      return;
    }
    item.loading = false;
    object.setLock(!active);
    float(object, active);
    object.setPosition(item.pos);
    Wait.frames(() => {
      if (current(key, item, object) && !motion.busy(object)) {
        float(object, active);
      }
    }, 3);
  }

  function place(battle: Battle, key: string, target: Placement) {
    const { kind, data, x, y, z, active } = target;
    const prev = items[key];
    const pos = vector(battle.center.x + x, y, battle.center.z + z);
    if (reusable(prev, target)) {
      move(prev, pos, active);
      return prev;
    }
    erase(key);
    preparePiece(data, key, active);
    const pose = data.Transform;
    pose.posX = pos[0];
    pose.posZ = pos[2];
    const entry: Item = {
      used: true,
      loading: true,
      kind,
      pos,
      rot: vector(pose.rotX, pose.rotY, 0),
      active,
      object: spawnObjectData({
        data,
        callback_function: (object) => Wait.frames(() => present(key, entry, active, object), 2),
      }),
    };
    items[key] = entry;
    entry.object.use_gravity = false;
    entry.object.interactable = false;
    return entry;
  }

  function label(battle: Battle, key: string, { x, z, text, size, tint, height = 1.675 }: Caption) {
    const data = {
      Name: '3DText',
      Transform: { posX: 0, posY: -7, posZ: 0, rotX: 90, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
      Text: { Text: text, fontSize: size, colorstate: pieces.tint(tint) },
    };
    const { object } = place(battle, key, {
      kind: 'ink' + size + tint,
      data,
      x,
      y: height,
      z: z + nativeTextOffset(text, size),
      active: false,
    });
    object.TextTool?.setValue(text);
  }

  /* The wheel takes over at the exact angle and centre where the back turns edge-on. */
  function turnBacks(t: number) {
    for (const key of sides) {
      const item = items[key];
      if (item && !item.object.isDestroyed()) {
        const { object, pos } = item;
        if (t === 0) {
          item.used = true;
          item.active = false;
          motion.cancel(object);
          object.setLock(true);
          float(object, false);
          object.setVectorLines([]);
        } else if (t >= 1) {
          erase(key);
        } else {
          const angle = t * t * 90;
          object.setPosition(vector(pos[0], pos[1] + 0.125 * t + 2.04 * Math.sin((angle * Math.PI) / 180), pos[2]));
          object.setRotation(vector(0, item.rot[1], angle));
        }
      }
    }
  }

  function begin() {
    for (const item of Object.values(items)) {
      item.used = false;
    }
  }

  function sweep() {
    for (const [key, item] of Object.entries(items)) {
      if (!item.used) {
        erase(key);
      }
    }
  }

  function clear() {
    for (const key of Object.keys(items)) {
      erase(key);
    }
  }

  function identify(object: GObject) {
    const tag = object.getGMNotes();
    if (tag.startsWith(prefix)) {
      const key = tag.slice(prefix.length);
      const item = items[key];
      if (item && item.object.getGUID() === object.getGUID()) {
        return { key, item };
      }
    }
    return undefined;
  }

  function key(object: GObject): Control | undefined {
    const found = identify(object);
    if (found?.item.active) {
      return controls.find((control) => control === found.key);
    }
    return undefined;
  }

  function repair(object: GObject, redraw: (this: void) => void) {
    const found = identify(object);
    if (found) {
      const { key, item } = found;
      Wait.frames(() => {
        if (items[key] === item && item.object.isDestroyed()) {
          redraw();
        }
      }, 1);
    }
  }

  function home(object: GObject, key: Control) {
    const item = items[key];
    if (!item || object.isDestroyed()) {
      return;
    }
    if (item.object.getGUID() === object.getGUID()) {
      motion.home(object, item.pos, item.rot, () => float(object, true));
    }
  }

  return { place, label, turnBacks, begin, sweep, clear, restore, key, repair, home };
}
