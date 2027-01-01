import type { createFlat } from './flat';
import { isCardOrDeck } from './hands';
import { home } from './motion';
import type { createOpeningCards } from './openingCards';
import { controls, instructions } from './openingGuide';
import type { Control } from './openingGuide';
import type { Opening, OpeningPlay, Step } from './openingState';
import type { Row } from './orderRows';
import { taggedSeat } from './ring';
import { vector } from './vector';

type Style = { size: number; ink: string };
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  letters: { instruction: Style; status: Style };
  table: {
    onlyFor: (this: void, piece: GObject, owner?: PlayerSeatColor) => void;
    phaseHeadingZ: number;
  };
  tint: (this: void, color: string) => ColorLettersGuaranteed;
  crest: (this: void, row: Row, diameter: number, selected: boolean) => GObjectData;
  cards: Pick<ReturnType<typeof createOpeningCards>, 'kept' | 'canReset'>;
  flat: Pick<ReturnType<typeof createFlat>, 'y' | 'shape' | 'caption' | 'enable'>;
};

const prefix = 'dz:opening:';
const clear: ColorTuple = [0, 0, 0, 0];

function keyOf(piece: GObject) {
  const tag = piece.getGMNotes();
  if (tag?.startsWith(prefix) && tag.length > prefix.length) {
    return tag.slice(prefix.length);
  }
  return undefined;
}

function report(key: string) {
  return key.endsWith(':count') && taggedSeat(key.slice(0, -':count'.length), 'seat') !== undefined;
}

function summary(dealt: number, kept: number) {
  return `${Math.max(0, dealt - kept)} returned\n${kept} kept`;
}

function controlWidth(reset: boolean, x: number) {
  if (reset) {
    return 6.4;
  }
  return x === 0 ? 10.8 : 8;
}

/* Only the printed crests need transparent click targets. */
function bind(piece: GObject, name: string, description: string, active: boolean) {
  piece.setName(name);
  piece.setDescription(description);
  piece.tooltip = active;
  piece.clearButtons?.();
  if (active) {
    piece.createButton?.({
      click_function: 'openingAction',
      function_owner: Global,
      label: '',
      tooltip: name + '\n' + description,
      width: 790,
      height: 790,
      font_size: 1,
      position: vector(0, 0.145, 0),
      color: clear,
      hover_color: clear,
      press_color: clear,
    });
  }
}

