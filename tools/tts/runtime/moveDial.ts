import { shortestTurn, sweep, wrap } from './animation';
import { vector } from './vector';

export const movementSeconds = 180;
const tau = 2 * Math.PI;
const movement = 'dz:movement:';
const battle = 'dz:battleTurn:';

export type DialServices = {
  radius: number;
  top: number;
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
  snap: (this: void, sector: number) => LuaMultiReturn<[VectorTuple, number]>;
};

type Travel = { from: number; delta: number; elapsed: number; seconds: number };

export function dialData(data: GObjectData) {
  data.Locked = true;
  data.Hands = false;
  data.Tooltip = false;
  data.Sticky = false;
  data.DragSelectable = false;
  data.Snap = false;
  data.Grid = false;
  return data;
}

export function spawnDialPiece(data: GObjectData) {
  const piece = spawnObjectData({ data: dialData(data) });
  piece.interactable = false;
  return piece;
}

function layer(tag: string, yaw: number) {
  return spawnDialPiece({
    Name: 'BlockSquare',
    GMNotes: tag,
    ColorDiffuse: { r: 0, g: 0, b: 0, a: 0 },
    Transform: { posX: 0, posY: -0.5, posZ: 0, rotX: 0, rotY: yaw, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  });
}

function present(piece?: GObject): piece is GObject {
  return piece !== undefined && !piece.isDestroyed();
}

function remove(piece?: GObject) {
  if (present(piece)) {
    piece.destruct();
  }
}

const tags = [movement + 'rim', movement + 'stroke', movement + 'active', battle + 'rim', battle + 'active'];

export function clearSavedDials() {
  for (const piece of getObjects()) {
    if (tags.includes(piece.getGMNotes())) {
      piece.destruct();
    }
  }
}

/* Cut the circle at the storm. A crest sharing its sector goes last. */
function travel(from: number, target: number, cut?: number): Travel | undefined {
  const delta = cut === undefined ? shortestTurn(from, target) : wrap(target - cut) - wrap(from - cut);
  if (delta !== 0) {
    return { from, delta, elapsed: 0, seconds: 0.24 + Math.abs(delta) / 335 };
  }
  return undefined;
}

export function dialArtwork(services: DialServices) {
  const { radius, top, tint } = services;
  const height = 0.5 + top + 0.045;
  const ink = tint('#1F150F');
  const brass = tint('#AF8553');
  const gold = tint('#FFD073');
  const light = tint('#FFF2BE');
  const amber = tint('#FC923C');
  const pointerStrokes = [
    { x: 1.78, lift: 0.02, thickness: 0.38, color: ink },
    { x: 1.78, lift: 0.03, thickness: 0.25, color: gold },
    { x: 1.73, lift: 0.04, thickness: 0.08, color: light },
    { x: 2.17, lift: 0.02, thickness: 0.14, color: ink },
    { x: 2.17, lift: 0.03, thickness: 0.07, color: gold },
  ];

  function point(angle: number, distance: number, lift: number) {
    return vector(distance * Math.sin(angle), height + lift, radius + distance * Math.cos(angle));
  }

  /* Each lift has its own fixed vertices. Only the endpoint moves between spokes. */
  const spokes: Partial<Record<number, VectorInput[]>> = {};

  function arc(color: ColorInput, thickness: number, lift: number, length: number): VectorLineParameter {
    const ring = (spokes[lift] ??= []);
    const points: VectorInput[] = [];
    for (let i = 0; i < 96; i++) {
      const angle = (tau * i) / 96;
      if (angle >= length) {
        break;
      }
      ring[i] ??= point(angle, 1.418, lift);
      points.push(ring[i]);
    }
    points.push(point(length, 1.418, lift));
    return { points, color, thickness };
  }

  function pointer(lines: VectorLineParameter[], side: number) {
    for (const { x, lift, thickness, color } of pointerStrokes) {
      const y = height + lift;
      lines.push({
        color,
        thickness,
        points: [
          vector(side * (x + 0.46), y, radius + 0.84),
          vector(side * x, y, radius + 0.38),
          vector(side * (x + 0.46), y, radius - 0.08),
        ],
      });
    }
  }

  function arrows() {
    const lines: VectorLineParameter[] = [];
    pointer(lines, -1);
    pointer(lines, 1);
    return lines;
  }

  function bezel(stroke?: VectorLineParameter) {
    const lines = arrows();
    lines.push(arc(brass, 0.205, 0, tau), arc(ink, 0.175, 0.006, tau));
    if (stroke) {
      lines.push(stroke);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i * tau) / 3;
      lines.push(
        { points: [point(a, 1.33, 0.018), point(a, 1.505, 0.018)], color: ink, thickness: 0.05 },
        { points: [point(a, 1.36, 0.024), point(a, 1.48, 0.024)], color: light, thickness: 0.018 }
      );
    }
    return lines;
  }

  function countdown(elapsed: number, paused: boolean, moving: boolean) {
    let color = brass;
    if (!paused) {
      color = elapsed >= movementSeconds - 30 ? amber : gold;
    }
    const length = Math.max(0.001, tau * (1 - elapsed / movementSeconds));
    return arc(color, 0.114, moving ? 0.013 : 0.012, length);
  }

  function stormAngle(storm?: number) {
    if (storm !== undefined) {
      const [, angle] = services.snap(storm);
      return angle;
    }
    return undefined;
  }

  return { arrows, bezel, countdown, light, gold, amber, stormAngle };
}

