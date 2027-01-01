import { wrap } from './animation';
import type { Definition } from './kit';
import type { PlanServices } from './layoutPlan';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import { vector } from './vector';

type Point = { x: number; z: number };
export type Slot = Point & { radius: number; owner: PlayerSeatColor; index: number; yaw: number; previous?: Point };
type Roster = Partial<Record<number, Record<string, Slot>>>;
type Well = { slot: Slot; key: string };
type Rank = { index: number; value: number };
type Play = { count: number; previews?: { leaders?: Partial<Record<string, string[]>> }; queue?: GObjectData[] };
type Row = { seat: number; strengths?: (number | false)[] };
type Mesh = { DiffuseURL?: string; ColliderURL?: string; TypeIndex?: number; Convex?: boolean };
type Services = {
  seats: PlanServices['seats'];
  table: Pick<PlanServices['table'], 'leaderRail' | 'scale' | 'station'> & {
    onlyFor: (this: void, piece: GObject, owner: PlayerSeatColor) => void;
  };
  pieces: Pick<PlanServices['pieces'], 'model'> & { tileFront: (this: void, data: GObjectData) => string | undefined };
  plan: {
    zoneOf: (this: void, piece: GObject) => GObject | undefined;
    covers: (this: void, zone: GObject, point: Point, margin: number) => boolean;
  };
  medal: { reserve: (this: void, troop: object, diameter: number) => Unplaced & { CustomMesh: Mesh } };
};

/* Lua's tonumber treats blank text and the word Infinity as symbolic values. */
function leaderStrength(raw?: string | number) {
  const value = typeof raw === 'string' && raw.trim() !== '' && !raw.endsWith('Infinity') ? Number(raw) : raw;
  return typeof value === 'number' && !Number.isNaN(value) ? value : false;
}

/* Symbolic homebrew values stay unranked. Zero still beats an unknown strength. */
export function strengths(
  definition: Pick<Definition, 'leaders' | 'token'> & { data: Partial<Pick<Definition['data'], 'leaders'>> }
) {
  const values: (number | false)[] = [];
  const published = new Set<string | number>();
  for (const face of definition.leaders ?? []) {
    if (face.front) {
      published.add(face.memberId);
    }
  }
  for (const member of definition.data.leaders ?? []) {
    if (published.has(member.memberId) && definition.token) {
      values.push(leaderStrength(member.strength));
    }
  }
  return values;
}

function distanceSquared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.z - b.z) ** 2;
}

