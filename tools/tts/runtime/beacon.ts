import { run } from './animation';
import { createBeaconLines } from './beaconLines';
import type { Stroke } from './beaconLines';
import type { PhasePlay as Play } from './phaseTrack';
import { tablePlayer } from './tablePlayer';
import { vector } from './vector';

type Point = { x: number; y: number; z: number };
type Hover = (this: void, point: Point) => number | undefined;
type Services = {
  pieces: {
    board: { polarLettering: number };
    tint: (this: void, hex: string) => ColorLettersGuaranteed;
    model: (this: void, path: string) => string;
  };
  onlyFor: (this: void, object: GObject) => void;
  phase: {
    at: (this: void, play: Play) => { id?: string } | undefined;
    currentSpot: (this: void, play: Play) => LuaMultiReturn<[VectorTuple, GObject | undefined]>;
    turn: (
      this: void,
      coin: GObject,
      play: Play,
      color: PlayerColor,
      spin: number,
      flip: number,
      oldSpin: number,
      oldFlip: number
    ) => boolean;
  };
};

type Drag = { carrier: PlayerColor; target: GObject; dashes: GObject };
type Scene = {
  home: Point;
  hover?: Hover;
  disc: GObject;
  start?: number;
  projection?: GObject;
  scan?: GObject;
  drag?: Drag;
};
type Landing = { iris: GObject; target: GObject };
const radiansPerDegree = Math.PI / 180;
const clear = { r: 0, g: 0, b: 0, a: 0 };

function disableColliders(object: GObject) {
  for (const collider of object.getComponentsInChildren?.('Collider') ?? []) {
    collider.set('enabled', false);
  }
}

function projectionMesh(model: Services['pieces']['model']) {
  return {
    MeshURL: model('/obj/battle/projection.obj'),
    ColliderURL: model('/obj/battle/point-collider.obj'),
    Convex: true,
    TypeIndex: 0,
    MaterialIndex: 3,
    CastShadows: false,
    CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
  };
}

/* TTS draws vector lines separately. Hide the supporting block and disable its colliders. */
function layer(
  name: 'projection' | 'target' | 'scan' | 'dashes' | 'iris',
  point: Point,
  lines: Stroke[],
  mesh?: ReturnType<typeof projectionMesh>
) {
  const piece = spawnObjectData({
    data: {
      Name: mesh ? 'Custom_Model' : 'BlockSquare',
      GMNotes: 'dz:beacon:' + name,
      ColorDiffuse: mesh ? { r: 0.055, g: 0.66, b: 1, a: 0.17 } : clear,
      CustomMesh: mesh,
      Locked: true,
      Hands: false,
      Tooltip: false,
      Sticky: false,
      DragSelectable: false,
      Snap: false,
      Grid: false,
      Transform: {
        posX: point.x,
        posY: point.y,
        posZ: point.z,
        rotX: 0,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
      },
    },
  });
  piece.interactable = false;
  piece.use_gravity = false;
  disableColliders(piece);
  if (!mesh) {
    piece.getComponent?.('MeshRenderer')?.set('enabled', false);
  }
  piece.setVectorLines(lines);
  return piece;
}

function remove(piece?: GObject) {
  if (piece && !piece.isDestroyed()) {
    piece.destruct();
  }
}

function clearProjection(scene: Scene) {
  remove(scene.scan);
  scene.scan = undefined;
  remove(scene.projection);
  scene.projection = undefined;
}

