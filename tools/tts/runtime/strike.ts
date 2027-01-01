import { run } from './animation';
import { colliders, ground, model, preparePiece } from './battlePieces';
import type { Pieces } from './battlePieces';
import type { Battle, Point, SideKey } from './battleState';
import { vector } from './vector';

type Position = { x: number; z: number };
type Scene = Position & { tip: Position; root?: Position; faces: [GObject, GObject] };
const rootY = 1.55;
const tipY = 0.71;
const half = 0.96;

function squared(a: Point, b: Point) {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
}

/* Split the longest edge at the foot of the altitude. Each OBJ spans one right triangle. */
export function pointerPose(x: number, z: number, tip: Position, reach: number) {
  let a = { x: x - half, y: rootY, z };
  let b = { x: x + half, y: rootY, z };
  let c = { x: x + (tip.x - x) * reach, y: rootY + (tipY - rootY) * reach, z: z + (tip.z - z) * reach };
  const ab = squared(a, b);
  const ac = squared(a, c);
  const bc = squared(b, c);
  if (ac >= bc && ac > ab) {
    [b, c] = [c, b];
  } else if (bc > ab) {
    [a, c] = [c, a];
  }
  const width = Math.sqrt(squared(a, b));
  const ux = (b.x - a.x) / width;
  const uy = (b.y - a.y) / width;
  const uz = (b.z - a.z) / width;
  const left = (c.x - a.x) * ux + (c.y - a.y) * uy + (c.z - a.z) * uz;
  const foot = vector(a.x + ux * left, a.y + uy * left, a.z + uz * left);
  const vx = c.x - foot[0];
  const vy = c.y - foot[1];
  const vz = c.z - foot[2];
  const height = Math.sqrt(vx * vx + vy * vy + vz * vz);
  if (height < 0.00001) {
    return undefined;
  }
  /* Unity applies rotations in Z, X, Y order. Local Z points from the foot to the opposite corner. */
  const yaw = Math.atan2(vx, vz);
  const pitch = Math.atan2(-vy, Math.sqrt(vx * vx + vz * vz));
  const roll = Math.atan2(
    Math.sin(pitch) * (ux * Math.sin(yaw) + uz * Math.cos(yaw)) + uy * Math.cos(pitch),
    ux * Math.cos(yaw) - uz * Math.sin(yaw)
  );
  const degrees = 180 / Math.PI;
  const rotation = vector(pitch * degrees, yaw * degrees, roll * degrees);
  return { foot, rotation, height, widths: [left, width - left] };
}

function draw(scene: Scene, x: number, z: number, reach: number) {
  const pose = pointerPose(x, z, scene.tip, reach);
  if (!pose) {
    return;
  }
  for (let i = 0; i < scene.faces.length; i++) {
    const object = scene.faces[i];
    if (!object.isDestroyed()) {
      object.setScale(vector(Math.max(0.00001, pose.widths[i]), 1, pose.height));
      colliders(object, false);
      object.setRotation(pose.rotation);
      object.setPosition(pose.foot);
    }
  }
  scene.root = { x, z };
}

function surface(pieces: Pieces, side: SideKey) {
  const data = model(pieces, `pointer-${side}`, ground);
  preparePiece(data, 'pointer', false);
  return spawnObjectData({ data });
}

function pointingAt(scene: Scene | undefined, tip: Position): scene is Scene {
  return (
    scene?.tip.x === tip.x && scene.tip.z === tip.z && !scene.faces[0].isDestroyed() && !scene.faces[1].isDestroyed()
  );
}

export function createStrike(pieces: Pieces) {
  let current: Scene | undefined;
  let restored = false;

  function clear() {
    const previous = current;
    current = undefined;
    if (previous) {
      for (const face of previous.faces) {
        if (!face.isDestroyed()) {
          face.destruct();
        }
      }
    }
    if (!restored) {
      restored = true;
      for (const piece of getObjects()) {
        if (piece.getGMNotes() === 'dz:battle:pointer') {
          piece.destruct();
        }
      }
    }
  }

  /* Crossing the target pivots the root through the drop point. The tip stays fixed. */
  function move(scene: Scene, root: Position) {
    const cross = (root.z - scene.tip.z) * (scene.z - scene.tip.z) < 0;
    function between(a: number, b: number, tip: number, t: number) {
      if (!cross) {
        return a + (b - a) * t;
      }
      return t < 0.5 ? a + (tip - a) * 2 * t : tip + (b - tip) * (2 * t - 1);
    }
    run(0, 0.2, (t) => {
      if (current !== scene) {
        return false;
      }
      draw(scene, between(root.x, scene.x, scene.tip.x, t), between(root.z, scene.z, scene.tip.z, t), 1);
      return undefined;
    });
  }

  function rise(scene: Scene) {
    if (current !== scene) {
      return;
    }
    for (const face of scene.faces) {
      if (face.isDestroyed()) {
        clear();
        return;
      }
      if (face.spawning || face.loading_custom) {
        Wait.frames(() => rise(scene), 2);
        return;
      }
      colliders(face, false);
    }
    run(0, 0.2, (_, t) => {
      if (current !== scene) {
        return false;
      }
      draw(scene, scene.x, scene.z, 1 - (1 - t) ** 3);
      return undefined;
    });
  }

  function reposition(scene: Scene, x: number, z: number, tip: Position) {
    if (scene.x === x && scene.z === z) {
      return;
    }
    if (!scene.root) {
      scene.x = x;
      scene.z = z;
      return;
    }
    const root = scene.root;
    current = { x, z, tip, root, faces: scene.faces };
    move(current, root);
  }

  function show({ point, center, above = center.z > point.z }: Pick<Battle, 'point' | 'center' | 'above'>) {
    const x = center.x;
    const z = center.z + (above ? -3.576 : 2.688);
    const tip = { x: point.x, z: point.z };
    if (pointingAt(current, tip)) {
      reposition(current, x, z, tip);
      return;
    }
    clear();
    const scene: Scene = { x, z, tip, faces: [surface(pieces, 'left'), surface(pieces, 'right')] };
    current = scene;
    for (const face of scene.faces) {
      face.interactable = false;
    }
    Wait.time(() => rise(scene), 0.14);
  }

  return { clear, show };
}
