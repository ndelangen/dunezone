import { hasHolder, isCardOrDeck } from './hands';
import { below, resumeSpawn, reveal } from './motion';
import { inside, isWell, near, outside, row, slotOf, wellKeys, wells } from './supplyLayout';
import type { WellKey } from './supplyLayout';
import { vector } from './vector';

export type TrayServices = {
  model: (this: void, path: string) => string;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  ink: string;
  url: (this: void, path: string) => string;
  onlyFor: (this: void, piece: GObject) => void;
};

const fixed = {
  Locked: true,
  Tooltip: false,
  DragSelectable: false,
  Hands: false,
  Sticky: false,
  Grid: false,
  Snap: false,
};
const standby = 'dz:preload:bay:';
const active = 'dz:bay:';

/* The collider sits under the felt so cards can slide across the tray lip. */
function tray(key: WellKey, { model, tint, ink, url }: TrayServices, [x, y, z]: VectorTuple, tag: string) {
  const well: { icon: string; tint?: string } = wells[key];
  function layer(path: string, scale: number, height: number, image?: string): GObjectData {
    const span = image ? 0 : scale * 50;
    return {
      ...fixed,
      Name: 'Custom_Model',
      ColorDiffuse: image ? undefined : tint(well.tint ?? ink),
      CustomMesh: {
        MeshURL: model(path),
        DiffuseURL: image,
        ColliderURL: model('/obj/copperplate/collider.obj'),
        Convex: false,
        MaterialIndex: 3,
        TypeIndex: 4,
        CastShadows: false,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
      Transform: {
        posX: -span,
        posY: height,
        posZ: -span,
        rotX: 0,
        rotY: image ? 0 : 180,
        rotZ: 0,
        scaleX: scale,
        scaleY: image ? scale : 0.006,
        scaleZ: scale,
      },
    };
  }
  const texture = url(key === 'current' ? '/obj/wells/lot.png' : '/obj/wells/tray.png');
  return {
    ...fixed,
    Name: 'BlockSquare',
    GMNotes: tag,
    Transform: { posX: x, posY: y, posZ: z, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
    ChildObjects: [
      layer('/obj/wells/tray.obj', 0.01, 1, texture),
      layer('/obj/icon/' + well.icon + '.obj', 0.011, 0.96),
    ],
  } satisfies GObjectData;
}

type Legacy = Partial<Record<WellKey, [number, number]>>;
const oldWells: Legacy = {
  treachery: [-17.52, 4.5],
  spent: [-19.92, 4.5],
  current: [-17.52, 0],
  waiting: [-19.92, 0],
  spice: [17.52, 4.5],
  first: [17.52, 0],
  second: [17.52, -4.5],
  storm: [19.92, 0],
  used: [19.92, -4.5],
};

function relocateQueued(old: Legacy, { GMNotes: tag, Transform: t }: GObjectData) {
  const slot = slotOf(tag);
  if (!t) {
    return;
  }
  if (isWell(slot)) {
    const from = old[slot];
    if (from && near(t.posX, t.posZ, from[0], from[1])) {
      t.posX = wells[slot].x;
      t.posZ = wells[slot].z;
    }
  } else if (tag === 'dz:case' && near(t.posX, t.posZ, -19.92, -4.5)) {
    t.posX = -inside;
    t.posZ = 2 * row;
  }
}

function relocatePile(piece: GObject, old: Legacy, moved: WellKey[], tag: string) {
  const { x, y, z } = piece.getPosition();
  if (isCardOrDeck(piece)) {
    for (const key of moved) {
      const from = old[key];
      if (from && near(x, z, from[0], from[1])) {
        piece.setPosition(vector(wells[key].x, y, wells[key].z));
        return;
      }
    }
  } else if (tag === 'dz:case' && near(x, z, -19.92, -4.5)) {
    piece.setPosition(vector(-inside, y, 2 * row));
  }
}

/* A save can contain a mix of queued, landing and settled decks. Only move piles whose old labels survived. */
function relocate(old: Legacy, queue?: GObjectData[]) {
  for (const data of queue ?? []) {
    relocateQueued(old, data);
  }
  const moved = Object.keys(old) as WellKey[];
  for (const piece of getObjects()) {
    if (!hasHolder(piece.held_by_color)) {
      const tag = piece.getGMNotes();
      if (queue && (isCardOrDeck(piece) || tag === 'dz:case')) {
        resumeSpawn(piece);
      }
      relocatePile(piece, old, moved, tag);
    }
  }
}

function bayKey(tag: string) {
  if (tag.startsWith(active)) {
    return tag.slice(active.length);
  }
  if (tag.startsWith(standby)) {
    return tag.slice(standby.length);
  }
  return undefined;
}

/* The original labels and lettered trays sat 1.95 inches below the pile. */
function legacySlot(key: string | undefined, piece: GObject) {
  const slot = key?.startsWith('tray:') ? key.slice(5) : key;
  if (isWell(slot)) {
    const from = oldWells[slot];
    if (from) {
      const { x, z } = piece.getPosition();
      if (near(x, z, from[0], from[1] - 1.95)) {
        return slot;
      }
    }
  }
  return undefined;
}

function findTrays(queue?: GObjectData[]) {
  const existing: Partial<Record<string, GObject>> = {};
  const old: Legacy = {};
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes() ?? '';
    const key = bayKey(tag);
    const slot = legacySlot(key, piece);
    if (slot) {
      old[slot] = oldWells[slot];
      piece.destruct();
    } else if (key === 'count' || key === 'auction' || tag.startsWith('dz:bidder:') || key === 'lines' || isWell(key)) {
      piece.destruct();
    } else if (key) {
      existing[key] = piece;
    }
  }
  if (Object.keys(old).length > 0) {
    relocate(old, queue);
  }
  return existing;
}

function place(piece: GObject, target: VectorTuple) {
  piece.setPosition(target);
  piece.setInvisibleTo([]);
  piece.setLock(true);
  piece.interactable = false;
  piece.memo = '';
}

type Slides = Parameters<typeof reveal>[0];

function showTray(
  services: TrayServices,
  piece: GObject,
  id: string,
  target: VectorTuple,
  arriving: Slides,
  animate?: boolean
) {
  /* A save can interrupt the slide before TTS assigns a GUID. */
  if (piece.getGMNotes() !== standby + id && piece.memo !== 'dz:placing') {
    return;
  }
  piece.setGMNotes(active + id);
  if (!animate) {
    place(piece, target);
    return;
  }
  piece.memo = 'dz:placing';
  piece.setLock(true);
  services.onlyFor(piece);
  const [x, , z] = target;
  const delay = (2 - z / row) * 0.07 + (Math.abs(x) === outside ? 0.09 : 0);
  arriving.push({ piece, target, delay, dx: x > 0 ? -0.65 : 0.65, dy: -0.055 });
}

export function prepareTrays(
  services: TrayServices,
  queue: GObjectData[] | undefined,
  covered: boolean,
  animate?: boolean
) {
  const existing = findTrays(queue);
  const arriving: Slides = [];
  let reserve: GObject | undefined;
  for (const key of wellKeys) {
    const id = 'tray:' + key;
    const { x, z } = wells[key];
    const target = vector(x, -0.5, z);
    const hidden = covered || animate;
    const piece =
      existing[id] ??
      spawnObjectData({
        data: tray(key, services, hidden ? below : target, (hidden ? standby : active) + id),
      });
    piece.interactable = false;
    if (covered) {
      piece.setGMNotes(standby + id);
      piece.setLock(true);
      services.onlyFor(piece);
      piece.setPosition(below);
    } else {
      showTray(services, piece, id, target, arriving, animate);
      if (key === 'reserve') {
        reserve = piece;
      }
    }
  }
  return { arriving, reserve };
}

export function revealTrays(arriving: Slides, done: (this: void) => void, start: (this: void) => void) {
  reveal(
    arriving,
    0.56,
    () => {
      for (const { piece, target } of arriving) {
        if (!piece.isDestroyed()) {
          place(piece, target);
        }
      }
      done();
    },
    start
  );
}
