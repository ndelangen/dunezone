import type { StationModel } from './stationModel';
import { vector } from './vector';

export const prefix = 'dz:auction:';
export const hidden = -15;

/* GObjectData leaves attachments untyped. TSTL needs the array type to emit one-based indices. */
type Mesh = StationModel['CustomMesh'];
type TimerData = GObjectData & { ChildObjects?: GObjectData[] };
type Saved = Partial<Record<string, GObject>>;

function samePose(previous: GObjectData['Transform'], next: GObjectData['Transform']) {
  for (const key of ['posX', 'posY', 'posZ', 'rotX', 'rotY', 'rotZ', 'scaleX', 'scaleY', 'scaleZ'] as const) {
    if (typeof previous[key] !== 'number' || Math.abs(previous[key] - next[key]) > 0.0001) {
      return false;
    }
  }
  return true;
}

function sameMaterial(old: Mesh, next: Mesh) {
  for (const key of [
    'MeshURL',
    'DiffuseURL',
    'ColliderURL',
    'MaterialIndex',
    'TypeIndex',
    'CastShadows',
    'Convex',
  ] as const) {
    if (old[key] !== next[key]) {
      return false;
    }
  }
  const shader = old.CustomShader;
  return (
    shader?.SpecularIntensity === next.CustomShader.SpecularIntensity &&
    shader?.SpecularSharpness === next.CustomShader.SpecularSharpness &&
    shader?.FresnelStrength === next.CustomShader.FresnelStrength
  );
}

function sameMesh(previous: GObjectData, next: GObjectData) {
  const mesh: Mesh | undefined = previous.CustomMesh;
  return (
    previous.Name === next.Name &&
    mesh !== undefined &&
    sameMaterial(mesh, next.CustomMesh) &&
    samePose(previous.Transform, next.Transform)
  );
}

function matchesTimer(old: TimerData, data: TimerData) {
  const target = data.ChildObjects?.[0];
  const children = old.ChildObjects;
  if (!target || children?.length !== 1) {
    return false;
  }
  return old.Name === data.Name && old.Locked && sameMesh(children[0], target);
}

/* Leave visible segments in place. The first countdown corrects their angles and hides expired ones. */
export function reuseTimer(piece: GObject | undefined, data: TimerData, pivot: number) {
  if (!piece) {
    return;
  }
  const old: TimerData = piece.getData();
  if (!matchesTimer(old, data)) {
    piece.destruct();
    return;
  }
  const pose = old.Transform;
  const parked = pose.posY === hidden;
  const height = parked ? hidden : pivot;
  if (pose.posX !== 0 || pose.posZ !== 0 || pose.posY !== height) {
    piece.setPosition(vector(0, height, 0));
  }
  if (pose.scaleX !== 1 || pose.scaleY !== 1 || pose.scaleZ !== 1) {
    piece.setScale(vector(1, 1, 1));
  }
  if (pose.rotX !== 0 || pose.rotZ !== 0 || (data.GMNotes === prefix + 'warning' && pose.rotY !== 0)) {
    piece.setRotation(vector(0, 0, 0));
  }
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
