import type { StarterSettings } from '../starterSettings';
import { run, shortestTurn, sweep, wrap } from './animation';
import type { Bid } from './bidHistory';
import { collectSaved, discard, hidden, prefix, reuseTimer } from './bidTimer';
import { hasHolder } from './hands';
import type { DialServices } from './moveDial';
import { dialData, spawnDialPiece } from './moveDial';
import { vector } from './vector';

type Pointer = StarterSettings['bidPointer'];
type Services = Pick<DialServices, 'tint' | 'snap'> & {
  pointer: Pointer;
  duration: number;
  seatTint: string;
  seats: (this: void) => readonly PlayerSeatColor[];
  model: (this: void, path: string) => string;
  url: (this: void, path: string) => string;
  ring: (this: void) => readonly number[];
  initial: (this: void, seat: number, count: number) => number;
  seatYaw: (this: void, count: number, seat: number) => number;
};
type Heading = { yaw: number; reset: boolean; uncover?: number };
type Layer = { piece: GObject; parked: boolean; heading?: Heading };
type Arc = { layer: Layer; start: number; width: number; angle?: number };

const settle = 0.125;
/* The mesh and XML both pivot ten inches below the dial. */
const y = 10;

function troop(piece: GObject) {
  return (piece.getGMNotes() ?? '').startsWith('dz:troop:') || piece.type === 'Stack';
}

function stackHeight(piece: GObject, pointer: Pointer) {
  if (piece.isDestroyed() || !troop(piece) || hasHolder(piece.held_by_color)) {
    return undefined;
  }
  const { x, z } = piece.getPosition();
  const radius = Math.sqrt(x * x + z * z);
  if (radius > pointer.tip + 1) {
    return undefined;
  }
  const { size, center } = piece.getBounds?.() ?? piece.getBoundsNormalized();
  let top = 0.68 + size.y;
  if (piece.resting && center) {
    top = Math.max(top, center.y + size.y / 2);
  }
  /* The hand slopes down toward the tip. Leave .18 inches above the far edge of the stack. */
  const edge = Math.min(radius + Math.max(size.x ?? 0, size.z ?? 0) / 2, pointer.tip);
  const drop = Math.max(0, edge - pointer.start) * pointer.slope;
  return top + 0.18 + Math.max(0.32, pointer.depth + drop);
}

function clearance(pointer: Pointer, objects = getObjects()) {
  let height = 3.18;
  let settling = false;
  for (const piece of objects) {
    const required = stackHeight(piece, pointer);
    if (required !== undefined) {
      height = Math.max(height, required);
      settling ||= piece.resting === false;
    }
  }
  return { pivot: height - y, settling };
}

function model(services: Services, name: string, inset: number, yaw = 0) {
  return dialData({
    Name: 'Custom_Model',
    CustomMesh: {
      MeshURL: services.model('/obj/bidder/' + name + '.obj'),
      DiffuseURL: services.url('/obj/bidder/metal.png'),
      ColliderURL: services.model('/obj/bidder/collider.obj'),
      MaterialIndex: 3,
      TypeIndex: 4,
      Convex: false,
      CastShadows: name.startsWith('timer'),
      CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
    },
    Transform: {
      posX: 0,
      posY: y - inset,
      posZ: 0,
      rotX: 0,
      rotY: yaw,
      rotZ: 0,
      scaleX: 0.01,
      scaleY: 0.01,
      scaleZ: 0.01,
    },
  });
}

function disableColliders(piece: GObject, children?: GObjectData[]) {
  function disable() {
    if (!piece.isDestroyed()) {
      for (const collider of piece.getComponentsInChildren?.('Collider') ?? []) {
        collider.set('enabled', false);
      }
    }
  }
  disable();
  /* TTS can attach the child MeshCollider after reporting its parent loaded. */
  if (children && piece.getComponentsInChildren !== undefined) {
    const attached = () =>
      piece.isDestroyed() || (piece.getComponentsInChildren('MeshCollider')?.length ?? 0) >= children.length;
    Wait.condition(disable, attached, 30, disable);
  }
}

function hostSeat(seats: readonly PlayerSeatColor[]) {
  let seat = 0;
  for (const color of seats) {
    seat++;
    if (Player[color]?.host) {
      return seat;
    }
  }
  return 1;
}

