import { wrap } from './animation';
import { meshGroup } from './meshPaths';
import { seatField } from './spiceTags';

type Emblem = { emblemObj?: unknown; color?: string };
type Kit = {
  seat: number;
  definition: Emblem & { data: { themeColor?: string } };
  variant: Emblem;
};
type Model = (this: void, path: string) => string;
type Services = {
  version: string;
  seats: (this: void) => readonly PlayerSeatColor[];
  table: {
    scale: (this: void, count: number) => number;
    station: (this: void, count: number, seat: number, across: number, depth: number) => { x: number; z: number };
  };
  pieces: { model: Model; tint: (this: void, color?: string) => ColorLettersGuaranteed };
};
export type Mark = Emblem & { seat: number };
const prefix = 'dz:inlay:';

export const fixed = {
  Locked: true,
  DragSelectable: false,
  Hands: false,
  Snap: false,
  Sticky: false,
  Grid: false,
  Tooltip: false,
};

export function inlayMesh(model: Model, path: string, texture?: string) {
  return {
    MeshURL: model(path),
    ColliderURL: model('/obj/copperplate/collider.obj'),
    DiffuseURL: texture,
    Convex: false,
    MaterialIndex: 3,
    TypeIndex: 4,
    CastShadows: false,
    CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
  };
}

function emblem(row?: Emblem) {
  const path = row?.emblemObj;
  if (typeof path === 'string') {
    const group = meshGroup(path);
    if (group === 'emblem' || group === 'generic') {
      return path;
    }
  }
  return undefined;
}

function prepare(kits: Kit[]) {
  const marks: (Mark & { emblemObj: string })[] = [];
  for (const { seat, definition, variant } of kits) {
    const emblemObj = emblem(definition) ?? emblem(variant);
    if (emblemObj) {
      marks.push({ seat, emblemObj, color: definition.data.themeColor ?? variant.color });
    }
  }
  return marks;
}

export function createInlay({ seats, table, pieces, version }: Services) {
  let current: Partial<Record<number, GObject>> = {};

  /* Keep dark crests legible on charcoal and bright ones quieter than the pieces. */
  function felt(color?: string) {
    const { r, g, b } = pieces.tint(color);
    const gain = 0.14 / Math.max(0.17, r, g, b);
    return { r: 0.108 + gain * r, g: 0.114 + gain * g, b: 0.127 + gain * b, a: 1 };
  }

  function art(path: string, color: string | undefined, size: number) {
    return {
      ...fixed,
      Name: 'Custom_Model',
      ColorDiffuse: felt(color),
      CustomMesh: inlayMesh(pieces.model, path),
      Transform: {
        posX: -size / 2,
        posY: 0,
        posZ: -size / 2,
        rotX: 0,
        rotY: 180,
        rotZ: 0,
        scaleX: size / 100,
        scaleY: 0.0018,
        scaleZ: size / 100,
      },
    } satisfies GObjectData;
  }

  function model(row: Emblem, size: number) {
    const path = emblem(row);
    if (path) {
      return art(path, row.color, size);
    }
    return undefined;
  }

  function reuse(seat: number, tag?: string, color?: string) {
    const old = current[seat];
    if (old && !old.isDestroyed()) {
      if (old.getGMNotes() === tag) {
        old.interactable = false;
        old.setColorTint(felt(color));
        return true;
      }
      old.destruct();
    }
    delete current[seat];
    return false;
  }

  function set(seat: number, row?: Emblem) {
    const colors = seats();
    const count = colors.length;
    const path = colors[seat - 1] && emblem(row);
    const tag = path && prefix + seat + ':' + count + ':' + path + version;
    if (reuse(seat, tag, row?.color) || !path) {
      return;
    }
    /* The ten-unit relief starts at its lower left. Keep its face between the felt and the privacy zone. */
    const size = 7.6;
    const origin = table.station(count, seat, -size / 2, -size / 2);
    const data: GObjectData = art(path, row?.color, size * table.scale(count));
    data.GMNotes = tag;
    const t = data.Transform;
    t.posX = origin.x;
    t.posY = 0.49;
    t.posZ = origin.z;
    t.rotY = wrap(180 - ((seat - 1) * 360) / count);
    const mark = spawnObjectData({ data });
    mark.interactable = false;
    current[seat] = mark;
  }

  /* Keep at most one saved mark per seat. The rim has a separate tag. */
  function collect(keep: Record<number, Mark>) {
    current = {};
    for (const piece of getObjects()) {
      const seat = seatField(piece.getGMNotes(), prefix);
      if (seat !== undefined) {
        if (keep[seat] && !current[seat]) {
          current[seat] = piece;
        } else {
          piece.destruct();
        }
      }
    }
  }

  function clear() {
    collect({});
  }

  function start(play: { inlays?: Mark[] }) {
    const keep: Record<number, Mark> = {};
    for (const row of play.inlays ?? []) {
      keep[row.seat] = row;
    }
    collect(keep);
    for (const row of Object.values(keep)) {
      set(row.seat, row);
    }
  }

  return { prepare, model, set, clear, start };
}