export function createOpeningRail({ seats, letters, table, tint, crest, cards, flat }: Services) {
  let objects: Partial<Record<string, GObject>> = {};
  let tilePositions: Partial<Record<string, VectorTuple>> = {};
  let watching: OpeningPlay | undefined;
  let pending: OpeningPlay | undefined;

  function retire(key: string) {
    const piece = objects[key];
    if (piece && !piece.isDestroyed()) {
      piece.destruct();
    }
    delete objects[key];
    delete tilePositions[key];
  }

  function restore() {
    objects = {};
    tilePositions = {};
    watching = undefined;
    pending = undefined;
    for (const piece of getObjects()) {
      const key = keyOf(piece);
      if (key) {
        /* Hide counts that older saves printed in public before rebuilding private labels. */
        if (report(key)) {
          table.onlyFor(piece);
          piece.TextTool?.setValue('');
        }
        if (taggedSeat(key, 'seat') === undefined || objects[key]) {
          piece.destruct();
        } else {
          objects[key] = piece;
        }
      }
    }
  }

  function place(key: string, data: GObjectData, x: number, y: number, z: number, active: boolean) {
    let piece = objects[key];
    if (!piece || piece.isDestroyed()) {
      data.Locked = true;
      data.GMNotes = prefix + key;
      data.Grid = false;
      data.Snap = false;
      data.Hands = false;
      data.Sticky = false;
      data.DragSelectable = false;
      data.Tooltip = active;
      data.Transform.posX = x;
      data.Transform.posY = y;
      data.Transform.posZ = z;
      piece = spawnObjectData({ data });
      objects[key] = piece;
    } else {
      piece.setPosition(vector(x, y, z));
    }
    piece.setLock(true);
    piece.interactable = active;
    return piece;
  }

  function label(key: string, x: number, z: number, text: string, style: Style, owner?: PlayerSeatColor) {
    const piece = place(
      key,
      {
        Name: '3DText',
        Transform: { posX: x, posY: 0.54, posZ: z, rotX: 90, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
        Text: { Text: '', fontSize: style.size, colorstate: tint(style.ink) },
      },
      x,
      0.54,
      z,
      false
    );
    if (owner) {
      table.onlyFor(piece, owner);
    }
    piece.TextTool?.setFontSize(style.size);
    piece.TextTool?.setValue(text);
    return piece;
  }

  function control({ key, x, z, title, hint, active }: Control) {
    const current = objects[key];
    const caption = key + ':label';
    if (current && !current.isDestroyed()) {
      const p = current.getPosition();
      const intact = !active || objects[caption]?.isDestroyed() === false;
      if (
        intact &&
        current.getName() === title &&
        Math.abs(p.x - x) < 0.01 &&
        Math.abs(p.z - z) < 0.01 &&
        (!active || Math.abs(p.y - flat.y) < 0.01)
      ) {
        return;
      }
      retire(key);
    }
    retire(caption);
    if (!active) {
      label(key, x, z, title, letters.status).setName(title);
      return;
    }
    const reset = key === 'reset';
    const width = controlWidth(reset, x);
    const tile = place(key, flat.shape(x, z, width, !reset), x, flat.y, z, false);
    tilePositions[key] = vector(x, flat.y, z);
    tile.setName(title);
    tile.setDescription(hint);
    flat.enable(tile);
    const data = flat.caption(title, x, z);
    place(caption, data, x, data.Transform.posY, data.Transform.posZ, false);
  }

  /* One move can fire events for a hand, a zone and a container. Count it once. */
  function change(play: OpeningPlay | undefined, piece: GObject) {
    if (!watching || watching !== play || pending || !isCardOrDeck(piece)) {
      return;
    }
    pending = play;
    Wait.frames(() => {
      if (watching !== play || pending !== play) {
        return;
      }
      pending = undefined;
      const held = cards.kept();
      for (const [seat, dealt] of Object.entries(play.opening?.dealt?.traitors ?? {})) {
        const text = objects['seat' + seat + ':count'];
        if (text && !text.isDestroyed() && dealt !== undefined) {
          text.TextTool?.setValue(summary(dealt, held[seats()[Number(seat) - 1]] ?? 0));
        }
      }
    }, 12);
  }

  function seatsFor(play: OpeningPlay, s: Opening, rows: Row[], traitors: boolean) {
    const ledger = s.dealt?.[traitors ? 'traitors' : 'treachery'] ?? {};
    const kept = traitors && Object.keys(ledger).length > 0 ? cards.kept() : undefined;
    if (kept) {
      watching = play;
    }
    const lines = Math.ceil(rows.length / 8);
    const columns = Math.ceil(rows.length / lines);
    const pitch = Math.min(3.08, 21 / columns);
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const line = Math.floor(i / columns);
      const width = Math.min(columns, rows.length - line * columns);
      const x = ((i % columns) - (width - 1) / 2) * pitch;
      const z = ((lines - 1) / 2 - line) * 3.72;
      const key = 'seat' + row.seat;
      const amount = traitors ? s.count : s.players[row.seat - 1].count;
      const dealt = ledger[String(row.seat)];
      const enabled = dealt === undefined && amount > 0;
      const data = crest(row, 2.25, false);
      data.Transform.rotY = 180;
      const piece = place(key, data, x, 0.64, z, enabled);
      const owner = seats()[row.seat - 1];
      bind(piece, 'Deal to ' + row.name, `Deal this hand to ${owner}.`, enabled);
      if (dealt !== undefined && kept && owner) {
        label(key + ':count', x, z - 1.19, summary(dealt, kept[owner] ?? 0), letters.status, owner);
      } else {
        retire(key + ':count');
      }
    }
  }

  function action(piece?: GObject): LuaMultiReturn<[string?, number?]> {
    if (!piece || piece.isDestroyed()) {
      return $multi();
    }
    const key = keyOf(piece);
    if (!key || key.includes(':')) {
      return $multi();
    }
    const current = objects[key];
    if (!current || current.isDestroyed() || current.getGUID() !== piece.getGUID() || !piece.interactable) {
      return $multi();
    }
    return $multi(key, taggedSeat(key, 'seat'));
  }

  /* A forced pickup can bypass the click veto. Restore the tile without dealing. */
  function drop(piece: GObject) {
    const [key] = action(piece);
    const spot = key && tilePositions[key];
    if (spot) {
      home(piece, spot, [0, 0, 0]);
      return true;
    }
    return undefined;
  }

  function guide(play: OpeningPlay, step?: Step) {
    if (!step || step.kind === 'forces' || !play.opening) {
      retire('guide');
      retire('advance');
      return;
    }
    const { text, z, next, nextZ } = instructions(
      play.opening,
      step,
      play.order?.length ?? 0,
      seats(),
      table.phaseHeadingZ
    );
    label('guide', 0, z, text, letters.instruction);
    if (next) {
      label('advance', 0, nextZ, next, letters.instruction);
    } else {
      retire('advance');
    }
  }

  function retireUnused(panel?: ReturnType<typeof controls>) {
    for (const key in objects) {
      const seat = panel?.crests && (taggedSeat(key, 'seat') !== undefined || report(key));
      const keep = panel?.actions.some((item) => key === item.key || key === item.key + ':label');
      if (!seat && !keep && key !== 'guide' && key !== 'advance') {
        retire(key);
      }
    }
  }

  function show(play: OpeningPlay, step?: Step) {
    watching = undefined;
    pending = undefined;
    guide(play, step);
    const s = play.opening;
    const traitors = step?.kind === 'traitors';
    if (!s || (!traitors && step?.kind !== 'treachery')) {
      retireUnused();
      return;
    }
    const panel = controls(s, traitors, cards.canReset(s), play.order?.length ?? 0);
    retireUnused(panel);
    if (!play.order || play.order.length === 0) {
      return;
    }
    if (panel.crests) {
      seatsFor(play, s, play.order, traitors);
    }
    for (const item of panel.actions) {
      control(item);
    }
  }

  return { restore, change, action, drop, guide, show };
}
