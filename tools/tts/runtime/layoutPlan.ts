import type { BattleDialing } from '../../../src/shared/rulesets/battleDialingModes';
import { wrap } from './animation';
import type { Definition } from './kit';
import type { prepare } from './orderRows';
import { taggedSeat } from './ring';
import { position } from './stationModel';
import type { Unplaced } from './stationModel';
import type { createPlan, Shared } from './supplyLayout';
import type { Board, Skin } from './terrain';

export const boardRadius = 15.23;

type SupplyPlan = ReturnType<typeof createPlan>;
export type Place = (this: void, plan: GObjectData[], piece: Unplaced, x: number, z: number, seat?: number) => void;
type Spice = Parameters<SupplyPlan>[2];
type Kit = Parameters<typeof prepare>[0][number] & { extras: GObjectData[]; definition: Definition };
type Point = { x: number; z: number };
type Printed = { index: number; art: { front: string; back?: string } }[];
type Equipment = (this: void, plan: GObjectData[], kit: Kit, place: Place, mode?: BattleDialing) => void;

export type PlanServices = {
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    scale: (this: void, count: number) => number;
    radius: (this: void, count: number) => number;
    station: (this: void, count: number, seat: number, across: number, depth: number) => Point;
    caseX: number;
    leaderRail: number;
  };
  pieces: {
    model: (this: void, path: string) => string;
    tint: (this: void, hex: string) => ColorLettersGuaranteed;
    items: (this: void, seat: number, extras: GObjectData[]) => GObjectData;
  };
  vats: { revivalHeight: number };
  alliance: { standHeight: (this: void, scale: number) => number };
  decks: { plan: SupplyPlan };
  terrain: { plan: (this: void, board: Board, skin?: Skin) => GObjectData[] };
  kit: (
    this: void,
    definition: Kit['definition'],
    variant: Kit['variant'],
    extras: GObjectData[],
    spice: Spice,
    seat: number
  ) => LuaMultiReturn<[(Point & { object: Unplaced })[], string[], Printed]>;
  shield: { plan: Equipment };
  wheel: { plan: Equipment };
  forces: {
    plan: (
      this: void,
      plan: GObjectData[],
      kit: Kit,
      place: Place,
      mode: BattleDialing | undefined,
      spice: Spice,
      printed: Printed
    ) => void;
  };
};

function resize(piece: Unplaced, scale: number) {
  // Coins from all seats must stack with the bank's coins.
  if (piece.GMNotes === 'dz:spice') {
    return;
  }
  const t = piece.Transform;
  t.scaleX *= scale;
  t.scaleY *= scale;
  t.scaleZ *= scale;
  if (piece.Name === 'Custom_Model_Bag' || piece.Name === 'Bag') {
    for (const member of piece.ContainedObjects ?? []) {
      resize(member, scale);
    }
  }
}

function near(piece: GObject, point: Point) {
  const p = piece.getPosition();
  return (p.x - point.x) ** 2 + (p.z - point.z) ** 2 < 0.01;
}

/* A save can contain the new model before TTS registers its GUID. */
function waitForBase(
  piece: GObject,
  pending: string,
  finish: (this: void, base: GObject) => void,
  ready: (this: void) => void
) {
  function registered() {
    if (piece.isDestroyed()) {
      return false;
    }
    const id = piece.getGUID();
    return id !== undefined && id !== '' && getObjectFromGUID(id)?.getGMNotes() === pending;
  }
  Wait.condition(
    () => finish(piece),
    registered,
    60,
    () => {
      if (!piece.isDestroyed()) {
        piece.destruct();
      }
      ready();
    }
  );
}