export function createBeacon({ pieces, onlyFor, phase }: Services) {
  let active: Scene | Landing | undefined;
  let restored = false;
  const lines = createBeaconLines(pieces.tint);
  /* TTS lights the lens from both sides. Low opacity keeps the phase coin visible. */
  const acrylic = pieces.tint('#0C96FF');
  acrylic.a = 0.21;

  function projection(home: Point) {
    const beam = layer(
      'projection',
      { x: home.x, y: home.y + 0.07, z: home.z },
      lines.rays(),
      projectionMesh(pieces.model)
    );
    /* TTS can add a child collider after the custom mesh loads. */
    if (beam.getComponentsInChildren !== undefined) {
      Wait.condition(
        () => {
          if (!beam.isDestroyed()) {
            disableColliders(beam);
          }
        },
        () => beam.isDestroyed() || (beam.getComponentsInChildren('MeshCollider')?.length ?? 0) > 0
      );
    }
    return beam;
  }

  function disc(point: Point) {
    const piece = spawnObjectData({
      data: {
        Name: 'backgammon_piece_white',
        Nickname: 'Battle beacon',
        GMNotes: 'dz:beacon',
        Description: 'Drag onto the battlefield. Press Q or E to change phase.',
        ColorDiffuse: acrylic,
        Locked: true,
        Sticky: false,
        DragSelectable: false,
        Snap: false,
        Grid: false,
        Hands: false,
        Transform: {
          posX: point.x,
          posY: point.y + 0.15,
          posZ: point.z,
          rotX: 0,
          rotY: 0,
          rotZ: 0,
          scaleX: 1.05,
          scaleY: 0.6,
          scaleZ: 1.05,
        },
      },
    });
    piece.use_gravity = false;
    piece.interactable = false;
    piece.setVectorLines(lines.lens(0.145));
    return piece;
  }

  /* A save can catch the beacon rising, in a player's hand or fading over a battle. */
  function hide() {
    const previous = active;
    active = undefined;
    if (previous) {
      if ('disc' in previous) {
        clearProjection(previous);
        remove(previous.disc);
        remove(previous.drag?.target);
        remove(previous.drag?.dashes);
      } else {
        remove(previous.target);
        remove(previous.iris);
      }
    } else if (!restored) {
      restored = true;
      for (const piece of getObjects()) {
        const tag = piece.getGMNotes();
        if (tag === 'dz:beacon' || tag.startsWith('dz:beacon:')) {
          piece.destruct();
        }
      }
    }
  }

  function aim(scene: Scene, carrier: PlayerColor) {
    const player = tablePlayer(carrier);
    const p = player?.getPointerPosition?.() ?? scene.disc.getPosition();
    const point = { x: p.x, y: p.y, z: p.z };
    point.y = scene.hover?.(point) ?? pieces.board.polarLettering;
    return point;
  }

  function animateTarget(scene: Scene, drag: Drag, time: number) {
    if (drag.dashes.isDestroyed() || drag.target.isDestroyed()) {
      return false;
    }
    const { x, y, z } = aim(scene, drag.carrier);
    const center = vector(x, y, z);
    drag.target.setPosition(center);
    drag.dashes.setPosition(center);
    const pulse = 1.02 + 0.02 * Math.sin(time * (2 * Math.PI) * 1.1);
    drag.target.setScale(vector(pulse, 1, pulse));
    drag.dashes.setRotation(vector(0, ((time * 0.4) / radiansPerDegree) % 360, 0));
    return true;
  }

  function animateScan({ scan, projection, home, disc }: Scene, time: number) {
    if (!scan || scan.isDestroyed()) {
      return false;
    }
    const height = 1.52 + 0.05 * Math.sin(time * 1.6);
    disc.setPosition(vector(home.x, home.y + height, home.z));
    const rotation = vector(0, ((time * 0.25) / radiansPerDegree) % 360, 0);
    disc.setRotation(rotation);
    const length = height - 0.15;
    if (projection && !projection.isDestroyed()) {
      projection.setScale(vector(1, length, 1));
      projection.setRotation(rotation);
    }
    const travel = (time * 0.7) % 1;
    const radius = 0.45 + 0.36 * travel;
    scan.setPosition(vector(home.x, home.y + 0.07 + length * (1 - travel), home.z));
    scan.setScale(vector(radius, 1, radius));
    return true;
  }

  function animate(scene: Scene) {
    if (active !== scene || scene.start === undefined) {
      return;
    }
    if (scene.disc.isDestroyed()) {
      hide();
      return;
    }
    const time = (Time?.time ?? 0) - scene.start;
    const { drag } = scene;
    const carrier = drag?.carrier;
    const visible = drag ? animateTarget(scene, drag, time) : animateScan(scene, time);
    if (!visible) {
      hide();
      return;
    }
    if (Time?.time !== undefined) {
      Wait.frames(
        () => {
          if (scene.drag?.carrier === carrier) {
            animate(scene);
          }
        },
        drag ? 1 : 2
      );
    }
  }

  function show(play: Play, hover?: Hover) {
    hide();
    if (phase.at(play)?.id !== 'battle') {
      return;
    }
    const [slot] = phase.currentSpot(play);
    const home = { x: slot[0], y: slot[1] + 0.099, z: slot[2] };
    const scene: Scene = { home, hover, disc: disc(home) };
    active = scene;
    run(
      0,
      0.56,
      (t) => {
        if (active !== scene || scene.disc.isDestroyed()) {
          return false;
        }
        scene.disc.setPosition(vector(home.x, home.y + 0.15 + 1.37 * t, home.z));
        scene.disc.setRotation(vector(0, 135 * (t - 1), 0));
        return undefined;
      },
      () => {
        scene.start = Time?.time ?? 0;
        scene.projection = projection(home);
        scene.scan = layer('scan', home, lines.scan());
        scene.disc.setLock(false);
        scene.disc.interactable = true;
        animate(scene);
      }
    );
  }

  function handle(object: GObject) {
    if (active && 'disc' in active && !active.disc.isDestroyed() && active.disc.getGUID() === object.getGUID()) {
      return active;
    }
    return undefined;
  }

  function lost(object: GObject) {
    if (active && 'disc' in active) {
      return active.disc.getGUID() === object.getGUID();
    }
    return undefined;
  }

  function held() {
    if (active && 'disc' in active && active.drag) {
      return !active.disc.isDestroyed();
    }
    return undefined;
  }

  /* A hovering disc can cover the coin. Route turn keys to the current coin until pickup. */
  function turn(
    object: GObject,
    play: Play,
    color: PlayerColor,
    spin: number,
    flip: number,
    oldSpin: number,
    oldFlip: number
  ) {
    const scene = handle(object);
    if (!scene || scene.drag) {
      return;
    }
    const [, coin] = phase.currentSpot(play);
    if (!coin || coin.isDestroyed()) {
      return;
    }
    phase.turn(coin, play, color, spin, flip, oldSpin, oldFlip);
  }

  function pick(object: GObject, color: PlayerColor) {
    const scene = handle(object);
    if (!scene || scene.start === undefined) {
      return undefined;
    }
    if (scene.drag?.carrier === color) {
      return true;
    }
    /* The disc can sit away from the pointer. Draw the target on the map from the first frame. */
    clearProjection(scene);
    if (scene.drag) {
      scene.drag.carrier = color;
    } else {
      scene.drag = {
        carrier: color,
        target: layer('target', scene.home, lines.footprint(false)),
        dashes: layer('dashes', scene.home, lines.ticks()),
      };
    }
    object.setVectorLines([]);
    onlyFor(object);
    animate(scene);
    return true;
  }

  function drop(object: GObject, color: PlayerColor) {
    const scene = handle(object);
    if (scene) {
      return aim(scene, color);
    }
    return undefined;
  }

  function fade(scene: Landing, target: Stroke[]) {
    let opacity = 1;
    run(
      0,
      0.32,
      (t) => {
        if (active !== scene || scene.target.isDestroyed()) {
          return false;
        }
        const next = Math.ceil((1 - t) * 8) / 8;
        if (next === 0 || next === opacity) {
          return undefined;
        }
        for (const line of target) {
          const { r, g, b } = line.color;
          line.color = { r, g, b, a: next };
          line.thickness = (line.thickness * next) / opacity;
        }
        opacity = next;
        scene.target.setVectorLines(target);
        return undefined;
      },
      () => {
        scene.target.destruct();
        active = undefined;
      }
    );
  }

  function mark(point: Point) {
    const landing = active && 'disc' in active && !active.disc.isDestroyed();
    hide();
    if (!landing) {
      return;
    }
    const target = lines.footprint(true);
    const iris = layer('iris', point, lines.lens(0));
    const scene = { iris, target: layer('target', point, target) };
    active = scene;
    run(
      0,
      0.36,
      (t) => {
        if (active !== scene || iris.isDestroyed()) {
          return false;
        }
        const s = 1 - 0.95 * t;
        iris.setScale(vector(s, 1, s));
        iris.setRotation(vector(0, 180 * t, 0));
        return undefined;
      },
      () => {
        iris.destruct();
        fade(scene, target);
      }
    );
  }

  return { hide, show, lost, held, turn, pick, drop, mark };
}
