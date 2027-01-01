import { wrap } from './animation';
import { hasHolder } from './hands';
import { stripMarkup } from './label';
import * as motion from './motion';
import type { OrderPlay, Turns } from './order';
import { territories } from './orderRows';
import type { Row } from './orderRows';
import { taggedSeat } from './ring';
import { vector } from './vector';

type Checklist = {
  waiting: Row[];
  hints: Record<number, string>;
  bind: (this: void, play: OrderPlay, crest: GObject) => void;
};
type Tile = GObjectData & { CustomImage: { CustomTile: { Thickness: number } } };
export type CrestServices = {
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    phaseHeadingZ: number;
    participating: (this: void, color: PlayerColor) => boolean;
    privateZone: (this: void, piece: GObject) => GObject | undefined;
  };
  tile: (
    this: void,
    name: string,
    token: string | undefined,
    back: undefined,
    diameter: number,
    stackable: boolean,
    color?: string
  ) => Tile;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  guide: (this: void, object: GObject, play: OrderPlay, color: Color, seconds: number) => void;
  atHome: (this: void, play: OrderPlay, object: GObject, seat: number) => boolean;
  revealing: (this: void, play: OrderPlay) => boolean;
};

const order = 'dz:order:';
const parked = 'dz:parked:order:';
const yaw = 180;

export function placing({ opening }: OrderPlay) {
  const step = opening?.steps[opening.index - 1];
  return step?.kind === 'forces' && !step.before;
}

/* A held crest can return to storage once the player drops it. */
function park(crest: GObject, seat: number | string) {
  if (!hasHolder(crest.held_by_color)) {
    crest.setGMNotes(parked + seat);
    motion.park(crest);
  }
}

/* Older saves drew a ready ring on the underside of each crest. */
function removeReadyRing(crest: GObject) {
  const lines: (VectorLine & { loop?: boolean; points3?: VectorInput[] })[] | undefined = crest.getVectorLines();
  if (lines) {
    const index = lines.findIndex(
      (line) => line.loop && Math.abs(line.thickness - 0.135) < 0.001 && (line.points ?? line.points3)?.length === 48
    );
    if (index >= 0) {
      lines.splice(index, 1);
      crest.setVectorLines(lines);
    }
  }
}

function moved(crest: GObject, pos: VectorTuple, roll: number) {
  const p = crest.getPosition();
  const r = crest.getRotation();
  return (
    Math.abs(p.x - pos[0]) + Math.abs(p.z - pos[2]) > 0.02 ||
    Math.abs(p.y - pos[1]) > 0.03 ||
    Math.abs(wrap(r.y - yaw + 180) - 180) > 0.1 ||
    Math.abs(wrap(r.z - roll + 180) - 180) > 0.1
  );
}

function hint(play: OrderPlay, row: Row, done: boolean) {
  const action = done ? 'Flip to undo.' : 'Flip to mark this faction ready.';
  if (!placing(play)) {
    return action;
  }
  const instructions = row.startText ?? '';
  return (
    (instructions === '' ? '' : instructions + '\n') + 'Turn to highlight reserves and named territories. ' + action
  );
}

function adjust(crest: GObject, seat: number, pos: VectorTuple, scale: number, roll: number, fixed: boolean) {
  if (hasHolder(crest.held_by_color)) {
    return;
  }
  if (Math.abs(crest.getScale().x - scale) > 0.001) {
    crest.setScale(vector(scale, 1, scale));
  }
  const turn = vector(0, yaw, roll);
  if (crest.getGMNotes().startsWith(parked)) {
    crest.setGMNotes(order + seat);
    motion.unpark(crest, pos, turn);
    crest.setLock(fixed);
    crest.interactable = true;
    return;
  }
  if (fixed && !crest.getLock()) {
    crest.setLock(true);
  }
  if (moved(crest, pos, roll) || motion.busy(crest)) {
    motion.home(crest, pos, turn);
  }
}

function restoreCrest(piece: GObject, revival: boolean, onTrack: boolean, previous?: Turns) {
  removeReadyRing(piece);
  if (!revival) {
    piece.clearContextMenu();
  }
  /* A late landing must not restore the previous phase's lock. */
  if (onTrack && (revival || previous?.revival)) {
    motion.cancel(piece);
    piece.setLock(revival);
    piece.interactable = true;
  }
}

function wantedSeats(rows: Row[]) {
  const wanted: Record<number, boolean> = {};
  for (const row of rows) {
    wanted[row.seat] = true;
  }
  return wanted;
}

