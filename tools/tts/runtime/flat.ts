type Services = {
  model: (this: void, path: string) => string;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  action: { size: number; ink: string };
};

const y = 0.53;

function enable(piece: GObject): number | undefined {
  if (piece.isDestroyed()) {
    return;
  }
  piece.use_gravity = false;
  if (piece.loading_custom || piece.spawning) {
    return Wait.frames(() => enable(piece), 2);
  }
  for (const collider of piece.getComponentsInChildren?.('Collider') ?? []) {
    collider.set('isTrigger', true);
  }
  piece.setLock(false);
  piece.interactable = true;
}

export function createFlat({ model, tint, action }: Services) {
  const flashes: Partial<Record<string, { base: Color }>> = {};

  /* TTS picks the mesh itself. The text follows its face and receives no input. */
  function shape(x: number, z: number, width: number, primary?: boolean) {
    const mesh = model('/obj/battle/choice.obj');
    return {
      Name: 'Custom_Model',
      ColorDiffuse: tint(primary ? '#52575C' : '#35393F'),
      Hands: false,
      Sticky: false,
      Grid: false,
      Snap: false,
      Locked: true,
      DragSelectable: false,
      Tooltip: false,
      HideWhenFaceDown: false,
      CustomMesh: {
        MeshURL: mesh,
        ColliderURL: mesh,
        Convex: true,
        MaterialIndex: 3,
        TypeIndex: 0,
        CastShadows: false,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
      Transform: {
        posX: x,
        posY: y,
        posZ: z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleX: width / 2.544,
        scaleY: 0.6,
        scaleZ: 1.2 / 0.768,
      },
    } satisfies GObjectData;
  }

  function caption(text: string, x: number, z: number) {
    const descender = ['f', 'g', 'j', 'p', 'q', 'y'].some((letter) => text.includes(letter));
    const offset = action.size * (descender ? 0.01095 : 0.00935);
    return {
      Name: '3DText',
      Locked: true,
      Tooltip: false,
      DragSelectable: false,
      Text: { Text: text, fontSize: action.size, colorstate: tint(action.ink) },
      Transform: {
        posX: x,
        posY: 0.567,
        posZ: z + offset,
        rotX: 90,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
      },
    } satisfies GObjectData;
  }

  function flash(piece: GObject) {
    const id = piece.getGUID();
    const click = { base: flashes[id]?.base ?? piece.getColorTint() };
    flashes[id] = click;
    piece.setColorTint(tint('#81888B'));
    Wait.frames(() => {
      if (flashes[id] !== click) {
        return;
      }
      delete flashes[id];
      if (!piece.isDestroyed()) {
        piece.setColorTint(click.base);
      }
    }, 8);
  }

  return { y, shape, caption, enable, flash };
}
