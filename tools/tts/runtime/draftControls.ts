import type { Plan } from './draftLayout';
import { variant } from './draftSearch';
import type { Family } from './draftSearch';
import { brass } from './draftTable';
import type { Draft, Item, Kit, Layout, Table } from './draftTable';
import * as motion from './motion';
import { vector } from './vector';

function parkArrow(item: Item) {
  if (!item.parked) {
    motion.park(item.object);
    item.parked = true;
  }
}

const arrowYaw: Partial<Record<keyof typeof controls, number>> = { prev: -90, next: 90 };
const arrow = {
  symbol: 'generic/arrowhead-triangle',
  hint: 'Q goes back. E goes forward. Press F to follow the arrow.',
};
export const controls = {
  prev: arrow,
  next: arrow,
};

// Keep the selector available while borrowing. Only the original ruleset determines what is missing.
export function missing({ rules, failedDecks, borrowDecks }: Pick<Draft, 'rules' | 'failedDecks' | 'borrowDecks'>) {
  const slots: Record<string, boolean> = {};
  for (const { slot } of rules.slots) {
    slots[slot] = !failedDecks?.[slot];
  }
  if (!rules.board) {
    return !slots.spice || !slots.treachery ? 'Borrow map and decks' : 'Borrow a map';
  }
  if (!slots.spice && !slots.treachery) {
    return 'Borrow decks';
  }
  if (!slots.spice) {
    return 'Borrow Spice deck';
  }
  if (!slots.treachery) {
    return 'Borrow Treachery deck';
  }
  if (borrowDecks) {
    return 'Borrow decks';
  }
  return undefined;
}