function pulse(level: number, tint: Services['tint']) {
  const lines: VectorLineParameter[] = [];
  if (level > 0) {
    const h = y + 0.036;
    const thickness = (0.32 * level) / 16;
    lines.push({ points: [vector(0, h, 4.14), vector(0, h, 8.29)], color: tint('#FFF3BC'), thickness });
    for (const side of [-1, 1]) {
      lines.push({
        points: [vector(0, h, 8.29), vector(side * 0.37, h, 7.61)],
        color: tint('#FFE498'),
        thickness: thickness * 0.7,
      });
    }
  }
  return lines;
}

/* The face follows the player's seat. The hand points at the movable crest. */
export function createBidNeedle(services: Services) {
  const { pointer, duration, tint } = services;
  const sizes = pointer.timerArcs;
  const smallest = sizes.at(-1)!;
  const half = (smallest / 2) * (Math.PI / 180);
  let layers: Record<string, Layer> = {};
  let arcs: Arc[] = [];
  let pivot: number;
  let restored = false;
  let revision = 0;
  let won: Bid | undefined;

  function clear() {
    if (!restored) {
      restored = true;
      discard(collectSaved(getObjects()));
    }
    for (const key in layers) {
      const layer = layers[key];
      layer.heading = undefined;
      if (!layer.piece.isDestroyed()) {
        layer.piece.destruct();
      }
    }
    layers = {};
    arcs = [];
    won = undefined;
    revision++;
  }

  /* Only the newest drop can raise the dial. A merge can change the height while pieces settle. */
  function stack(piece: GObject) {
    if (!layers.face || !troop(piece)) {
      return;
    }
    const ticket = ++revision;
    let attempts = 0;
    function measure() {
      if (ticket !== revision) {
        return;
      }
      const next = clearance(pointer);
      attempts++;
      if (next.settling && attempts < 10) {
        Wait.frames(measure, 12);
      }
      if (next.pivot <= pivot + 0.001) {
        return;
      }
      pivot = next.pivot;
      for (const key in layers) {
        const { parked, piece } = layers[key];
        if (!parked && !piece.isDestroyed()) {
          piece.setPosition(vector(0, pivot, 0));
        }
      }
    }
    Wait.frames(measure, 12);
  }

  function layer(tag: string, mesh?: string, yaw = 0, parked = false, inset = 0, saved?: GObject): Layer {
    const children = mesh ? [model(services, mesh, inset)] : undefined;
    if (tag === 'reset' && children && mesh) {
      children.push(model(services, mesh, inset, 180));
    }
    const data: GObjectData = {
      Name: 'BlockSquare',
      GMNotes: prefix + tag,
      ChildObjects: children,
      Transform: {
        posX: 0,
        posY: parked ? hidden : pivot,
        posZ: 0,
        rotX: 0,
        rotY: yaw,
        rotZ: 0,
        scaleX: 1,
        scaleY: 1,
        scaleZ: 1,
      },
    };
    const part = reuseTimer(saved, data, pivot) ?? { piece: spawnDialPiece(data), parked };
    part.piece.use_gravity = false;
    layers[tag] = part;
    disableColliders(part.piece, children);
    return part;
  }

  function display(layer: Layer, visible: boolean) {
    if (visible === layer.parked) {
      layer.parked = !visible;
      layer.piece.setPosition(vector(0, visible ? pivot : hidden, 0));
    }
  }

  function dial(yaw: number) {
    const objects = getObjects();
    pivot = clearance(pointer, objects).pivot;
    const saved = restored ? {} : collectSaved(objects);
    restored = true;
    function timer(tag: string, mesh: string, inset = 0) {
      const part = layer(tag, mesh, 0, true, inset, saved[tag]);
      delete saved[tag];
      return part;
    }
    layer('face', undefined, yaw).piece.setVectorLines(
      [1.56, -1.47].map((z) => ({
        points: [vector(-2.57, y + 0.12, z), vector(2.57, y + 0.12, z)],
        color: tint(services.seatTint),
        thickness: 0.022,
      }))
    );
    layer('clock', 'case');
    timer('warning', 'warning');
    layer('reset', 'timer1', 0, true, 0.012);
    for (let i = 0; i <= sizes.length; i++) {
      const mesh = 'timer' + Math.min(i + 1, sizes.length);
      const key = i === sizes.length ? 'tip' : mesh;
      /* Stagger the brass faces by a thousandth of an inch to prevent flicker. */
      const inset = (sizes.length - i) * 0.001;
      arcs.push({ layer: timer(key, mesh, inset), start: sizes[i] ?? 0, width: smallest });
    }
    discard(saved);
  }

  /* Slide each arc under the smaller pieces before hiding it, so a late update leaves no gap. */
  function countdown(span: number) {
    const yaw = layers.hand?.heading?.yaw ?? 0;
    for (const arc of arcs) {
      const { start, layer } = arc;
      if (span > start) {
        const width = start === 0 ? Math.min(span, smallest) : start;
        const angle = wrap(yaw - Math.min(span, start + width) + width / 2);
        /* Only the final fraction of a second has nothing to slide under. */
        if (start === 0 && arc.width !== width) {
          const a = (width / 2) * (Math.PI / 180);
          layer.piece.setScale(vector(Math.sin(a) / Math.sin(half), 1, Math.cos(a) / Math.cos(half)));
          arc.width = width;
        }
        if (arc.angle !== angle) {
          layer.piece.setRotation(vector(0, angle, 0));
          arc.angle = angle;
        }
      }
      display(layer, span > start);
    }
  }

  function keepCovered(hand: Heading | undefined, left: number) {
    if (hand?.reset && left > 5) {
      /* A slow frame can skip the first interval. Count from the actual redraw. */
      hand.uncover ??= left - settle;
      return left > hand.uncover;
    }
    return false;
  }

  /* Cover the ring before the handoff and again until guests have the new sections. */
  function time(left = 0) {
    if (!layers.warning || layers.warning.piece.isDestroyed()) {
      return;
    }
    const tick = Math.ceil(left * 2);
    display(layers.warning, tick > 0 && tick <= 10 && tick % 2 === 0);
    const hand = layers.hand?.heading;
    if (hand?.reset && left > duration - settle) {
      display(layers.reset, true);
      return;
    }
    countdown(left * (360 / duration));
    if (keepCovered(hand, left)) {
      return;
    }
    if (hand) {
      hand.reset = false;
    }
    display(layers.reset, false);
  }

  function rotate(layer: Layer, target: number, hand = false) {
    const { piece, heading } = layer;
    if (heading?.yaw === target) {
      return;
    }
    const move = { yaw: target, reset: hand && heading !== undefined };
    layer.heading = move;
    if (!heading) {
      piece.setRotation(vector(0, target, 0));
      display(layer, true);
      return;
    }
    /* A player can pass mid-turn. Start at the visible angle and cancel stale callbacks. */
    const start = piece.getRotation().y;
    const delta = shortestTurn(start, target);
    run(0, 0.34 + Math.abs(delta) / 310, (_, t) => {
      if (layer.heading !== move || piece.isDestroyed()) {
        return false;
      }
      piece.setRotation(vector(0, sweep(start, delta, t), 0));
      return undefined;
    });
  }

  function point(count: number, key: 'hand' | 'high', seat?: number) {
    const current = layers[key];
    if (seat === undefined) {
      if (current?.heading) {
        display(current, false);
        current.heading = undefined;
      }
      return;
    }
    const sector = services.ring()[seat - 1] ?? services.initial(seat, count);
    const [, yaw] = services.snap(sector);
    rotate(current ?? layer(key, key, yaw), yaw, key === 'hand');
  }

  /* Redrawing the same sale for payment or the next opener must not restart the pulse. */
  function signal(bid: Bid) {
    const hand = layers.high?.piece;
    if (!hand) {
      return;
    }
    if (bid.turn !== undefined || bid.high === undefined) {
      if (won) {
        hand.setVectorLines([]);
        won = undefined;
      }
      return;
    }
    if (won === bid) {
      return;
    }
    won = bid;
    let last: number | undefined;
    run(0, 10, (_, t) => {
      if (won !== bid || hand.isDestroyed()) {
        return false;
      }
      const level = Math.floor(16 * Math.sin(5 * (2 * Math.PI) * t) ** 2 + 0.5);
      if (level !== last) {
        last = level;
        hand.setVectorLines(pulse(level, tint));
      }
      return undefined;
    });
  }

  function show(play: { count: number }, bid: Bid, left?: number) {
    for (const key in layers) {
      if (layers[key].piece.isDestroyed()) {
        clear();
        break;
      }
    }
    const seat = bid.turn ?? bid.high ?? hostSeat(services.seats());
    const yaw = services.seatYaw(play.count, seat);
    if (!layers.face) {
      dial(yaw);
    }
    rotate(layers.face, yaw);
    point(play.count, 'hand', bid.turn);
    point(play.count, 'high', bid.high);
    signal(bid);
    time(left);
    return layers.face.piece;
  }

  return { clear, stack, time, show };
}
