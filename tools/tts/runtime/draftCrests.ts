import type { Plan } from './draftLayout';
import { variant } from './draftSearch';
import type { Family } from './draftSearch';
import { brass, held } from './draftTable';
import type { Draft, Item, Kit, Layout, Table } from './draftTable';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { vector } from './vector';

type Tile = Plan<Family>['byKey'][string];

function moved(item: Item, tile: Tile) {
  return item.p[0] !== tile.x || item.p[2] !== tile.z || item.diameter !== tile.diameter;
}

function needsReplacement(item: Item, family: Family, tile: Tile | undefined, filtering: boolean, changed?: Family) {
  if (
    tile?.family !== family ||
    item.object.isDestroyed() ||
    item.choice !== variant(family).id ||
    family === changed
  ) {
    return true;
  }
  return (item.arriving && (filtering || moved(item, tile))) || (filtering && motion.busy(item.object));
}

export function createDraftCrests(
  { pieces, medal, rack }: Kit,
  layout: Layout,
  table: Table,
  short: (name: string, limit: number) => string,
  update: (s: Draft, plan: Plan<Family>) => void
) {
  const { objects, home, remove, put, label, write } = table;

  // A fast page turn can replace the object before the animation finishes.
  function arrive(item: Item, delay: number, spin: number) {
    const { object: o, p, yaw } = item;
    const height = Math.max(2.65, o.getScale().x * ((76 * Math.PI) / 180));
    item.arriving = true;
    motion.run(
      delay,
      0.33,
      (t) => {
        if (objects[item.key] !== item || o.isDestroyed()) {
          return false;
        }
        const r = 0.962 + 0.038 * t;
        const a = spin * (1 - t) * 0.085;
        const x = p[0] * r;
        const z = p[2] * r;
        o.setPosition(
          vector(x * Math.cos(a) + z * Math.sin(a), p[1] + (1 - t) * height, z * Math.cos(a) - x * Math.sin(a))
        );
        o.setRotation(vector(0, yaw + spin * 54 * (1 - t), (1 - t) * 76));
        return undefined;
      },
      () => {
        Wait.frames(() => {
          if (objects[item.key] === item && !o.isDestroyed()) {
            delete item.arriving;
            o.setLock(false);
            o.interactable = true;
          }
        }, 2);
      }
    );
  }

  function grow(item: Item, slot: number) {
    const { object: o, p: target } = item;
    const radius = o.getScale().x;
    o.setScale(vector(radius * 0.55, 1, radius * 0.55));
    motion.run((slot - 1) * 0.005, 0.19, (t) => {
      if (objects[item.key] !== item || item.p !== target || o.isDestroyed()) {
        return false;
      }
      if (held(item)) {
        o.setScale(vector(radius, 1, radius));
        return false;
      }
      const r = radius * (0.55 + 0.45 * t);
      o.setScale(vector(r, 1, r));
      return undefined;
    });
  }

  function display(tile: Tile, highlight: boolean, delay?: number, direction = 1) {
    const { family, key } = tile;
    const row = variant(family);
    const data = medal.crest(row, tile.diameter, family.enabled);
    if (tile.offPage) {
      data.Nickname = 'In the draw   /   ' + data.Nickname;
    }
    data.Description =
      (family.enabled ? 'Click, flip or drag down to remove.' : 'Click, flip or drag to the top row to add.') +
      (family.rows.length > 1 ? `\nPress Q or E to change variants. ${family.index} / ${family.rows.length}` : '') +
      '\nDrop on the eye to read the faction sheet.' +
      '\nhttps://dune.zone/factions/' +
      row.slug;
    const entering = delay !== undefined && Time?.time !== undefined;
    const item = put(key, data, tile.x, 0.65, tile.z, 180, { family, entering });
    item.small = tile.offPage;
    item.diameter = tile.diameter;
    if (entering) {
      arrive(item, delay, direction);
    }
    if (highlight) {
      item.object.highlightOn(pieces.tint(brass), 1.6);
    }
    return item;
  }

  /* Selection names stay with the row. Search hints follow their crests into the draw. */
  function captions(s: Draft, plan: Plan<Family>) {
    const used: Record<string, boolean> = {};
    function caption(key: string, text: string, x: number, z: number, size: number) {
      used[key] = true;
      if (!objects[key]) {
        label(key, text, size, '#EAE0BD', x, z);
      } else {
        objects[key].object.setPosition(vector(x, 0.55, z));
        write(key, text);
      }
    }
    function captionTile(tile: Tile) {
      const family = tile.family;
      const row = variant(family);
      const hint = s.search !== '' && s.matches > 1 && s.matches <= 8 && !tile.offPage;
      const z = tile.z - tile.diameter / 2 - 0.56;
      if (hint && (tile.name !== undefined || !family.enabled)) {
        const edition =
          family.target === undefined
            ? short(row.variantName ?? 'Original', 16)
            : 'Turn for ' + short(family.rows[family.target - 1].variantName ?? 'Original', 12);
        caption('caption:' + family.slot, short(row.name, 16) + '\n' + edition, tile.x, z - 0.12, 25);
      } else if (tile.name !== undefined) {
        const limit = Math.min(17, Math.floor(tile.diameter * 4.65));
        caption('picked:' + tile.name, short(row.name, limit), tile.x, z, plan.count > 10 ? 25 : 32);
      }
    }
    for (const tile of Object.values(plan.byKey)) {
      captionTile(tile);
    }
    for (const key of Object.keys(objects)) {
      if (!used[key] && (key.startsWith('caption:') || key.startsWith('picked:'))) {
        remove(key);
      }
    }
  }

  function exitDelay(item: Item, page: number, plan: Plan<Family>, direction?: number) {
    const o = item.object;
    if (
      item.arriving ||
      o.isDestroyed() ||
      motion.busy(o) ||
      item.family?.enabled ||
      item.family?.page === page ||
      !layout.clearOfResults(o, plan)
    ) {
      return undefined;
    }
    const index = taggedSeat(item.key, 'crest:') ?? 1;
    return (direction === -1 ? layout.pageSize - index : index - 1) * 0.004;
  }

  /* Return displaced crests to the rack before filling the new slots. */
  function displace(s: Draft, plan: Plan<Family>, filtering: boolean, direction?: number, changed?: Family) {
    const visible = new Set<Family>();
    const removed: Item[] = [];
    for (const item of Object.values(objects)) {
      if (item.family) {
        const tile = plan.byKey[item.key];
        visible.add(item.family);
        if (needsReplacement(item, item.family, tile, filtering, changed)) {
          removed.push(item);
        }
      }
    }
    for (const item of removed) {
      remove(item.key, exitDelay(item, s.page, plan, direction));
    }
    return { visible, removed: removed.length };
  }

  /* Players can search and pick while artwork downloads. Only spawn tokens with pinned artwork. */
  function readyPlan(s: Draft) {
    const plan = layout.plan(s);
    delete s.waitingForCrests;
    if (s.fetchingCrests) {
      for (const tile of Object.values(plan.byKey)) {
        if (!tile.family.linked) {
          delete plan.byKey[tile.key];
          s.waitingForCrests = true;
        }
      }
    }
    return plan;
  }

  function reposition(item: Item, tile: Tile, filtering: boolean, selected: boolean) {
    if (!moved(item, tile)) {
      if (selected) {
        item.object.highlightOn(pieces.tint(brass), 1.6);
        home(item);
      }
      return;
    }
    item.p = vector(tile.x, 0.65, tile.z);
    item.diameter = tile.diameter;
    const r = tile.diameter / 2;
    item.object.setScale(vector(r, 1, r));
    if (filtering) {
      motion.unpark(item.object, item.p, vector(0, 180, 0));
    } else {
      home(item);
    }
  }

  function entranceDelay(s: Draft, slot: number, direction: number, removed: number) {
    const n = s.pages[s.page - 1].length;
    const delay = (direction > 0 ? slot - 1 : n - slot) * Math.min(0.033, 1.12 / Math.max(n, 1));
    return removed > 0 ? delay + rack.exitDuration : delay;
  }

  function show(s: Draft, highlight?: Family, direction?: number, filtering = false, changed?: Family) {
    const plan = readyPlan(s);
    rack.finishExits();
    const { visible, removed } = displace(s, plan, filtering, direction, changed);
    for (const tile of Object.values(plan.byKey)) {
      const item = objects[tile.key];
      const selected = tile.family === highlight;
      if (item !== undefined) {
        reposition(item, tile, filtering, selected);
      } else {
        const slot = tile.family.slot ?? 1;
        const entering = !visible.has(tile.family);
        const delay = direction !== undefined && entering ? entranceDelay(s, slot, direction, removed) : undefined;
        const fresh = display(tile, selected, delay, direction);
        if (filtering && plan.choices > 1 && entering) {
          grow(fresh, slot);
        }
      }
    }
    captions(s, plan);
    update(s, plan);
    if (s.waitingForCrests) {
      table.message('Loading more factions');
    }
  }

  function artworkLoaded(s: Draft) {
    delete s.fetchingCrests;
    if (table.active(s) && s.waitingForCrests) {
      show(s);
    }
  }
  return { show, artworkLoaded };
}