export function createDraftControls(
  { lettering, medal, flat, seats }: Kit,
  layout: Layout,
  table: Table,
  short: (name: string, limit: number) => string
) {
  const { objects, put, label, write } = table;
  const { status, instruction } = lettering;

  function line(key: string, text: string, style: typeof status, x: number, z: number) {
    label(key, text, style.size, style.ink, x, z);
  }

  function control(key: keyof typeof controls, title: string, x: number, z: number) {
    const { symbol, hint } = controls[key];
    const data = medal.mark('/vector/' + symbol + '.svg', 1.75, '#D5C49C');
    put(key, { ...data, Nickname: title, Description: hint }, x, layout.controlY, z, arrowYaw[key] ?? 0);
  }

  function action(key: string, title: string, caption: string, x: number, z: number, width: number) {
    const tile = put(key, flat.shape(x, z, width, key === 'start'), x, flat.y, z);
    flat.enable(tile.object);
    const data = flat.caption(caption, x, z);
    put(title, data, x, data.Transform.posY, data.Transform.posZ);
  }

  function inspection() {
    const x = -layout.sideX;
    const z = layout.sideZ;
    const heading = lettering.caption('Faction sheet', 7.8, 0.0056, x, z + 7.24);
    if (heading) {
      put('inspect', heading, x, heading.Transform.posY, z + 7.24);
    } else {
      label('inspect', 'Faction sheet', 37, brass, x, z + 7.24);
    }
    const eye = medal.mark('/vector/icon/eye.svg', 2.9, brass);
    put('eye', { ...eye, Locked: true, Tooltip: false }, x, layout.controlY, z);
    line('read', 'Drop a crest here', instruction, x, z - 2.28);
    line('sheet', '', status, x, z - 6.72);
  }

  function prepareTable(s: Draft) {
    table.open(s);
    inspection();
    const heading = lettering.caption(s.rules.ruleset.name, 9.6, 0.013, 0, 15.15);
    if (heading) {
      put('ruleHeading', heading, 0, heading.Transform.posY, 15.15).parked = false;
    }
    line('title', '', lettering.heading, 0, 15.15);
    line('choose', 'Click or flip a crest to add or remove it.', instruction, 0, 13.68);
    line('gesture', '', instruction, 0, 12.52);
    line('status', '', status, 0, 10.96);
    line('empty', '', status, 0, layout.drawZ);
  }

  function place(s: Draft) {
    const { searchX, searchZ } = layout;
    action('start', 'startTitle', 'Start', 12.35, 13.64, 5.2);
    action('random', 'randomTitle', 'Add random', 12.35, 12.02, 5.2);
    control('prev', 'Previous factions', -16.25, searchZ);
    control('next', 'More factions', 16.25, searchZ);
    line('page', '', status, 0, searchZ - 1.08);
    line('detail', '', status, 0, layout.focusZ);
    const input = put('search', lettering.support(searchX, searchZ), searchX, -0.65, searchZ);
    layout.field(input.object, s.search);
    action('scope', 'toggle', 'Show all factions', layout.switchX, searchZ, 7.55);
    action('options', 'optionsTitle', 'Options', -12.35, 13.64, 5.2);
    line('seatHint', 'Q / E to change seats', status, -12.35, 12.02);
  }

  function placeArrow(item: Item, x: number, z: number) {
    if (!item.parked && item.p[0] === x && item.p[2] === z) {
      return;
    }
    item.p = vector(x, layout.controlY, z);
    item.parked = false;
    motion.unpark(item.object, item.p, vector(0, item.yaw, 0));
    item.object.setLock(false);
    item.object.interactable = true;
  }

  function arrows({ arrowX, arrowZ }: Plan<Family>, single?: Family) {
    for (const key of ['prev', 'next']) {
      const item = objects[key];
      if (arrowX === undefined || arrowZ === undefined) {
        parkArrow(item);
      } else {
        placeArrow(item, key === 'prev' ? -arrowX : arrowX, arrowZ);
        item.object.setName((key === 'prev' ? 'Previous ' : 'Next ') + (single ? 'variant' : 'page'));
      }
    }
  }

  function detail(single?: Family) {
    let gesture = 'Press Q or E over a crest to switch variants.';
    let info = '';
    if (single) {
      const row = variant(single);
      info = `${short(row.variantName ?? 'Original', 24)}   ·   ${single.index} / ${single.rows.length}`;
      if (single.enabled) {
        info = 'Already in the draw\n' + info;
      }
      if (single.target !== undefined) {
        const target = single.rows[single.target - 1];
        gesture = `Q or E   ·   Turn for ${short(target.variantName ?? 'Original', 16)}   ·   State ${single.target}`;
      }
    }
    write('gesture', gesture);
    write('detail', info);
    objects.detail.object.setPosition(vector(0, 0.55, single?.enabled ? layout.focusZ : -8.45));
  }

  function pageLabels(s: Draft, searching: boolean) {
    let page = s.pages.length > 1 ? `${s.page} / ${s.pages.length}` : '';
    if (s.matches === 0) {
      page = searching ? 'No matches' : 'No linked factions';
    }
    write('page', page);
    write('toggle', s.allFactions && !searching ? 'Show linked only' : 'Show all factions');
  }

  function title(s: Draft, single?: Family) {
    const heading = objects.ruleHeading;
    if (heading && heading.parked !== !!single) {
      heading.parked = !!single;
      if (heading.parked) {
        motion.park(heading.object);
      } else {
        motion.unpark(heading.object, heading.p, vector(0, 0, 0));
      }
    }
    if (single) {
      write('title', short(variant(single).name, 23));
      return;
    }
    write('title', heading !== undefined ? '' : short(s.rules.ruleset.name, 23));
  }

  function update(s: Draft, plan: Plan<Family>) {
    const { count, shown } = plan;
    const searching = s.search !== '';
    const single = s.matches === 1 && searching ? s.pages[0][0] : undefined;
    arrows(plan, single);
    pageLabels(s, searching);
    title(s, single);
    write('empty', count === 0 ? 'Your picks appear here' : '');
    const players = seats().length + ' seats';
    write('status', `${count} in the draw   ·   ${players}` + (count > shown ? `   ·   ${shown} shown` : ''));
    detail(single);
  }

  return { prepareTable, controls: place, update };
}