export function createLayoutPlan({
  seats,
  table,
  pieces,
  vats,
  alliance,
  decks,
  terrain,
  kit,
  shield,
  wheel,
  forces,
}: PlanServices) {
  function height(piece: Unplaced, count: number) {
    const tag = piece.GMNotes ?? '';
    if (tag === 'dz:case' && piece.Memo === 'dz:shared') {
      return 0.5 + vats.revivalHeight;
    }
    if (tag === 'dz:bank' || tag.startsWith('dz:purse:') || tag.startsWith('dz:items:')) {
      return 0.51 + piece.Transform.scaleY / 2;
    }
    if (tag.startsWith('dz:wheel:')) {
      return 0.5 + 0.16 * piece.Transform.scaleY;
    }
    if (tag.startsWith('dz:alliance:') && piece.CustomMesh) {
      return alliance.standHeight(table.scale(count));
    }
    // A native stack pivots at the centre of its bottom tile.
    if (tag.startsWith('dz:troop:')) {
      return 0.65;
    }
    return piece.Locked ? 0.51 : 1.15;
  }

  // Placement counts seats from zero. Shared objects have no seat.
  const place: Place = (plan, piece, x, z, seat) => {
    const count = seats().length;
    const t = piece.Transform;
    const yaw = ((seat ?? 0) * 360) / count;
    const angle = yaw * (Math.PI / 180);
    if (seat !== undefined) {
      const scale = table.scale(count);
      x *= scale;
      z = z * scale - table.radius(count);
      resize(piece, scale);
    }
    position(
      piece,
      x * Math.cos(angle) - z * Math.sin(angle),
      height(piece, count),
      z * Math.cos(angle) + x * Math.sin(angle),
      wrap(t.rotY - yaw)
    );
    plan.push(piece);
  };

  /* Only the old purse position identifies a legacy seat. Keep the original Extras bag and its contents. */
  function itemCases(objects = getObjects()) {
    const items: Partial<Record<number, GObject>> = {};
    const legacy: Partial<Record<number, boolean>> = {};
    const extras: GObject[] = [];
    const colors = seats();
    const oldSpot = (seat: number, x: number) => table.station(colors.length, seat, x, 2.77);
    for (const piece of objects) {
      const tag = piece.getGMNotes();
      const seat = taggedSeat(tag, 'dz:items:');
      const purse = taggedSeat(tag, 'dz:purse:');
      if (seat !== undefined) {
        items[seat] = piece;
      }
      if (purse !== undefined && colors[purse - 1] && near(piece, oldSpot(purse, table.caseX))) {
        legacy[purse] = true;
      } else if (tag === 'dz:case' && piece.getName() === 'Extras') {
        extras.push(piece);
      }
    }
    for (const key of Object.keys(legacy)) {
      const seat = Number(key);
      if (!items[seat]) {
        const old = oldSpot(seat, -table.caseX);
        const bag = extras.find((piece) => near(piece, old));
        if (bag) {
          bag.setGMNotes('dz:items:' + seat);
          items[seat] = bag;
        } else {
          const data = pieces.items(seat, []);
          place([], data, -table.caseX, table.leaderRail, seat - 1);
          items[seat] = spawnObjectData({ data });
        }
      }
    }
    return items;
  }

  function roundBase(map: GObjectData) {
    const disc = pieces.model('/obj/medal/collider.obj');
    map.Name = 'Custom_Model';
    map.CustomMesh = {
      MeshURL: disc,
      ColliderURL: disc,
      TypeIndex: 4,
      MaterialIndex: 3,
      Convex: false,
      CastShadows: false,
      CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
    };
    map.Transform.scaleX = boardRadius;
    map.Transform.scaleY = 0.624;
    map.Transform.scaleZ = boardRadius;
  }

  /* Old boards used a square collider. Keep its GUID valid while the new model spawns. */
  function restoreBase(play: { map: string }, ready: (this: void) => void) {
    const old = getObjectFromGUID(play.map);
    if (old?.getGMNotes() !== 'dz:map') {
      ready();
      return;
    }
    const data = old.getData();
    if (data.Name !== 'backgammon_piece_white') {
      ready();
      return;
    }
    const pending = 'dz:base:' + play.map;
    const finish = (base: GObject) => {
      play.map = base.getGUID();
      base.setGMNotes('dz:map');
      old.destruct();
      ready();
    };
    for (const piece of getObjects()) {
      if (piece.getGMNotes() === pending) {
        waitForBase(piece, pending, finish, ready);
        return;
      }
    }
    delete data.GUID;
    delete data.AttachedVectorLines;
    data.GMNotes = pending;
    roundBase(data);
    spawnObjectData({ data, callback_function: finish });
  }

  function plan(
    board: Board,
    kits: Kit[],
    shared: Shared,
    spice: Spice,
    skin?: Skin,
    dialing?: BattleDialing
  ): LuaMultiReturn<[GObjectData[], string[], string[]]> {
    const result: GObjectData[] = [];
    const roster: string[] = [];
    const warnings: string[] = [];
    const map: GObjectData = {
      Name: 'Custom_Model',
      Nickname: board.name,
      Tooltip: false,
      Locked: true,
      Hands: false,
      DragSelectable: false,
      Sticky: false,
      ColorDiffuse: pieces.tint('#402018'),
      Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    };
    roundBase(map);
    place(result, map, 0, 0);
    for (const part of terrain.plan(board, skin)) {
      result.push(part);
    }
    decks.plan(result, shared, spice, place);

    // Raise every shield first, then deal one object per station each round.
    const stations: GObjectData[][] = [];
    let longest = 0;
    for (const row of kits) {
      const seat = row.seat - 1;
      const station: GObjectData[] = [];
      const [contents, issues, printed] = kit(row.definition, row.variant, row.extras, spice, row.seat);
      shield.plan(result, row, place);
      wheel.plan(station, row, place, dialing);
      forces.plan(station, row, place, dialing, spice, printed);
      for (const entry of contents) {
        place(station, entry.object, entry.x, entry.z, seat);
      }
      stations.push(station);
      longest = Math.max(longest, station.length);
      for (const issue of issues) {
        warnings.push(issue);
      }
      roster.push(seats()[seat] + '   ' + row.variant.name + ' / ' + (row.variant.variantName ?? 'Original'));
    }
    for (let i = 0; i < longest; i++) {
      for (const station of stations) {
        if (station[i]) {
          result.push(station[i]);
        }
      }
    }
    return $multi(result, roster, warnings);
  }

  return { place, plan, restoreBase, itemCases };
}
