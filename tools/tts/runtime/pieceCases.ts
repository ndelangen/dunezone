import type { createModels } from './pieceModels';
import { tint } from './pieceTint';
import { transform } from './prints';

function trim(radius: number, y: number, thickness: number, color: ColorInput) {
  const points3: VectorLetters[] = [];
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI) / 24;
    points3.push({ x: radius * Math.cos(angle), y, z: radius * Math.sin(angle) });
  }
  return { points3, loop: true, thickness, color };
}

function cover(first?: GObjectData) {
  if (first?.CustomImage?.ImageURL !== undefined) {
    return first.CustomImage.ImageURL;
  }
  const sheets = first?.CustomDeck;
  if (sheets) {
    for (const id in sheets) {
      return sheets[id].BackURL;
    }
  }
}

export function createCases({ model }: ReturnType<typeof createModels>) {
  // A flat collider makes the whole symbol usable, including the space between spokes.
  function mesh(symbol: string, castShadows: boolean, face?: string) {
    return {
      MeshURL: model('/obj/cases/' + symbol + '.obj'),
      ColliderURL: model('/obj/cases/collider.obj'),
      DiffuseURL: face,
      Convex: true,
      TypeIndex: 6,
      MaterialIndex: 3,
      CastShadows: castShadows,
      CustomShader: { SpecularIntensity: 0.08, SpecularSharpness: 5, FresnelStrength: 0.05 },
    };
  }
  function container(
    name: string | undefined,
    tag: string,
    contents: GObjectData[],
    size: GObjectData['Transform'],
    locked: boolean
  ) {
    return {
      Name: 'Custom_Model_Bag',
      Nickname: name,
      GMNotes: tag,
      Transform: size,
      Bag: { Order: 1 },
      ContainedObjects: contents,
      Hands: false,
      Locked: locked,
      DragSelectable: !locked,
      Sticky: false,
      Snap: false,
      Grid: false,
    } satisfies GObjectData;
  }
  function personalCase(
    name: string,
    tag: string,
    symbol: string,
    radius: number,
    contents: GObjectData[]
  ): GObjectData {
    return {
      ...container(name, tag, contents, { ...transform(radius), scaleY: 0.1 }, true),
      ColorDiffuse: tint('#FFFCC7'),
      CustomMesh: mesh(symbol + '-symbol', false),
    };
  }
  function items(seat: number, extras: GObjectData[]) {
    const data = personalCase('Faction items', 'dz:items:' + seat, 'worthless', 0.7, extras);
    data.Transform.rotY = 90;
    data.Description =
      'Drop pieces here to store them. Right-click for Search, rulebooks, the table guide and view settings.';
    return data;
  }
  function bag(name: string | undefined, contents: GObjectData[], hex?: string): GObjectData {
    const spice = contents[0]?.GMNotes === 'dz:spice';
    const face = cover(contents[0]);
    const size = transform(spice ? 1 : 0.76);
    size.rotY = 0;
    size.scaleY = spice ? 0.15 : size.scaleX * 1.18;
    const rings = [trim(0.9, 0.508, 0.056, tint('#F3C57C'))];
    if (spice) {
      rings.push(trim(0.858, 0.504, 0.022, tint('#94512C')));
    }
    return {
      ...container(name, 'dz:case', contents, size, spice),
      AttachedVectorLines: rings,
      ColorDiffuse: tint(face !== undefined ? '#FFFFFF' : hex),
      CustomMesh: mesh(spice ? 'spice' : 'reserve', true, face),
    };
  }
  return { bag, items, personalCase, trim };
}