export function startDial(art: ReturnType<typeof dialArtwork>, untimed: boolean, headingZ: number) {
  const prefix = untimed ? battle : movement;
  let caption: GObject | undefined;
  let rim: GObject | undefined;
  let stroke: GObject | undefined;
  let strokeYaw: number | undefined;
  let yaw = 0;
  let angle = 0;
  let storm: number | undefined;
  let move: Travel | undefined;
  let overlap = 0;
  let combined = false;
  let painted: number | undefined;

  function identify(name: string) {
    const text = name + (untimed ? ' to battle' : ' to move');
    if (present(caption)) {
      caption.TextTool?.setValue(text);
      return;
    }
    caption = spawnDialPiece({
      Name: '3DText',
      GMNotes: prefix + 'active',
      Text: { Text: text, fontSize: 52, colorstate: art.light },
      Transform: {
        posX: 0,
        posY: 0.56,
        posZ: headingZ + 1.01,
        rotX: 90,
        rotY: 0,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
      },
    });
  }

  function aim(target: number, sector?: number) {
    if (!present(rim)) {
      rim = layer(prefix + 'rim', target);
      rim.setVectorLines(untimed ? art.arrows() : art.bezel());
      angle = target;
      move = undefined;
      combined = false;
      painted = undefined;
      overlap = 0;
    } else if (target !== yaw || storm !== sector) {
      move = travel(angle, target, art.stormAngle(sector));
    }
    yaw = target;
    storm = sector;
  }

  function alignStroke() {
    if (present(stroke) && strokeYaw !== yaw) {
      stroke.setRotation(vector(0, yaw, 0));
      strokeYaw = yaw;
    }
  }

  function paintStroke(line: VectorLineParameter) {
    alignStroke();
    stroke?.setVectorLines([line]);
  }

  function ensureStroke() {
    if (!present(stroke)) {
      stroke = layer(prefix + 'stroke', angle);
      strokeYaw = angle;
      painted = undefined;
    }
  }

  /* At rest TTS replaces only the countdown stroke. In flight the rim carries the whole dial. */
  function draw(elapsed: number, paused: boolean) {
    const moving = move !== undefined;
    if (!moving) {
      ensureStroke();
    }
    const frame = Math.floor(elapsed * 5);
    const stamp = paused ? -1 - frame : frame;
    if (painted === stamp && combined === moving) {
      return;
    }
    const line = art.countdown(elapsed, paused, moving);
    if (moving) {
      rim?.setVectorLines(art.bezel(line));
    } else {
      paintStroke(line);
    }
    /* Give guests time to receive the new stroke before clearing the previous one. */
    if (combined !== moving) {
      overlap = 0.125;
    }
    combined = moving;
    painted = stamp;
  }

  function endOverlap() {
    if (!combined) {
      rim?.setVectorLines(art.bezel());
    } else if (present(stroke)) {
      stroke.setVectorLines([]);
    }
  }

  function rotate(delta: number) {
    if (overlap > 0) {
      overlap -= delta;
      if (overlap > 0) {
        return;
      }
      delta = -overlap;
      overlap = 0;
      endOverlap();
    }
    if (!move) {
      return;
    }
    move.elapsed += delta;
    const t = move.elapsed / move.seconds;
    if (t >= 0.5) {
      alignStroke();
    }
    if (t >= 1) {
      angle = yaw;
      move = undefined;
    } else {
      angle = sweep(move.from, move.delta, t);
    }
    rim?.setRotation(vector(0, angle, 0));
  }

  function stop() {
    remove(rim);
    remove(stroke);
    remove(caption);
  }

  return {
    identify,
    aim,
    draw,
    rotate,
    stop,
    hasCaption: () => present(caption),
    hasRim: () => present(rim),
    invalidate: () => {
      painted = undefined;
    },
  };
}
