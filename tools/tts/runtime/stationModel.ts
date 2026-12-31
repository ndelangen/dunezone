// Layout assigns positions when the seat count and table radius are known.
export type Unplaced = Pick<
  GObjectData,
  | 'Name'
  | 'GMNotes'
  | 'Nickname'
  | 'Description'
  | 'IgnoreFoW'
  | 'ColorDiffuse'
  | 'Tooltip'
  | 'Locked'
  | 'Sticky'
  | 'Grid'
  | 'Snap'
  | 'Hands'
  | 'DragSelectable'
  | 'ContainedObjects'
> & {
  Transform: Omit<GObjectData['Transform'], 'posX' | 'posY' | 'posZ'>;
  CustomMesh?: object;
  Memo?: string;
};

// The transform can enter a spawn queue only after all three coordinates exist.
export function position(
  item: Unplaced,
  posX: number,
  posY: number,
  posZ: number,
  rotY = item.Transform.rotY
): asserts item is GObjectData {
  Object.assign(item.Transform, { posX, posY, posZ, rotY });
}

export type StationModel = Unplaced & {
  CustomMesh: {
    MeshURL: string;
    DiffuseURL: string;
    ColliderURL: string;
    MaterialIndex: number;
    TypeIndex: number;
    CastShadows: boolean;
    Convex: boolean;
    CustomShader: { SpecularIntensity: number; SpecularSharpness: number; FresnelStrength: number };
  };
};
