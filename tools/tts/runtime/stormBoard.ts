import { vector } from './vector';

type Point = [number, number];
export type Segment = [Point, Point];

/* The publisher cuts out polar territories. Count dashes from the centre so the pattern
   in referenceSectors continues across each cut. Dip below the board between dashes. */
function sectorDashes([a, b]: Segment, frame: number, scale: { x: number; z: number }, height: number) {
  const dash = 5;
  const gap = 2;
  const period = dash + gap;
  const x = a[0] - 0.5;
  const z = 0.5 - a[1];
  const dx = b[0] - a[0];
  const dz = a[1] - b[1];
  const offset = Math.sqrt(x * x + z * z) * frame;
  const length = Math.sqrt(dx * dx + dz * dz) * frame;
  const points: VectorTuple[] = [];
  function point(distance: number, y: number) {
    const t = (distance - offset) / length;
    points.push(vector(((x + dx * t) * 30) / scale.x, y, ((z + dz * t) * 30) / scale.z));
  }
  for (let start = Math.floor(offset / period) * period; start <= offset + length; start += period) {
    const first = Math.max(offset, start);
    const last = Math.min(offset + length, start + dash);
    if (last - first > 0.000001) {
      if (points.length > 0) {
        point(start - gap / 2, 0);
      }
      point(first, height);
      point(last, height);
    }
  }
  return points;
}

export function sectorLines(segments: Segment[], frame: number, scale: { x: number; z: number }, height: number) {
  const lines: VectorLineParameter[] = [];
  for (const segment of segments) {
    const points = sectorDashes(segment, frame, scale, height);
    if (points.length > 0) {
      lines.push({ points, color: { 1: 0.38, 2: 0.22, 3: 0.12 }, thickness: 0.033 / scale.x });
    }
  }
  return lines;
}

/* Both models turn about the board centre. Their small colliders sit below the table. */
export function stormLayer(
  model: (this: void, path: string) => string,
  name: 'sector' | 'marker',
  height: number,
  tint?: ColorLettersGuaranteed,
  texture?: string
): GObjectData {
  return {
    Name: 'Custom_Model',
    Locked: true,
    Tooltip: false,
    DragSelectable: false,
    Hands: false,
    Sticky: false,
    Snap: false,
    Grid: false,
    ColorDiffuse: tint,
    CustomMesh: {
      MeshURL: model('/obj/storm/' + name + '.obj'),
      DiffuseURL: texture,
      ColliderURL: model('/obj/copperplate/collider.obj'),
      MaterialIndex: 3,
      TypeIndex: 4,
      Convex: false,
      CastShadows: false,
      CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
    },
    Transform: {
      posX: 0,
      posY: 0.5 + height,
      posZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scaleX: 0.01,
      scaleY: 0.01,
      scaleZ: 0.01,
    },
  };
}
