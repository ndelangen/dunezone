import type { PlanServices } from './layoutPlan';
import { position } from './stationModel';
import type { StationModel } from './stationModel';
import { display, identify } from './wheelState';
import type { Opening, WheelServices } from './wheelState';

const root = '/obj/wheel/';
export const instructions =
  'Click a troop or spice dial to add one. Q subtracts. Type a strength or right-click to adjust it. Drop cards and leaders here. Press 1 over a card to take it back. Claim a side, then click Ready battleplan below the wheel.';

type Layer = Pick<GObjectData, 'GMNotes' | 'ColorDiffuse'> & {
  CustomMesh?: { MeshURL: string; DiffuseURL?: string };
};
type Model = Omit<StationModel, 'CustomMesh'> & {
  HideWhenFaceDown: boolean;
  CustomMesh: Omit<StationModel['CustomMesh'], 'DiffuseURL'> & { DiffuseURL?: string };
  ChildObjects?: Model[];
};

export function createWheelModel({ seats, table, pieces, files }: WheelServices) {
  function part(name: string, texture?: string): Model {
    return {
      Name: 'Custom_Model',
      Hands: false,
      HideWhenFaceDown: false,
      Sticky: false,
      Transform: { rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
      CustomMesh: {
        MeshURL: pieces.model(root + name + '.obj'),
        DiffuseURL: texture,
        ColliderURL: pieces.model(root + 'collider.obj'),
        Convex: true,
        TypeIndex: 0,
        MaterialIndex: 3,
        CastShadows: true,
        CustomShader: { SpecularIntensity: 0.1, SpecularSharpness: 3, FresnelStrength: 0 },
      },
    };
  }

  function layer(name: string, tag?: string, color?: ColorLetters, texture?: string) {
    const item = part(name, texture);
    item.GMNotes = tag;
    item.ColorDiffuse = color;
    item.CustomMesh.CastShadows = false;
    return item;
  }

  const plan: PlanServices['wheel']['plan'] = (objects, { seat, definition, variant }, place, mode = 'advanced') => {
    const colors = seats();
    const owner = colors[seat - 1];
    const wheel = part('paper', files.url(root + (mode === 'basic' ? 'basic.png' : 'face.png')));
    const tint = pieces.tint(definition.data.themeColor);
    const cream = pieces.tint('#FFF4CD');
    const shade = {
      r: tint.r * 0.7 + cream.r * 0.3,
      g: tint.g * 0.7 + cream.g * 0.3,
      b: tint.b * 0.7 + cream.b * 0.3,
      a: 1,
    };
    wheel.ChildObjects = [
      layer('rim', 'dz:wheel-rim', tint),
      layer('token', 'dz:wheel-token', undefined, pieces.image(definition.token ?? variant.token!)),
      layer('cheap-hero', 'dz:wheel-cheap-hero', shade),
      layer('no-leader', 'dz:wheel-no-leader', cream),
    ];
    wheel.GMNotes = 'dz:wheel:' + owner + ':' + mode;
    wheel.Nickname = owner + ' battle wheel';
    wheel.Description = instructions;
    wheel.Locked = true;
    wheel.DragSelectable = false;
    /* The original Dreamrules dial spans just over two leader tokens. */
    Object.assign(wheel.Transform, { scaleX: 0.907, scaleY: 0.907, scaleZ: 0.907 });
    place(objects, wheel, table.wheelX(colors.length), table.wheelZ, seat - 1);
  };

  function artwork(child: Layer) {
    switch (child.GMNotes) {
      case 'dz:wheel-rim':
      case 'dz:wheel-token':
      case 'dz:wheel-cheap-hero':
      case 'dz:wheel-no-leader':
        return child.GMNotes.slice('dz:wheel-'.length);
      default:
        if ((child.GMNotes ?? '') === '' && files.matches(child.CustomMesh?.MeshURL, root + 'crest.obj')) {
          return 'crest';
        }
    }
    return undefined;
  }

  /* Copy only fixed artwork, never private UI or attachments. */
  function copyArtwork(wheel: GObject) {
    const data: Layer & { ChildObjects?: Layer[] } = wheel.getData();
    const mesh = data.CustomMesh;
    const face = part('face', mesh?.DiffuseURL ?? files.url(root + 'face.png'));
    for (const child of data.ChildObjects ?? []) {
      const name = artwork(child);
      if (name) {
        if (name !== 'crest' && mesh) {
          face.CustomMesh.MeshURL = mesh.MeshURL;
        }
        face.ChildObjects ??= [];
        face.ChildObjects.push(layer(name, child.GMNotes, child.ColorDiffuse, child.CustomMesh?.DiffuseURL));
      }
    }
    return face;
  }

  /* Load a separate public face under the table. */
  function displayFace(owner: string, spot: Opening) {
    const existing = getObjects().find((piece) => display(piece)?.owner === owner);
    if (existing) {
      return existing;
    }
    const wheel = getObjectFromGUID(spot.wheel);
    const tag = wheel && identify(wheel);
    if (!wheel || tag?.owner !== owner) {
      return undefined;
    }
    const face = copyArtwork(wheel);
    face.GMNotes = 'dz:reveal:' + owner + ':' + tag.mode;
    face.Locked = true;
    face.DragSelectable = false;
    position(face, spot.x, -7, spot.z);
    Object.assign(face.Transform, { scaleX: spot.sx, scaleY: spot.sy, scaleZ: spot.sz, rotZ: 180 });
    const piece = spawnObjectData({ data: face });
    if (piece !== undefined) {
      piece.interactable = false;
    }
    return piece;
  }

  return { plan, displayFace };
}
