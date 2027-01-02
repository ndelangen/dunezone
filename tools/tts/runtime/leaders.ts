import { shortestTurn, wrap } from './animation';
import { isFog, zoneSeat } from './hands';
import type { Definition } from './kit';
import type { PlanServices } from './layoutPlan';
import * as motion from './motion';
import { taggedSeat } from './ring';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import { vector } from './vector';

type Point = { x: number; z: number };
type Target = Point & { radius: number; owner: PlayerSeatColor; yaw: number };
export type Slot = Target & { index: number; previous?: Point };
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
    shieldDeal: (this: void, piece: GObject, owner: PlayerSeatColor, landed?: boolean) => void;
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
  let visitors: Partial<Record<string, Target[]>> = {};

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

  /**
   * TTS skips non-interactable pieces in fog.
   * Keep a second hider until the glide ends.
   */
  function move(piece: GObject, yaw: number, owner?: PlayerSeatColor, point?: Point) {
    const position: VectorTuple | undefined = point ? [point.x, 0.64, point.z] : undefined;
    const rotation: VectorTuple = [0, yaw, piece.is_face_down ? 180 : 0];
    if (owner) {
      table.shieldDeal(piece, owner);
      motion.home(piece, position, rotation, () => table.shieldDeal(piece, owner, true));
    } else {
      motion.home(piece, position, rotation);
    }
  }

  function orient(piece: GObject) {
    const target = slotFor(piece);
    const position = piece.getPosition();
    const near = (spot: Target) => distanceSquared(position, spot) < (0.25 * spot.radius) ** 2;
    const zone = plan.zoneOf(piece);
    const owner = zone && zoneSeat(zone);
    const spot = target && near(target) ? target : owner && visitors[owner]?.find((place) => near(place));
    const yaw = spot?.yaw ?? 180;
    if (Math.abs(shortestTurn(yaw, piece.getRotation().y)) > 0.1) {
      move(piece, yaw, owner);
    }
  }

  // A native snap may run before the drop handler. Check the same hidden area for both.
  function covered(target: Target, zone?: GObject, zones?: GObject[]) {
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
      if (isFog(other) && other.getGUID() !== zone.getGUID() && plan.covers(other, target, -target.radius)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Captives keep their printed faction and well.
   * Only their physical location changes.
   */
  function available(piece: GObject, zone: GObject) {
    const owner = zoneSeat(zone);
    const spots = owner && visitors[owner];
    if (!spots?.length) {
      return undefined;
    }
    const zones: GObject[] = [];
    const occupied: Point[] = [];
    const guid = piece.getGUID();
    for (const other of getObjects()) {
      if (isFog(other)) {
        zones.push(other);
      } else if (other.getGMNotes()?.startsWith('dz:leader:') && other.getGUID() !== guid) {
        occupied.push(motion.landingPoint(other));
      }
    }
    return spots.find(
      (spot) => !occupied.some((p) => distanceSquared(spot, p) < (2 * spot.radius) ** 2) && covered(spot, zone, zones)
    );
  }

  function destination(piece: GObject, home: Slot, restoring?: boolean) {
    if (motion.busy(piece) || piece.getLock()) {
      return undefined;
    }
    const position = piece.getPosition();
    if (restoring && (!home.previous || distanceSquared(position, home.previous) > 0.05 ** 2)) {
      return undefined;
    }
    const zone = plan.zoneOf(piece);
    if (!zone || !plan.covers(zone, position, 0)) {
      return undefined;
    }
    if (zone.getData().FogColor === home.owner) {
      return covered(home, zone) ? home : undefined;
    }
    return restoring ? undefined : available(piece, zone);
  }

  function resize(piece: GObject, radius: number) {
    const scale = piece.getScale();
    if (Math.abs(scale.x - radius) > 0.001) {
      piece.setScale(vector(radius, scale.y, radius));
    }
  }

  /* Compact rows only shrink portraits while they are in their own wells. */
  function pick(piece: GObject, play: Play) {
    if (!play.queue && slotFor(piece) && !piece.getLock()) {
      resize(piece, 0.9 * table.scale(play.count));
    }
  }

  function drop(piece: GObject, play: Play, restoring?: boolean) {
    if (piece.isDestroyed() || play.queue) {
      return undefined;
    }
    const home = slotFor(piece);
    const target = home && destination(piece, home, restoring);
    if (!target) {
      return undefined;
    }
    resize(piece, target.radius);
    move(piece, target.yaw, target.owner, target);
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
    visitors = {};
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
      const yaw = wrap(180 - (seatIndex * 360) / play.count);
      /**
       * The first captive sits under the middle portrait.
       * No permanent wells or extra snap tags.
       */
      visitors[owner] = [0, -2, 2, -4, 4].map((x) => ({
        ...table.station(play.count, seat, x, table.leaderRail - 2),
        radius: 0.9 * scale,
        owner,
        yaw,
      }));
      const byUrl: Record<string, Slot> = {};
      roster[seat] = byUrl;
      row.forEach((url, i) => {
        const index = i + 1;
        const [x, z, radius] = slot(index, row.length);
        const point: Slot = {
          ...table.station(play.count, seat, x, z),
          radius: radius * scale,
          yaw,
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

  return { strengths, ranks, sort, slot, slots, slotFor, orient, covered, pick, drop, start };
}
