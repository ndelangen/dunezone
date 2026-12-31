import { matches, transform } from './tableGeometry';
import type { TableGeometry } from './tableGeometry';
import { onlyFor } from './tableHands';
import { vector } from './vector';

export type FurnitureServices = {
  url: (this: void, path: string) => string;
  version: string;
};

const root = '/obj/table/';
const finish = { r: 1, g: 1, b: 1, a: 0.98 };
const fixed = { Locked: true, DragSelectable: false, Tooltip: false, Sticky: false };

/* The model top sits 1.25 inches above its origin. Mark the private areas only during play. */
function engraving(colors: readonly PlayerSeatColor[], geometry: TableGeometry) {
  const count = colors.length;
  const edge = geometry.privateWidth(count) / 2 - 0.58;
  const lines: VectorLineParameter[] = [];
  for (let i = 0; i < count; i++) {
    const tint = stringColorToRGB(colors[i]);
    const ink: ColorTuple = [0.18 + tint.r * 0.42, 0.18 + tint.g * 0.42, 0.18 + tint.b * 0.42];
    for (const side of [-1, 1]) {
      function corner(x: number, z: number) {
        const p = geometry.station(count, i + 1, x * side, z);
        return vector(p.x, 1.274, p.z);
      }
      lines.push({
        points: [corner(edge, -4.54), corner(edge, -5.48), corner(edge - 0.46, -5.94), corner(edge - 1.54, -5.94)],
        thickness: 0.055 * geometry.scale(count),
        color: ink,
      });
    }
  }
  return lines;
}

/* The outermost seat reaches almost 49 inches from the centre. Expand narrower floors in old saves. */
function temporaryFloor(support?: GObject) {
  if (support) {
    support.setScale(vector(98, 0.4, 98));
    support.setPosition(vector(0, 0.3, 0));
  } else {
    support = spawnObjectData({
      data: {
        ...fixed,
        Name: 'BlockSquare',
        GMNotes: 'dz:table:support',
        Transform: transform(0, 0.3, 0, 0, 98, 0.4, 98),
        ColorDiffuse: { r: 0, g: 0, b: 0, a: 0 },
      },
    });
  }
  onlyFor(support);
  support.interactable = false;
  return support;
}

function spawnTable(count: number, signature: string, url: FurnitureServices['url']) {
  const path = root + count;
  return spawnObjectData({
    data: {
      ...fixed,
      Name: 'Custom_Model',
      GMNotes: signature,
      Hands: false,
      Snap: false,
      Grid: false,
      Transform: transform(0, -0.75, 0, 0, 1, 1, 1),
      ColorDiffuse: finish,
      CustomMesh: {
        MeshURL: url(path + '.obj'),
        DiffuseURL: url(root + 'rail.png'),
        ColliderURL: url(path + '-collider.obj'),
        Convex: false,
        MaterialIndex: 3,
        TypeIndex: 4,
        CastShadows: true,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
    },
  });
}

function restoreSurface(piece: GObject, playing: boolean) {
  piece.interactable = false;
  piece.setColorTint(finish);
  if (!playing) {
    piece.setVectorLines([]);
  }
}

function existingTable(layout: string, signature: string, playing: boolean) {
  let current: GObject | undefined;
  let support: GObject | undefined;
  let sameLayout = false;
  for (const piece of getObjects()) {
    const tag = piece.getGMNotes() ?? '';
    if (tag === 'dz:table:support' && !support) {
      support = piece;
    } else if (tag === signature && !current && !piece.isDestroyed()) {
      restoreSurface(piece, playing);
      current = piece;
    } else if (tag === 'dz:table' || tag.startsWith('dz:table:') || (tag === 'dz:private' && !playing)) {
      /* A new mesh revision can use the same seats and hand positions. */
      if (tag.startsWith(layout + '?')) {
        sameLayout = true;
      }
      piece.destruct();
    }
  }
  return { current, support, sameLayout };
}

export function createTableFurniture(geometry: TableGeometry, { url, version }: FurnitureServices) {
  let surface: GObject | undefined;

  function upgradePrivacy(piece: GObject, pose: GObjectData['Transform'], count: number, seat: number) {
    if (
      matches(pose, geometry.privatePose(count, seat, 16)) ||
      matches(pose, geometry.zone(count, seat, 0, 16, 11.4, 5.75, 10.48))
    ) {
      /* Grow before moving the centre so every hidden piece stays covered. */
      const next = geometry.privatePose(count, seat);
      piece.setScale(vector(next.scaleX, next.scaleY, next.scaleZ));
      piece.setPosition(vector(next.posX, next.posY, next.posZ));
    }
  }

  function furniture(count: number, playing: boolean) {
    const layout = 'dz:table:3:' + count;
    const signature = layout + version;
    const { current, support, sameLayout } = existingTable(layout, signature, playing);
    if (current && !current.spawning && !current.loading_custom) {
      support?.destruct();
      surface = current;
      return false;
    }

    // Reload loses the old callback. Keep the floor through a resize until the current collider arrives.
    const floor = temporaryFloor(support);
    const model = current ?? spawnTable(count, signature, url);
    model.interactable = false;
    surface = model;
    Wait.condition(
      () => {
        if (surface === model && !model.isDestroyed() && !floor.isDestroyed()) {
          floor.destruct();
        }
      },
      () => model.isDestroyed() || !(model.spawning || model.loading_custom)
    );
    return !current && !sameLayout;
  }

  function privacy(colors: readonly PlayerSeatColor[]) {
    if (surface && !surface.isDestroyed()) {
      surface.setVectorLines(engraving(colors, geometry));
    }
    const count = colors.length;
    const missing: Record<string, number> = {};
    for (let i = 0; i < count; i++) {
      missing[colors[i]] = i + 1;
    }
    for (const piece of getObjects()) {
      if (piece.getGMNotes() === 'dz:private') {
        const { FogColor: color, Transform: pose } = piece.getData();
        if (color && missing[color]) {
          upgradePrivacy(piece, pose, count, missing[color]);
          delete missing[color];
        } else {
          piece.destruct();
        }
      }
    }
    for (const color in missing) {
      spawnObjectData({
        data: {
          Name: 'FogOfWarTrigger',
          Locked: true,
          GMNotes: 'dz:private',
          FogColor: color,
          FogHidePointers: true,
          FogReverseHiding: false,
          FogSeethrough: true,
          Transform: geometry.privatePose(count, missing[color]),
        },
      });
    }
  }

  return { furniture, privacy };
}
