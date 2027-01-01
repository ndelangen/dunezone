import type { createDraftLayout } from './draftLayout';
import { variant } from './draftSearch';
import type { Faction, Family, Selection } from './draftSearch';
import { hasHolder } from './hands';
import * as motion from './motion';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import type { createTableKit } from './tableKit';
import type { Skin } from './terrain';
import { vector } from './vector';

export type Kit = Pick<
  ReturnType<typeof createTableKit>,
  'pieces' | 'table' | 'seats' | 'rack' | 'medal' | 'flat' | 'terrain' | 'sheets' | 'lettering'
>;
export type Layout = ReturnType<typeof createDraftLayout>;
export type Random = (this: void, count: number) => number;
export type Model = Parameters<Kit['terrain']['sample']>[0];
type CrestData = Parameters<Kit['rack']['take']>[1];
type Origin = { p: VectorTuple; radius: number; dealt?: boolean };
type Draw = {
  claim: (this: void, id: string, data: CrestData) => GObject | undefined;
  origins: Record<string, Origin>;
};
type Source = { ruleset: { name: string } };
export type Draft = Selection & {
  rules: Source & { factions: Faction[]; board?: object; slots: { slot: string }[] };
  busy?: boolean | object;
  supplement?: Source;
  board?: object;
  skin?: Skin;
  preview?: { source: object; model?: Model; ready: ReadonlyLuaMap<Skin, boolean> };
  borrowDecks?: boolean;
  failedDecks?: Record<string, boolean>;
  failedExtra?: object;
  fetchingCrests?: boolean;
  waitingForCrests?: boolean;
  picks?: (Faction & { ready: boolean })[];
  offers?: object[];
};
export type Item = {
  key: string;
  object: GObject;
  p: VectorTuple;
  yaw: number;
  guid?: string;
  family?: Family;
  choice?: string;
  parked?: boolean;
  arriving?: boolean;
  small?: boolean;
  diameter?: number;
  press?: { color: PlayerColor; x: number; z: number; at: number };
  model?: Model;
  skin?: Skin;
};
export type Table = ReturnType<typeof createDraftTable>;
export const brass = '#CEAF72';
const prefix = 'dz:draft:';

export function held(item: Item) {
  return !item.object.isDestroyed() && hasHolder(item.object.held_by_color);
}

