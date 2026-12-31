import { isMeshPath, meshGroup, vectorMesh } from './meshPaths';
import type { CrestServices } from './orderCrests';
import type { Row } from './orderRows';
import { hasRgb } from './pieceTint';
import { vector } from './vector';

type Troop = { vector?: unknown; star?: unknown; hue?: unknown };
export type Trim = Omit<VectorLineParameter, 'points'> & { points3: VectorInput[]; loop: boolean };
type Services = {
  pieces: Pick<CrestServices, 'tile' | 'tint'> & {
    model: (this: void, path: string) => string;
    trim: (this: void, radius: number, height: number, thickness: number, color: ColorInput) => Trim;
  };
  url: (this: void, path: string) => string;
  rim: { bevel: string; brass: string };
  well: { bed: string; ink: string; inlay: string };
};

function pileSnap(tags: string[]) {
  if (tags.length !== 1) {
    return false;
  }
  const tag = tags[0].toLowerCase();
  return tag === 'dz:snap:spice' || tag.startsWith('dz:payment:') || tag.startsWith('dz:snap:alliance:');
}

/* Allow one snap for the current pile alongside the player's own points. */
function snap(plate: GObject, tag: string, yaw: number) {
  const points: SnapPoint<VectorInput>[] = [];
  for (const point of plate.getSnapPoints() ?? []) {
    if (!pileSnap(point.tags ?? [])) {
      points.push(point);
    }
  }
  points.push({ tags: [tag], position: vector(0, 0.125, 0), rotation: vector(0, yaw, 0), rotation_snap: true });
  plate.setSnapPoints(points);
}

/* The caller positions the base. Child artwork always carries a local position. */
function scale(radius: number, height: number) {
  return { rotX: 0, rotY: 0, rotZ: 0, scaleX: radius, scaleY: height, scaleZ: radius };
}

