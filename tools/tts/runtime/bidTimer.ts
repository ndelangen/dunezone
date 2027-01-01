import type { StationModel } from './stationModel';
import { vector } from './vector';

export const prefix = 'dz:auction:';
export const hidden = -15;

/* GObjectData leaves attachments untyped. TSTL needs the array type to emit one-based indices. */
type Mesh = StationModel['CustomMesh'];
type TimerData = GObjectData & { ChildObjects?: GObjectData[] };
type Saved = Partial<Record<string, GObject>>;

type Pose = GObjectData['Transform'];
const position = ['posX', 'posY', 'posZ'] as const;
const rotation = ['rotX', 'rotY', 'rotZ'] as const;
const scale = ['scaleX', 'scaleY', 'scaleZ'] as const;
const poseFields = [...position, ...rotation, ...scale];
const meshFields = [
  'MeshURL',
  'DiffuseURL',
  'ColliderURL',
  'MaterialIndex',
  'TypeIndex',
  'CastShadows',
  'Convex',
] as const;
const shaderFields = ['SpecularIntensity', 'SpecularSharpness', 'FresnelStrength'] as const;

function samePose(old: Pose, next: Pose, fields: readonly (keyof Pose)[], tolerance = 0) {
  return fields.every((key) => typeof old[key] === 'number' && Math.abs(old[key] - next[key]) <= tolerance);
}

function sameMaterial(old: Mesh, next: Mesh) {
  return (
    meshFields.every((key) => old[key] === next[key]) &&
    shaderFields.every((key) => old.CustomShader?.[key] === next.CustomShader[key])
  );
}

function sameMesh(previous: GObjectData, next: GObjectData) {
  const mesh: Mesh | undefined = previous.CustomMesh;
  return (
    previous.Name === next.Name &&
    mesh !== undefined &&
    sameMaterial(mesh, next.CustomMesh) &&
    samePose(previous.Transform, next.Transform, poseFields, 0.0001)
  );
}

function onlyChild(data: TimerData) {
  const children = data.ChildObjects;
  return children?.length === 1 ? children[0] : undefined;
}

function matchesTimer(old: TimerData, data: TimerData) {
  if (old.Name !== data.Name || !old.Locked) {
    return false;
  }
  const child = onlyChild(old);
  const target = onlyChild(data);
  return child !== undefined && target !== undefined && sameMesh(child, target);
}

function restorePose(piece: GObject, old: Pose, target: Pose) {
  if (!samePose(old, target, position)) {
    piece.setPosition(vector(target.posX, target.posY, target.posZ));
  }
  if (!samePose(old, target, scale)) {
    piece.setScale(vector(target.scaleX, target.scaleY, target.scaleZ));
  }
  if (!samePose(old, target, rotation)) {
    piece.setRotation(vector(target.rotX, target.rotY, target.rotZ));
  }
}

/* Leave visible segments in place. The first countdown corrects their angles and hides expired ones. */
export function reuseTimer(piece: GObject | undefined, data: TimerData, pivot: number) {
  if (!piece) {
    return undefined;
  }
  const old: TimerData = piece.getData();
  if (!matchesTimer(old, data)) {
    piece.destruct();
    return undefined;
  }
  const parked = old.Transform.posY === hidden;
  restorePose(piece, old.Transform, {
    ...data.Transform,
    posY: parked ? hidden : pivot,
    rotY: data.GMNotes === prefix + 'warning' ? 0 : old.Transform.rotY,
  });
  piece.interactable = false;
  return { piece, parked };
}

/* A saved face still points at old click targets. Only the single-mesh timer parts can return. */
export function collectSaved(objects: GObject[]) {
  const saved: Saved = {};
  for (const piece of objects) {
    const note = piece.getGMNotes() ?? '';
    if (note.startsWith(prefix)) {
      const tag = note.slice(prefix.length);
      if (saved[tag]) {
        piece.destruct();
      } else {
        saved[tag] = piece;
      }
    }
  }
  return saved;
}

export function discard(saved: Saved) {
  for (const tag in saved) {
    saved[tag]?.destruct();
  }
}
