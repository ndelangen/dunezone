import { fixed, inlayMesh } from './inlay';
import type { createInlay, Mark } from './inlay';
import { below, reveal } from './motion';
import { vector } from './vector';

type Pad = { inner: number; outer: number; halfAngle: number; revivalHeight: number };
type Services<P extends Pad> = {
  pad: P;
  version: string;
  model: (this: void, path: string) => string;
  url: (this: void, path: string) => string;
  onlyFor: (this: void, piece: GObject) => void;
  inlay: Pick<ReturnType<typeof createInlay>, 'model'>;
};
type Slides = Parameters<typeof reveal>[0];
type Stage = (Slides & { covered?: false }) | { covered: true };

function rise(stage: Slides, done: (this: void) => void) {
  reveal(stage, 0.66, done);
}

/* Start below the table so the translucent felt cannot show a piece before TTS hides it. */
function block(tag: string, yaw: number, children: GObjectData[]) {
  const [posX, posY, posZ] = below;
  return spawnObjectData({
    data: {
      ...fixed,
      Name: 'BlockSquare',
      GMNotes: tag,
      Transform: { posX, posY, posZ, rotX: 0, rotY: yaw, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
      ChildObjects: children,
    },
  });
}

export function createVats<P extends Pad>({ pad, version, model, url, onlyFor, inlay }: Services<P>) {
  const inset = 0.16;
  const front = pad.inner + inset;
  const back = pad.outer - inset;
  const center = (pad.inner + pad.outer) / 2;

  function pose(angle: number, radius = center): LuaMultiReturn<[number, number, number, number]> {
    /* Divide by radians per degree to match Lua 5.2 math.deg rounding. */
    return $multi(
      radius * Math.sin(angle),
      0.5 + pad.revivalHeight,
      -radius * Math.cos(angle),
      -angle / (Math.PI / 180)
    );
  }

  function place(piece: GObject, target: VectorTuple, stage: Stage | undefined, delay: number) {
    piece.interactable = false;
    piece.setLock(true);
    if (stage) {
      onlyFor(piece);
      piece.setPosition(below);
      if (!stage.covered) {
        stage.push({ piece, target, dy: -0.08, delay });
      }
    } else {
      piece.setPosition(target);
      piece.setInvisibleTo([]);
    }
  }

  /* Bury the collider so troops can slide over the edge of the pad. */
  function rim(piece: GObject | undefined, stage?: Stage) {
    if (piece && piece.memo !== version) {
      piece.destruct();
      piece = undefined;
    }
    if (!piece) {
      piece = block('dz:tanks:rim', 0, [
        {
          ...fixed,
          Name: 'Custom_Model',
          CustomMesh: inlayMesh(model, '/obj/vats/pad.obj', url('/obj/wells/tray.png')),
          Transform: { posX: 0, posY: 1, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 0.1, scaleY: 0.1, scaleZ: 0.1 },
        },
      ]);
      piece.memo = version;
    }
    piece.setColorTint({ r: 1, g: 1, b: 1, a: 0 });
    place(piece, vector(0, -0.5, 0), stage, 0);
  }

  function symbolBlock(
    seat: number,
    yaw: number,
    key: string,
    art: ReturnType<typeof inlay.model>,
    existing?: GObject
  ) {
    if (existing && existing.memo === key) {
      existing.setRotation(vector(0, yaw, 0));
      return existing;
    }
    existing?.destruct();
    /* A faction without an emblem still needs a drop point for casualties. */
    if (art) {
      art.Transform.posY = 0.998;
    }
    const piece = block('dz:tanks:' + seat, yaw, art ? [art] : []);
    piece.memo = key;
    return piece;
  }

  function symbol(
    play: { inlays?: Mark[] },
    row: { seat: number },
    angle: number,
    count: number,
    existing?: GObject,
    stage?: Stage
  ) {
    const [x, , z, yaw] = pose(angle);
    const width = 2 * front * Math.sin(pad.halfAngle / count);
    const size = 0.76 * Math.min(width, back - front);
    const mark = play.inlays?.find((item) => item.seat === row.seat);
    const art = mark && inlay.model(mark, size);
    const key = 'dz:vats:' + count + ':' + size.toFixed(3) + ':' + (art?.CustomMesh.MeshURL ?? 'blank');
    const piece = symbolBlock(row.seat, yaw, key, art, existing);
    /* Sweep left to right in the same time at every table size. */
    place(piece, vector(x, -0.5, z), stage, 0.25 + (0.13 * angle) / pad.halfAngle);
    return piece;
  }

  /*
   * Every path returns a value, undefined included.
   * A Lua function that returns nothing gives TTS's Lua a missing value, and type() on it raised an error during setup.
   */
  function start(existing: { rim?: GObject; label?: GObject }, stage?: Stage): number | undefined {
    rim(existing.rim, stage);
    const label = existing.label;
    if (!label) {
      return undefined;
    }
    /* The first reveal collects the old casualty row inside today's crest ring. */
    const legacy = 'dz:legacy:casualties';
    const old = label.memo === legacy || Math.abs(label.getPosition().z + 20.4) < 0.01;
    if (old && stage?.covered) {
      label.memo = legacy;
      place(label, below, stage, 0);
      return undefined;
    }
    label.destruct();
    return old ? 16.45 : undefined;
  }

  return Object.assign(pad, { front, back, center, pose, place, rise, symbol, start });
}