export function createMedal({ pieces, url, rim, well }: Services) {
  const { model, tint } = pieces;
  const segmentTint = tint('#FFFFFF');

  function part<P extends ReturnType<typeof scale>>(
    path: string,
    color: ColorLettersGuaranteed,
    pose: P,
    texture?: string
  ) {
    return {
      Name: 'Custom_Model',
      Transform: pose,
      ColorDiffuse: color,
      Hands: false,
      Sticky: false,
      Snap: false,
      Grid: false,
      HideWhenFaceDown: false,
      CustomMesh: {
        MeshURL: model(path),
        ColliderURL: model('/obj/medal/collider.obj'),
        DiffuseURL: texture,
        TypeIndex: 0,
        MaterialIndex: 3,
        Convex: true,
        CastShadows: true,
        CustomShader: { SpecularIntensity: 0.055, SpecularSharpness: 3, FresnelStrength: 0 },
      },
    };
  }

  /* TTS mirrors OBJ X. Centre the original canvas so asymmetric stars keep their offset. */
  function relief(path: string, ink: string, radius: number, height: number, thickness: number) {
    return {
      ...part(path, tint(ink), {
        ...scale(radius / 50, thickness),
        posX: -radius,
        posY: height,
        posZ: -radius,
        rotY: 180,
      }),
      Tooltip: false,
    };
  }

  function control(symbol: string, diameter: number, color: string, ink: string) {
    return {
      ...part('/obj/medal/face.obj', tint(color), scale(diameter / 2, 1)),
      ChildObjects: [relief(vectorMesh(symbol), ink, 0.62, 0.114, 0.0034)],
    };
  }

  /* An invisible collider accepts turn and flip gestures on the drafting surface. */
  function mark(symbol: string, diameter: number, ink: string) {
    const base = control(symbol, diameter, '#000000', ink);
    base.ColorDiffuse.a = 0;
    base.Transform.scaleY = 0.22;
    base.CustomMesh.CastShadows = false;
    const art = base.ChildObjects[0].CustomMesh;
    art.CastShadows = false;
    art.CustomShader.SpecularIntensity = 0;
    return base;
  }

  function segment(profile: string, path: string | undefined, radius: number, back?: string) {
    const mesh = '/obj/vats/' + profile;
    const token = part(mesh + '.obj', segmentTint, scale(1, 1), url('/obj/wells/tray.png'));
    token.CustomMesh.ColliderURL = model(mesh + '-collider.obj');
    token.CustomMesh.CustomShader.SpecularIntensity = 0;

    /* Homebrew backs without a matching vector keep their published print. */
    const art = path
      ? relief(path, rim.brass, radius, 0.006, 0.002)
      : part('/obj/cases/reserve.obj', segmentTint, { ...scale(radius, 0.01), posX: 0, posY: 0.009, posZ: 0 }, back);
    const child = art.CustomMesh;
    child.ColliderURL = model('/obj/copperplate/collider.obj');
    child.Convex = false;
    child.TypeIndex = 4;
    child.CastShadows = false;
    child.CustomShader.SpecularIntensity = 0;
    child.CustomShader.SpecularSharpness = 2;
    return { ...token, ChildObjects: [{ ...art, Tooltip: false, DragSelectable: false }] };
  }

  function revival() {
    return segment('revival', '/obj/icon/revival_standalone.obj', 1.046);
  }

  function drawSlot(path: string, radius: number) {
    const tile = segment('draw', path, radius);
    tile.CustomMesh.CastShadows = false;
    tile.ChildObjects[0].ColorDiffuse = tint(rim.bevel);
    return { ...tile, Locked: true, DragSelectable: false, Tooltip: false };
  }

  function makeCase(profile: string, path: string | undefined, radius: number, contents: GObjectData[], back?: string) {
    const tile = segment(profile, path, radius, back);
    tile.CustomMesh.TypeIndex = 6;
    tile.CustomMesh.CastShadows = false;
    return {
      ...tile,
      Name: 'Custom_Model_Bag',
      Locked: true,
      DragSelectable: false,
      ContainedObjects: contents,
      Bag: { Order: 1 },
    };
  }

  function reserve(troop: Troop, diameter: number) {
    const bed = part('/obj/medal/reserve.obj', tint(well.bed), scale(diameter / 2, 0.32));
    bed.CustomMesh.CustomShader.SpecularIntensity = 0;
    bed.CustomMesh.CastShadows = false;
    const layers: ReturnType<typeof relief>[] = [];
    const plate = { ...bed, ChildObjects: layers };
    function inset(layer: ReturnType<typeof relief>) {
      /* Only the flat bed supports the stack. The trim and artwork are inert. */
      layer.CustomMesh.ColliderURL = model('/obj/copperplate/collider.obj');
      layer.CustomMesh.CustomShader.SpecularIntensity = 0;
      layer.CustomMesh.CastShadows = false;
      layers.push(layer);
    }
    inset({
      ...part('/obj/medal/reserve-inlay.obj', tint(well.inlay), { ...scale(0.01, 0.01), posX: 0, posY: 0, posZ: 0 }),
      Tooltip: false,
    });
    if (!isMeshPath(troop.vector)) {
      return plate;
    }
    /* Preserve the troop's 73% figure and the modifier's offset on one canvas. */
    const canvas = 0.79;
    inset(relief(troop.vector, well.ink, canvas * 0.73, 0.01, 0.0034));
    const star = troop.star;
    if (typeof star === 'string' && meshGroup(star) === 'troop_modifier') {
      const color = troop.hue;
      const hue = typeof color === 'string' && color.length === 7 && hasRgb(color) ? color : '#f6f4cc';
      const fill = tint(hue);
      const outline = fill.r * 0.21 + fill.g * 0.72 + fill.b * 0.07 < 0.45 ? '#f6f4cc' : '#110f0b';
      inset(
        relief(
          '/obj/outline/troop_modifier-' + star.slice('/obj/troop_modifier/'.length),
          outline,
          canvas,
          0.065,
          0.001
        )
      );
      inset(relief(star, hue, canvas, 0.077, 0.003));
    }
    return plate;
  }

  function crest(row: Omit<Row, 'seat'>, diameter: number, selected: boolean) {
    const name = row.name + ' / ' + (row.variantName ?? 'Original');
    const data = pieces.tile(name, row.token, undefined, diameter, false, row.color);
    data.CustomImage.CustomTile.Thickness = 0.25;
    data.HideWhenFaceDown = false;
    if (selected) {
      data.AttachedVectorLines = [pieces.trim(1.014, 0.134, 0.085, tint('#F5C47C'))];
    }
    return data;
  }

  return { control, mark, segmentTint, revival, drawSlot, case: makeCase, snap, reserve, crest };
}