export function createDraftTable({ pieces, rack, sheets, seats }: Kit, random: Random) {
  const objects: Record<string, Item> = {};
  const samples: Item[] = [];
  let active: Draft | undefined;

  function locate(object?: GObject) {
    if (!object || object.isDestroyed()) {
      return undefined;
    }
    const notes = object.getGMNotes();
    if (notes.startsWith(prefix)) {
      const item = objects[notes.slice(prefix.length)];
      if (item && item.object.getGUID() === object.getGUID()) {
        return item;
      }
    }
    return undefined;
  }

  function home(item: Item) {
    if (objects[item.key] === item && !item.parked && !held(item) && !item.object.isDestroyed()) {
      motion.home(item.object, item.p, vector(0, item.yaw, 0));
    }
  }

  function remove(key: string, delay?: number) {
    const item = objects[key];
    delete objects[key];
    if (!item || item.object.isDestroyed()) {
      return;
    }
    if (item.family && item.choice !== undefined) {
      rack.store({ family: item.family, choice: item.choice, object: item.object }, delay);
    } else {
      item.object.destruct();
    }
  }

  // A crest with several states stays in the rack. The trade table gets a single print.
  function claim(id: string, data: CrestData) {
    const family = active?.families.find((entry) => variant(entry).id === id);
    if (!family || family.rows.length > 1) {
      return undefined;
    }
    const item = Object.values(objects).find((entry) => entry.family === family);
    if (item) {
      remove(item.key);
    }
    return rack.take(family, data);
  }

  function put(
    key: string,
    data: Unplaced,
    x: number,
    y: number,
    z: number,
    angle?: number,
    crest?: { family: Family; entering: boolean }
  ) {
    const family = crest?.family;
    const entering = crest?.entering;
    remove(key);
    position(data, x, entering ? -3 : y, z, angle ?? data.Transform.rotY ?? 0);
    data.GMNotes = prefix + key;
    data.Hands = false;
    data.Sticky = false;
    data.Snap = false;
    data.Grid = false;
    data.DragSelectable = false;
    if (entering) {
      data.Locked = true;
    }
    // A published crest carries its faction colour. Reuse the same object when its page returns.
    const object = family
      ? (rack.take(family, data as CrestData) ?? rack.spawn(family, data))
      : spawnObjectData({ data });
    const item: Item = { key, p: vector(x, y, z), yaw: data.Transform.rotY, object, family };
    objects[key] = item;
    if (family) {
      item.choice = variant(family).id;
      item.guid = object.getGUID();
      if (item.guid === undefined || item.guid === '') {
        Wait.frames(() => {
          if (!object.isDestroyed()) {
            item.guid = object.getGUID();
          }
        }, 2);
      }
    }
    if (family || data.Locked) {
      object.interactable = !data.Locked;
    }
    return item;
  }

  function label(key: string, text: string, size: number, color: string, x: number, z: number) {
    const data = {
      Name: '3DText',
      Locked: true,
      Tooltip: false,
      Text: { Text: text, fontSize: size, colorstate: pieces.tint(color) },
      Transform: { rotX: 90, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    };
    put(key, data, x, 0.55, z);
  }

  function write(key: string, text: string) {
    const item = objects[key];
    if (item && !item.object.isDestroyed()) {
      item.object.TextTool?.setValue(text);
    }
  }

  function message(text: string) {
    write('status', text);
  }

  function collectOrigins() {
    const draw: Draw = { claim, origins: {} };
    for (const item of Object.values(objects)) {
      if (item.choice !== undefined && !item.object.isDestroyed()) {
        draw.origins[item.choice] = { p: item.p, radius: item.object.getScale().x };
      }
    }
    return draw;
  }

  function deal(s: Draft) {
    if (s.fetchingCrests && s.families.some((family) => family.enabled && !family.linked)) {
      message('Loading selected factions');
      return undefined;
    }
    const pool = s.families.filter((family) => family.enabled).map((family) => variant(family));
    const count = seats().length;
    if (pool.length < count) {
      message(`Add ${count - pool.length} more or click Add random.`);
      return false;
    }
    s.picks = [];
    s.offers = [];
    const draw = collectOrigins();
    for (let i = 0; i < count; i++) {
      const [row] = pool.splice(random(pool.length) - 1, 1);
      s.picks.push({ ready: false, ...row });
      const origin = draw.origins[row.id];
      if (origin !== undefined) {
        origin.dealt = true;
      }
    }
    return draw;
  }

  // The trade table owns the remaining crests until they finish shrinking.
  function retire(draw: Draw) {
    for (const item of Object.values(objects)) {
      const origin = item.choice !== undefined ? draw.origins[item.choice] : undefined;
      const o = item.object;
      if (origin && !origin.dealt && !o.isDestroyed()) {
        const { p, radius } = origin;
        motion.cancel(o);
        o.setGMNotes('dz:swap:retiring');
        o.interactable = false;
        o.setLock(true);
        const delay = item.small ? 0 : ((item.family?.slot ?? 1) - 1) * 0.004;
        motion.run(
          delay,
          0.28,
          (t) => {
            if (o.isDestroyed()) {
              return false;
            }
            const k = 1 - 0.92 * t;
            o.setScale(vector(k * radius, k, k * radius));
            o.setPosition(vector(p[0], p[1] - 0.24 * t, p[2]));
            return undefined;
          },
          () => o.destruct()
        );
      }
    }
  }

  function clear(draw?: Draw) {
    if (draw) {
      retire(draw);
    }
    active = undefined;
    for (const key of Object.keys(objects)) {
      delete objects[key];
    }
    samples.length = 0;
    rack.clear();
    sheets.clear();
    for (const object of getObjects()) {
      if ((object.getGMNotes() ?? '').startsWith('dz:draft')) {
        object.destruct();
      }
    }
  }

  function open(s: Draft) {
    clear();
    active = s;
  }

  return {
    active: (s: Draft) => active === s,
    landed: () => !Object.values(objects).some((item) => item.arriving && !item.object.isDestroyed()),
    held: () => Object.values(objects).some((item) => !item.parked && held(item)),
    objects,
    samples,
    locate,
    home,
    remove,
    claim,
    put,
    label,
    write,
    message,
    deal,
    clear,
    open,
  };
}
