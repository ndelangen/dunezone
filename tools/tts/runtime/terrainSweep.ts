import { run } from './animation';
import { taggedSeat } from './ring';
import type { Board, Face, Pieces, Play, Skin } from './terrain';
import { vector } from './vector';

export type Landing = { x: number; y: number; z: number; tint: ColorLetters; fraction?: number };
type Flight = { at: number; finish?: (this: void) => void };
type Sweep = {
  details: Face[];
  flights: Map<Face, Flight>;
  start?: number;
  duration: number;
  total: number;
};

function angle(x: number, z: number, polar: boolean) {
  const turn = Math.atan2(x, z);
  if (polar) {
    return -1;
  }
  return turn < 0 ? turn + 2 * Math.PI : turn;
}

/* Saves made before the opening track have fully seated terrain. Recover the colours and destinations
 * from the covered models, including tiles parked at the old depth. */
function recover(details: Face[], pieces: Pieces) {
  const order: { angle: number; landing: Landing }[] = [];
  for (const piece of getObjects()) {
    const index = taggedSeat(piece.getGMNotes(), 'dz:terrain:');
    const face = index !== undefined ? details[index - 1] : undefined;
    if (face) {
      const { x, y, z } = piece.getPosition();
      const tint = piece.getData().ColorDiffuse ?? pieces.tint('#FFFFFF');
      const depth = y < -3 ? 5 : 1;
      face.landing ??= { x, y: y < 0 ? y + depth : y, z, tint };
      order.push({ angle: angle(x, z, x * x + z * z < 1), landing: face.landing });
    }
  }
  order.sort((a, b) => a.angle - b.angle);
  for (let i = 0; i < order.length; i++) {
    order[i].landing.fraction = i / Math.max(1, order.length - 1);
  }
}

function animateLanding(
  object: GObject,
  face: Face,
  target: Landing,
  delay: number,
  duration: number,
  settle: (this: void) => void
) {
  const ink = target.tint;
  let hidden = true;
  run(
    delay,
    duration,
    (t) => {
      if (!face.landing || object.isDestroyed()) {
        return false;
      }
      const lift = 1 - t;
      const span = 1 + 0.055 * lift;
      object.setPosition(
        vector(target.x * span, target.y + 0.87 * lift + 0.25 * Math.sin(Math.PI * t), target.z * span)
      );
      object.setRotation(vector(-0.24 * target.z * lift, 4 * lift, 0.24 * target.x * lift));
      const light = 0.45 + 0.55 * t;
      object.setColorTint({ 1: ink.r! * light, 2: ink.g! * light, 3: ink.b! * light });
      if (hidden) {
        object.setInvisibleTo([]);
        hidden = false;
      }
      return undefined;
    },
    settle
  );
}

export function createSweep(pieces: Pieces, paint: (this: void, piece: GObject, play: Play) => void) {
  let sweep: Sweep | undefined;

  /* A fresh deal starts at the pole and works clockwise. The save keeps destinations, never a timer. */
  function plan(board: Board, skin?: Skin) {
    const parts = pieces.landscape(board, skin);
    const { details } = board;
    if (Time?.time === undefined || !details) {
      return parts;
    }
    const flights = new Map<Face, Flight>();
    sweep = { details, flights, duration: 0.58, total: 1.5 };
    const order = parts.map((piece, i) => {
      const t = piece.Transform;
      const face = details[i];
      const landing: Landing = { x: t.posX, y: t.posY, z: t.posZ, tint: piece.ColorDiffuse ?? pieces.tint('#FFFFFF') };
      face.landing = landing;
      t.posY = 0.25;
      return { piece, face, landing, angle: angle(t.posX, t.posZ, board.territories[i].type === 'polar') };
    });
    order.sort((a, b) => a.angle - b.angle);
    for (let rank = 0; rank < order.length; rank++) {
      const { piece, face, landing } = order[rank];
      parts[rank] = piece;
      const fraction = rank / Math.max(1, parts.length - 1);
      landing.fraction = fraction;
      flights.set(face, { at: 0.92 * fraction });
    }
    return parts;
  }

  /* Only a still-covered table calls this. A save mid-reveal settles directly. */
  function reveal({ details }: Play) {
    if (Time?.time === undefined || !details) {
      return undefined;
    }
    if (details[0] && !details[0].landing) {
      recover(details, pieces);
    }
    const flights = new Map<Face, Flight>();
    const duration = 1;
    const total = 6;
    for (const face of details) {
      const fraction = face.landing?.fraction;
      if (fraction !== undefined) {
        flights.set(face, { at: fraction * (total - duration) });
      }
    }
    if (!details[0] || !flights.has(details[0])) {
      return undefined;
    }
    sweep = { details, flights, start: Time.time, duration, total };
    return total;
  }

  function arrive(object: GObject, face: Face, play: Play, target: Landing) {
    const flight = sweep?.flights.get(face);
    if (flight?.finish) {
      return;
    }
    function settle() {
      if (!face.landing) {
        return;
      }
      delete face.landing;
      if (flight) {
        delete flight.finish;
      }
      if (!object.isDestroyed()) {
        object.setInvisibleTo([]);
        object.setPosition(vector(target.x, target.y, target.z));
        object.setRotation(vector(0, 0, 0));
        object.setColorTint(target.tint);
        paint(object, play);
      }
    }
    if (!sweep || !flight) {
      settle();
      return;
    }
    sweep.start ??= Time.time;
    const elapsed = Time.time - sweep.start;
    const delay = Math.max(0, flight.at - elapsed);
    /* Late downloads join the sweep without extending the deal. */
    const duration = Math.min(sweep.duration, sweep.total - elapsed - delay);
    if (duration < 0.1) {
      settle();
      return;
    }
    flight.finish = settle;
    animateLanding(object, face, target, delay, duration, settle);
  }

  /* If the deal finishes early, troops must already have level ground. */
  function finish({ details }: Play) {
    if (!details || sweep?.details !== details) {
      return;
    }
    for (const face of details) {
      sweep.flights.get(face)?.finish?.();
    }
    sweep = undefined;
  }

  return { plan, reveal, arrive, finish };
}
