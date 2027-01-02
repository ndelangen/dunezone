import { TABLE_SECTOR_COUNT } from '../../../src/shared/play/turnOrder';
import { transform } from './tableGeometry';

export type FrameServices = {
  top: number;
  tints: { body: string; bevel: string; brass: string; seat: string };
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  model: (this: void, path: string) => string;
};

type PartOptions = {
  shine?: number;
  support?: boolean;
  x?: number;
  y?: number;
  z?: number;
  width?: number;
  height?: number;
};

const locked = {
  Locked: true,
  Hands: false,
  Tooltip: false,
  DragSelectable: false,
  Sticky: false,
  Grid: false,
  Snap: false,
};

/* Home stations stay put when the crests move. Only the body supports pieces. */
export function spawnRim(
  homes: number[],
  { top, tint, model, tints }: FrameServices,
  snap: (sector: number) => LuaMultiReturn<[VectorTuple, number]>
) {
  const parts: GObjectData[] = [];
  function part(
    name: string,
    yaw: number,
    color: string,
    { shine = 0, support = false, x = 0, y = 1, z = 0, width = 0.01, height = 0.01 }: PartOptions = {}
  ) {
    parts.push({
      ...locked,
      Name: 'Custom_Model',
      ColorDiffuse: tint(color),
      CustomMesh: {
        MeshURL: model('/obj/rim/' + name + '.obj'),
        ColliderURL: model(support ? '/obj/rim/support.obj' : '/obj/copperplate/collider.obj'),
        MaterialIndex: 3,
        TypeIndex: 4,
        Convex: false,
        CastShadows: false,
        CustomShader: { SpecularIntensity: shine, SpecularSharpness: 5, FresnelStrength: 0 },
      },
      Transform: transform(x, y, z, yaw, width, height, width),
    });
  }
  for (let sector = 0; sector < TABLE_SECTOR_COUNT; sector++) {
    const [point, yaw] = snap(sector);
    const station = homes.includes(sector);
    const base = station ? 'station-' : 'plain-';
    part(base + 'body', yaw, tints.body, { support: true });
    part(base + 'bevel', yaw, tints.bevel, { shine: 0.05 });
    part(base + 'brass', yaw, tints.brass, { shine: 0.14 });
    if (station) {
      part('station-seat', yaw, tints.seat);
      part('compass', yaw, '#211C16', { x: point[0], y: top + 0.477, z: point[2], width: 0.46, height: 0.22 });
    }
  }
  /* Hide the parent block under the translucent felt. */
  return spawnObjectData({
    data: {
      ...locked,
      Name: 'BlockSquare',
      GMNotes: 'dz:inlay:rim',
      ChildObjects: parts,
      ColorDiffuse: { r: 0, g: 0, b: 0, a: 0 },
      Transform: transform(0, -0.5, 0, 0, 1, 1, 1),
    },
  });
}

function loaded(piece: GObject) {
  return !piece.spawning && !piece.loading_custom;
}

function supportsCrests(frame: GObject, top: number) {
  if (!loaded(frame)) {
    return false;
  }
  const bounds = frame.getBoundsNormalized();
  return bounds.center.y + bounds.size.y / 2 >= top - 0.001;
}

/* The child colliders can arrive after the parent block. */
export function waitForSupport(frame: GObject, top: number) {
  let supported = false;
  const expires = Time?.time === undefined ? undefined : Time.time + 60;
  return (token: GObject) => {
    if (frame.isDestroyed()) {
      return true;
    }
    if (!supported) {
      supported = supportsCrests(frame, top);
    }
    if (supported && loaded(token)) {
      return true;
    }
    if (expires === undefined || Time.time < expires) {
      return false;
    }
    /* A late rail would trap the crests under the new collider. */
    if (!supported) {
      frame.destruct();
      printToAll('The ring did not load. Crests still mark storm order. Save and reload to retry.');
    }
    return true;
  };
}