export function createLeaders({ seats, table, pieces, plan, medal }: Services) {
  let roster: Roster = {};

  function ranks(play: Play, row: Row) {
    const prints = play.previews?.leaders?.[seats()[row.seat - 1]] ?? [];
    const result: Record<string, Rank> = {};
    prints.forEach((url, i) => {
      const value = row.strengths?.[i];
      result[url] = { index: i + 1, value: typeof value === 'number' ? value : -Infinity };
    });
    return result;
  }

  function sort(tiles: GObject[], byUrl: Record<string, Rank>) {
    if (tiles.length < 2) {
      return;
    }
    const keys = new Map<GObject, Rank>();
    const unknown = { index: Infinity, value: -Infinity };
    for (const piece of tiles) {
      const url = pieces.tileFront(piece.getData());
      keys.set(piece, url === undefined ? unknown : (byUrl[url] ?? unknown));
    }
    tiles.sort((a, b) => {
      const x = keys.get(a) ?? unknown;
      const y = keys.get(b) ?? unknown;
      if (x.value !== y.value) {
        return y.value - x.value;
      }
      if (x.index !== y.index) {
        return x.index - y.index;
      }
      const left = a.getGUID();
      const right = b.getGUID();
      if (left === right) {
        return 0;
      }
      return left < right ? -1 : 1;
    });
  }

  function slot(index: number, count: number): LuaMultiReturn<[number, number, number]> {
    const step = Math.min(2, 10 / count);
    return $multi((index - (count + 1) / 2) * step, table.leaderRail, 0.45 * step);
  }

  function slots(seat: number) {
    return roster[seat];
  }

  function slotFor(piece: GObject) {
    const seat = taggedSeat(piece.getGMNotes(), 'dz:leader:');
    const row = seat === undefined ? undefined : roster[seat];
    if (row) {
      const url = pieces.tileFront(piece.getData());
      if (url !== undefined) {
        return row[url];
      }
    }
    return undefined;
  }

  function atHome(piece: GObject) {
    const target = slotFor(piece);
    return target !== undefined && distanceSquared(piece.getPosition(), target) < (0.25 * target.radius) ** 2;
  }

  // A native snap may run before the drop handler. Check the same hidden area for both.
  function covered(target: Slot, zone?: GObject, zones?: GObject[]) {
    if (!zone || zone.isDestroyed()) {
      return false;
    }
    const data = zone.getData();
    if (data.Name !== 'FogOfWarTrigger' || data.FogReverseHiding || data.FogColor !== target.owner) {
      return false;
    }
    const y = zone.getPosition().y;
    const half = zone.getScale().y / 2;
    if (y - half > 0.53 || y + half < 1.5 || !plan.covers(zone, target, target.radius + 0.05)) {
      return false;
    }
    for (const other of zones ?? getObjects()) {
      if (
        other.getGMNotes() === 'dz:private' &&
        other.getGUID() !== zone.getGUID() &&
        plan.covers(other, target, -target.radius)
      ) {
        return false;
      }
    }
    return true;
  }

  function canReturn(piece: GObject, target: Slot, restoring?: boolean) {
    if (motion.busy(piece) || piece.getLock()) {
      return false;
    }
    if (restoring && (!target.previous || distanceSquared(piece.getPosition(), target.previous) > 0.05 ** 2)) {
      return false;
    }
    const zone = plan.zoneOf(piece);
    return zone && covered(target, zone) && plan.covers(zone, piece.getPosition(), 0);
  }

  function drop(piece: GObject, play: Play, restoring?: boolean) {
    if (piece.isDestroyed() || play.queue) {
      return undefined;
    }
    const target = slotFor(piece);
    if (!target || !canReturn(piece, target, restoring)) {
      return undefined;
    }
    const scale = piece.getScale();
    if (Math.abs(scale.x - target.radius) > 0.001) {
      piece.setScale(vector(target.radius, scale.y, target.radius));
    }
    motion.home(piece, [target.x, 0.64, target.z], [0, target.yaw, piece.is_face_down ? 180 : 0]);
    return true;
  }

  function blank({ slot, key }: Well) {
    const well = medal.reserve({}, 2.16 * slot.radius);
    well.GMNotes = key;
    well.Locked = true;
    well.Tooltip = false;
    well.DragSelectable = false;
    const t = well.Transform;
    position(well, slot.x, 0.51, slot.z, slot.yaw);
    t.scaleY = 0.1;
    const mesh = well.CustomMesh;
    mesh.ColliderURL = pieces.model('/obj/copperplate/collider.obj');
    mesh.TypeIndex = 4;
    mesh.Convex = false;
    return well;
  }

  function protect(well: GObject, owner: PlayerSeatColor) {
    if (!well.isDestroyed()) {
      well.interactable = false;
      table.onlyFor(well, owner);
    }
  }

  // TTS replaces the renderer when the model arrives. Reapply privacy after the swap.
  function loaded(well: GObject, owner: PlayerSeatColor) {
    Wait.condition(
      () => Wait.frames(() => protect(well, owner), 2),
      () => well.isDestroyed() || !(well.spawning || well.loading_custom)
    );
  }

  function spawnWells(current: Roster, missing: Well[], first: number) {
    if (current !== roster) {
      return;
    }
    const end = Math.min(first + 4, missing.length);
    for (let i = first; i < end; i++) {
      const entry = missing[i];
      const well = spawnObjectData({
        data: blank(entry),
        callback_function: (piece) => loaded(piece, entry.slot.owner),
      });
      protect(well, entry.slot.owner);
    }
    if (end < missing.length) {
      Wait.frames(() => spawnWells(current, missing, end), 1);
    }
  }

  function start(play: Play) {
    roster = {};
    const prints = play.previews?.leaders;
    if (!prints) {
      return;
    }
    const existing: Partial<Record<string, GObject>> = {};
    const missing: Well[] = [];
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes() ?? '';
      if (tag.startsWith('dz:leaderSlot:')) {
        const mesh: Mesh | undefined = piece.getData().CustomMesh;
        if (mesh && (mesh.DiffuseURL ?? '') === '') {
          existing[tag] = piece;
        } else {
          piece.destruct();
        }
      }
    }
    const scale = table.scale(play.count);
    seats().forEach((owner, seatIndex) => {
      const seat = seatIndex + 1;
      const row = prints[owner] ?? [];
      const byUrl: Record<string, Slot> = {};
      roster[seat] = byUrl;
      row.forEach((url, i) => {
        const index = i + 1;
        const [x, z, radius] = slot(index, row.length);
        const point: Slot = {
          ...table.station(play.count, seat, x, z),
          radius: radius * scale,
          yaw: wrap(180 - (seatIndex * 360) / play.count),
          owner,
          index,
        };
        byUrl[url] = point;
        const key = 'dz:leaderSlot:' + seat + ':' + index;
        const well = existing[key];
        if (well) {
          loaded(well, owner);
          protect(well, owner);
        } else {
          // Older deals kept five loose tiles in front and two on the right, with any spares in a case.
          const previous = index - Math.max(0, row.length - 7);
          if (row.length > 5 && previous > 0) {
            const extra = previous > 5;
            point.previous = table.station(play.count, seat, (previous - (extra ? 4 : 3)) * 2, extra ? -0.46 : 3.48);
          }
          missing.push({ slot: point, key });
        }
      });
    });
    spawnWells(roster, missing, 0);
  }

  return { strengths, ranks, sort, slot, slots, slotFor, atHome, covered, drop, start };
}