export function createCrests(services: CrestServices) {
  const { table, seats } = services;
  const crests = new Map<number, GObject>();
  const readyColor = services.tint('#76DED0');
  let checklist: Checklist | undefined;

  function guide(play: OrderPlay, row: Row) {
    const targets = territories(row.startText ?? '', play.labels ?? []);
    const color = stringColorToRGB(seats()[row.seat - 1]);
    const reserve = 'dz:reserve:' + row.seat + ':';
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes() ?? '';
      if (targets[tag] && tag.startsWith('dz:terrain:')) {
        services.guide(piece, play, color, 7);
      } else if (
        (tag === 'dz:reserves:' + row.seat ||
          taggedSeat(tag, reserve) !== undefined ||
          services.atHome(play, piece, row.seat)) &&
        !table.privateZone(piece)
      ) {
        piece.highlightOn(color, 7);
      }
    }
  }

  /* Both sides show the same crest. The red faction back signals a pass during bidding. */
  function spawn(row: Row, pos: VectorTuple, scale: number, roll: number, fixed: boolean) {
    const data = services.tile(row.name, row.token, undefined, scale * 2, false, row.color);
    data.GMNotes = order + row.seat;
    data.Locked = fixed;
    data.Hands = false;
    data.Sticky = false;
    data.HideWhenFaceDown = false;
    data.Grid = false;
    data.Snap = false;
    data.DragSelectable = false;
    data.CustomImage.CustomTile.Thickness = 0.14;
    const t = data.Transform;
    t.posX = pos[0];
    t.posY = pos[1];
    t.posZ = pos[2];
    t.rotY = yaw;
    t.rotZ = roll;
    t.scaleY = 1;
    return spawnObjectData({ data });
  }

  /* Align the edge facing the title. Locked revival tiles cannot settle under gravity. */
  function place(row: Row, index: number, count: number, done: boolean, fixed: boolean) {
    const scale = done ? 0.46 : 0.58;
    const roll = done ? 180 : 0;
    const x = (index + 1 - (count + 1) / 2) * 1.52;
    const pos = vector(x, fixed ? 0.5 : 0.58, table.phaseHeadingZ + 0.28 + scale);
    const crest = crests.get(row.seat);
    if (crest && !crest.isDestroyed()) {
      adjust(crest, row.seat, pos, scale, roll, fixed);
      return crest;
    }
    const fresh = spawn(row, pos, scale, roll, fixed);
    crests.set(row.seat, fresh);
    return fresh;
  }

  function name(row: Row) {
    return seats()[row.seat - 1] + '   /   ' + stripMarkup(row.name);
  }

  function showRevival(play: OrderPlay, entries: Checklist) {
    const { hints, waiting } = entries;
    for (const [seat, crest] of crests) {
      if (hints[seat] === undefined && !crest.isDestroyed() && !crest.getGMNotes().startsWith('dz:parked:')) {
        park(crest, seat);
      }
    }
    for (let i = 0; i < waiting.length; i++) {
      const row = waiting[i];
      const crest = place(row, i, waiting.length, false, true);
      crest.setName(name(row));
      crest.setDescription(hints[row.seat]);
      entries.bind(play, crest);
      crest.highlightOff();
    }
  }

  function update(play: OrderPlay, waiting: Row[], hints: Checklist['hints'], bind: Checklist['bind']) {
    checklist = { waiting, hints, bind };
    showRevival(play, checklist);
  }

  function showReadiness(play: OrderPlay, turns: Turns) {
    for (let i = 0; i < turns.sequence.length; i++) {
      const id = turns.sequence[i];
      const row = play.order[id - 1];
      const done = turns.done.includes(id);
      const crest = place(row, i, turns.sequence.length, done, false);
      crest.setName(name(row) + '   /   ' + (done ? 'Ready' : 'Waiting'));
      crest.setDescription(hint(play, row, done));
      if (done) {
        crest.highlightOn(readyColor);
      } else {
        crest.highlightOff();
      }
    }
  }

  function show(play: OrderPlay, turns: Turns) {
    if (!turns.revival) {
      showReadiness(play, turns);
    } else if (checklist) {
      showRevival(play, checklist);
    }
  }

  function syncCrest(
    piece: GObject,
    wanted: Record<number, boolean>,
    previous: Turns | undefined,
    visible: boolean,
    revival: boolean
  ) {
    const tag = piece.getGMNotes() ?? '';
    const seat = taggedSeat(tag, order) ?? taggedSeat(tag, parked);
    if (seat === undefined) {
      return;
    }
    const stored = tag.startsWith(parked);
    restoreCrest(piece, revival, visible && !stored, previous);
    if (!wanted[seat]) {
      piece.destruct();
      return;
    }
    if (visible) {
      crests.set(seat, piece);
    }
    if (!visible || (revival && stored)) {
      park(piece, seat);
    }
    wanted[seat] = false;
  }

  function sync(play: OrderPlay, previous: Turns | undefined, visible: boolean, revival: boolean) {
    if (previous !== play.turns) {
      checklist = undefined;
    }
    const wanted = wantedSeats(play.order ?? []);
    crests.clear();
    for (const piece of getObjects()) {
      syncCrest(piece, wanted, previous, visible, revival);
    }
  }

  function seat(piece: GObject) {
    const number = taggedSeat(piece.getGMNotes(), order);
    if (number !== undefined) {
      const crest = crests.get(number);
      if (crest && !crest.isDestroyed() && crest.getGUID() === piece.getGUID()) {
        return number;
      }
    }
    return undefined;
  }

  function onDrop(piece: GObject, turns?: Turns) {
    if (turns) {
      return seat(piece) !== undefined;
    }
    const tag = piece.getGMNotes();
    if (taggedSeat(tag, order) !== undefined) {
      park(piece, tag.slice(order.length));
      return true;
    }
    return false;
  }

  function missing() {
    for (const crest of crests.values()) {
      if (crest.isDestroyed()) {
        return true;
      }
    }
    return false;
  }

  return { sync, show, seat, guide, missing, onDrop, checklist: update };
}
