import { TABLE_SECTOR_COUNT } from '../../../src/shared/play/tableSettings';
import { wrap } from './animation';
import { beforeForces, slotTag } from './layout';
import type { OpeningLayout } from './layout';
import { taggedSeat } from './ring';
import type { createRing } from './ring';
import { vector } from './vector';

type Slot = { index: number; owner: PlayerSeatColor; x: number; z: number; yaw: number };
type Services = {
  seats: (this: void) => readonly PlayerSeatColor[];
  snap: ReturnType<typeof createRing>['snap'];
  identity: (this: void, piece: GObject) => LuaMultiReturn<[] | [number, string]>;
  leaders: {
    slots: (this: void, seat: number) => Record<string, Slot> | undefined;
    slotFor: (this: void, piece: GObject) => Slot | undefined;
    covered: (this: void, slot: Slot, zone: GObject | undefined, zones: GObject[]) => boolean;
  };
};
type Play = OpeningLayout & {
  count: number;
  ring?: number[];
  tanks?: { seat: number; troops?: { home?: VectorTuple }[] }[];
};
type TroopTags = Partial<Record<string, string>>;
type Active = {
  play: Play;
  leaders: Map<Slot, string>;
  troops: Partial<Record<number, TroopTags>>;
  waiting: boolean;
};

const crest = 'dz:snap:crest';
const leader = 'dz:snap:leader:';
const troop = 'dz:snap:troop:';

function owned(raw: string) {
  const tag = raw.toLowerCase();
  return tag === crest || slotTag(tag, leader) || slotTag(tag, troop);
}

function privateZones(objects: GObject[]) {
  const zones: GObject[] = [];
  const shields: Partial<Record<string, GObject>> = {};
  for (const piece of objects) {
    if (piece.getGMNotes() === 'dz:private') {
      zones.push(piece);
      const owner = piece.getData().FogColor;
      if (owner) {
        shields[owner] = piece;
      }
    }
  }
  return { zones, shields };
}

export function createSnaps({ seats, snap, identity, leaders }: Services) {
  let active: Active | undefined;
  const previous = new WeakMap<GObject, boolean>();

  function attach(piece: GObject, tag?: string) {
    let present = false;
    let removed = false;
    let custom = false;
    for (const old of piece.getTags() ?? []) {
      if (old.toLowerCase() === tag) {
        present = true;
      } else if (owned(old)) {
        piece.removeTag(old);
        removed = true;
      } else {
        custom = true;
      }
    }
    if (tag) {
      if (!present && !removed) {
        previous.set(piece, piece.use_snap_points === true);
      }
      if (!present) {
        piece.addTag(tag);
      }
      piece.use_snap_points = true;
    } else if (removed) {
      // A reloaded stack can still use a player's points when the original setting is unknown.
      const saved = previous.get(piece);
      if (saved === false || (saved === undefined && !custom)) {
        piece.use_snap_points = false;
      }
      previous.delete(piece);
    }
  }

  /* TTS can replace a tile when a player splits a stack. Recheck only the piece in hand. */
  function bind(piece: GObject, initial?: boolean) {
    if (!active) {
      return;
    }
    const notes = piece.getGMNotes() ?? '';
    const index = taggedSeat(notes);
    if (index !== undefined && active.play.ring?.[index - 1] !== undefined) {
      return attach(piece, crest);
    }
    if (piece.type !== 'Stack' && !notes.startsWith('dz:troop:') && !notes.startsWith('dz:leader:')) {
      return;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || !seats()[seat - 1]) {
      return attach(piece);
    }
    if (kind === 'leader') {
      const slot = leaders.slotFor(piece);
      let tag = slot && active.leaders.get(slot);
      if (slot && tag && !initial) {
        // The host may have added another hidden zone since the deal.
        const { zones, shields } = privateZones(getObjects());
        if (!leaders.covered(slot, shields[slot.owner], zones)) {
          tag = undefined;
        }
      }
      return attach(piece, tag);
    }
    attach(piece, active.troops[seat]?.[kind]);
  }

  function start(play: Play) {
    if (typeof Global === 'undefined' || play.queue || !play.ring) {
      return;
    }
    active = { play, leaders: new Map(), troops: {}, waiting: beforeForces(play) };
    const objects = getObjects();
    // Global.setSnapPoints replaces the whole list, including players' points.
    const points: SnapPoint<VectorInput>[] = [];
    for (const point of Global.getSnapPoints() ?? []) {
      const tags = point.tags ?? [];
      if (tags.length !== 1 || !owned(tags[0])) {
        points.push(point);
      }
    }
    function add(tag: string, position: VectorTuple, yaw: number) {
      points.push({ tags: [tag], position, rotation: vector(0, yaw, 0), rotation_snap: true });
      return tag;
    }
    for (let sector = 0; sector < TABLE_SECTOR_COUNT; sector++) {
      const [position, yaw] = snap(sector);
      add(crest, position, yaw);
    }
    const { zones, shields } = privateZones(objects);
    const colors = seats();
    for (let i = 0; i < colors.length; i++) {
      const seat = i + 1;
      for (const slot of Object.values(leaders.slots(seat) ?? {})) {
        if (leaders.covered(slot, shields[colors[i]], zones)) {
          const tag = leader + seat + ':' + slot.index;
          active.leaders.set(slot, add(tag, vector(slot.x, 0.64, slot.z), slot.yaw));
        }
      }
    }
    if (!active.waiting) {
      for (const row of play.tanks ?? []) {
        const seat = row.seat;
        const tags: TroopTags = {};
        const yaw = wrap(180 - ((seat - 1) * 360) / play.count);
        const troops = row.troops ?? [];
        for (let i = 0; i < troops.length; i++) {
          const home = troops[i].home;
          if (home) {
            const tag = troop + seat + ':' + (i + 1);
            tags[String(i + 1)] = add(tag, vector(home[0], 0.65, home[2]), yaw);
          }
        }
        active.troops[seat] = tags;
      }
    }
    Global.setSnapPoints(points);
    for (const piece of objects) {
      bind(piece, true);
    }
  }

  function refresh(play: Play) {
    if (active && active.play === play && active.waiting && !beforeForces(play)) {
      start(play);
    }
  }

  return { bind, start, refresh };
}
