import { wrap } from './animation';
import { controls, createDraftControls } from './draftControls';
import { createDraftCrests } from './draftCrests';
import { createDraftSearch, hasArtwork, save, variant } from './draftSearch';
import type { Family } from './draftSearch';
import { createDraftTable, held } from './draftTable';
import type { Draft, Item, Kit, Layout, Random } from './draftTable';
import * as motion from './motion';
import { vector } from './vector';

type Crest = Item & { family: Family };

function crest(item?: Item): item is Crest {
  return item?.family !== undefined;
}

function unavailable(item: Item, object: GObject) {
  return item.arriving || item.parked || object.getLock() || motion.busy(object);
}

function clicked(press: Item['press'], color: PlayerColor, p: Vector) {
  return (
    press !== undefined &&
    press.color === color &&
    Time.time - press.at <= 0.42 &&
    (p.x - press.x) ** 2 + (p.z - press.z) ** 2 < 0.56 ** 2
  );
}

function rotationStep(key: string, flipped: boolean, spin: number, oldSpin: number) {
  if (flipped) {
    return key === 'prev' ? -1 : 1;
  }
  return wrap(spin - oldSpin) > 180 ? -1 : 1;
}

export function createDraft(kit: Kit, layout: Layout, random: Random) {
  const { prepare, paginate, caption: short } = createDraftSearch(kit.lettering, layout.pageSize);
  const table = createDraftTable(kit, random);
  const { objects, home, locate, message, write } = table;
  const panel = createDraftControls(kit, layout, table, short);
  const { show, artworkLoaded } = createDraftCrests(kit, layout, table, short, panel.update);

  function create(s: Draft) {
    panel.prepareTable(s);
    panel.controls(s);
    show(s, undefined, 1);
  }

  function reveal(s: Draft, family: Family) {
    const reset = s.search !== '' || (!family.linked && !s.allFactions);
    if (reset) {
      if (!family.linked) {
        s.allFactions = true;
      }
      paginate(s, '');
      objects.search.object.editInput({ index: 0, value: '' });
    }
    const changed = reset || s.page !== family.page;
    s.page = family.page!;
    show(s, family, changed ? 1 : undefined, false, family);
  }

  function toggleScope(s: Draft) {
    if (!table.active(s) || s.busy || table.held()) {
      return;
    }
    const page = s.allFactions ? (s.browsePage ?? 1) : 1;
    s.allFactions = s.search !== '' || !s.allFactions;
    paginate(s, '', page);
    objects.search.object.editInput({ index: 0, value: '' });
    show(s, undefined, undefined, true);
  }

  function search(s: Draft, value: string, editing?: boolean) {
    if (!table.active(s) || s.busy || table.held()) {
      return;
    }
    if (value !== s.search) {
      // Remember the catalogue page while the player edits or pages through results.
      if (s.search === '') {
        s.browsePage = s.page;
      }
      paginate(s, value);
      show(s, undefined, undefined, true);
    }
    if (!editing) {
      objects.search.object.editInput({ index: 0, value: s.search });
    }
  }

  function add(s: Draft, slug: string) {
    const choice = s.lookup[slug];
    if (!choice) {
      return false;
    }
    const { family, index } = choice;
    family.index = index;
    family.enabled = true;
    reveal(s, family);
    return true;
  }

  function draw(s: Draft) {
    const remaining = s.families.filter((family) => !family.enabled);
    if (remaining.length === 0) {
      message('Every faction is in the pool.');
      return;
    }
    const linked = remaining.filter((family) => family.linked);
    const pool = !s.allFactions && linked.length > 0 ? linked : remaining;
    const family = pool[random(pool.length) - 1];
    family.enabled = true;
    reveal(s, family);
  }

  function destroy(s: Draft, object: GObject) {
    const item = locate(object);
    if (!table.active(s) || !item) {
      return;
    }
    // A native state change destroys the old object before delivering its replacement.
    item.guid = object.getGUID();
    Wait.frames(() => {
      if (table.active(s) && objects[item.key] === item && item.object === object) {
        create(s);
      }
    }, 2);
  }

  function change(s: Draft, item: Crest, enabled: boolean, step: number) {
    const { family } = item;
    family.enabled = enabled;
    if (step !== 0) {
      delete family.target;
    }
    const count = family.rows.length;
    family.index = ((family.index - 1 + step + count) % count) + 1;
    show(s, family, undefined, false, family);
    if (step !== 0 && (s.matches !== 1 || s.search === '' || item.small)) {
      const row = variant(family);
      write(
        'gesture',
        `${short(row.name, 18)}   ·   ${short(row.variantName ?? 'Original', 16)}   ·   ${family.index} of ${count}`
      );
    }
  }

  // Only the first turn follows a search hint. A native state selection always takes precedence.
  function turnVariant(s: Draft, item: Crest, step: number) {
    const { family } = item;
    change(s, item, family.enabled, family.target !== undefined ? family.target - family.index : step);
  }

  function stateChanged(s: Draft, object: GObject, previous?: string) {
    if (!table.active(s) || previous === undefined || previous === '') {
      return;
    }
    for (const item of Object.values(objects)) {
      if (crest(item) && item.guid === previous) {
        const { family } = item;
        const index = object.getStateId();
        if (!family.rows[index - 1]) {
          return;
        }
        item.object = object;
        item.guid = object.getGUID();
        // This state may have last appeared as a smaller token on a different page.
        change(s, item, family.enabled, index - family.index);
        return;
      }
    }
  }

  function pick(color: PlayerColor, object: GObject) {
    const item = locate(object);
    if (!crest(item) || item.arriving || motion.busy(object)) {
      return;
    }
    // Group pickups send separate drops. Even the last release counts as a drag.
    let group = false;
    for (const other of Object.values(objects)) {
      if (other !== item && other.family && held(other) && other.object.held_by_color === color) {
        delete other.press;
        group = true;
      }
    }
    if (group) {
      delete item.press;
      return;
    }
    const p = object.getPosition();
    item.press = { color, x: p.x, z: p.z, at: Time.time };
  }

  function inspect(item: Crest, color: PlayerColor, p: Vector) {
    const x = -layout.sideX;
    const z = layout.sideZ;
    const overSheet = Math.abs(p.x - x) <= 4.4 && Math.abs(p.z - z) <= 6.1;
    if (!overSheet) {
      return false;
    }
    home(item);
    const row = variant(item.family);
    kit.sheets.inspect(row, color, { at: vector(x, 1.21, z), yaw: 180, scale: layout.sheetScale }, (ready) => {
      const name = short(row.name, 16) + '   /   ' + short(row.variantName ?? 'Original', 14);
      write('sheet', ready ? name : '');
    });
    return true;
  }

  function drag(s: Draft, item: Crest, p: Vector) {
    const start = objects.start.p;
    if ((p.x - start[0]) ** 2 + (p.z - start[2]) ** 2 < 2 ** 2) {
      if (item.small) {
        reveal(s, item.family);
        return;
      }
      if (!item.family.enabled) {
        change(s, item, true, 0);
        return;
      }
    } else if (p.z < layout.searchZ && item.family.enabled) {
      change(s, item, false, 0);
      return;
    } else if (Math.abs(p.z - layout.drawZ) < 3.2 && Math.abs(p.x) <= 17 && !item.family.enabled) {
      change(s, item, true, 0);
      return;
    }
    home(item);
  }

  function canDropCrest(s: Draft, item: Item, color: PlayerColor): item is Crest {
    return !s.busy && crest(item) && kit.table.participating(color);
  }

  function drop(s: Draft, color: PlayerColor, object: GObject) {
    const item = locate(object);
    if (!item) {
      return;
    }
    const press = item.press;
    delete item.press;
    if (unavailable(item, object)) {
      return;
    }
    if (item.key === 'skin') {
      panel.skin(s);
      home(item);
      return;
    }
    const p = object.getPosition();
    if (!canDropCrest(s, item, color)) {
      home(item);
      return;
    }
    if (table.held()) {
      home(item);
      message('Set all crests down first.');
      return;
    }
    if (inspect(item, color, p)) {
      return;
    }
    if (clicked(press, color, p)) {
      change(s, item, !item.family.enabled, 0);
      return;
    }
    drag(s, item, p);
  }

  function rotateArrow(s: Draft, flipped: boolean, step: number) {
    const first = objects['crest:1'];
    if (s.matches !== 1 || s.pages[0][0].rows.length <= 1 || !crest(first)) {
      return;
    }
    if (flipped) {
      change(s, first, s.pages[0][0].enabled, step);
    } else {
      turnVariant(s, first, step);
    }
  }

  function rotateCrest(s: Draft, item: Crest, flipped: boolean, step: number) {
    if (flipped) {
      change(s, item, !item.family.enabled, 0);
    } else if (item.family.rows.length === 1) {
      message('This faction has one variant.');
    } else {
      turnVariant(s, item, step);
    }
  }

  function release(item: Item, object: GObject) {
    Wait.frames(() => {
      if (objects[item.key] === item && !object.isDestroyed() && !motion.busy(object)) {
        home(item);
      }
    }, 16);
    delete item.press;
  }

  function canRotate(s: Draft, color: PlayerColor, unchanged: boolean) {
    if (s.busy || !kit.table.participating(color) || unchanged) {
      return false;
    }
    if (table.held()) {
      message('Set all crests down first.');
      return false;
    }
    return true;
  }

  function rotateTarget(s: Draft, item: Item, flipped: boolean, step: number): LuaMultiReturn<[string?, number?]> {
    const key = item.key;
    if ((key === 'prev' || key === 'next') && s.pages.length === 1) {
      rotateArrow(s, flipped, step);
      return $multi();
    }
    if (crest(item)) {
      rotateCrest(s, item, flipped, step);
      return $multi();
    }
    if (key === 'start' && flipped) {
      return $multi('start');
    }
    if (key in controls) {
      return $multi(key, step);
    }
    return $multi();
  }

  function rotate(
    s: Draft,
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number
  ): LuaMultiReturn<[string?, number?]> {
    const item = locate(object);
    if (!item || unavailable(item, object)) {
      return $multi();
    }
    release(item, object);
    const flipped = flip !== oldFlip;
    if (!canRotate(s, color, spin === oldSpin && !flipped)) {
      return $multi();
    }
    const key = item.key;
    const step = rotationStep(key, flipped, spin, oldSpin);
    if (key === 'supply' && flipped && s.failedExtra) {
      return $multi(key, 0);
    }
    return rotateTarget(s, item, flipped, step);
  }

  return {
    prepare,
    save,
    hasArtwork,
    artworkLoaded,
    prepareTable: panel.prepareTable,
    controls: panel.controls,
    skin: panel.skin,
    message,
    landed: table.landed,
    held: table.held,
    claim: table.claim,
    deal: table.deal,
    clear: table.clear,
    create,
    show,
    add,
    draw,
    toggleScope,
    search,
    destroy,
    stateChanged,
    pick,
    drop,
    rotate,
    isControl: (object: GObject, key: string) => locate(object)?.key === key,
  };
}
