import { vector } from './vector';

/** Keep negative turns on the same side of the storm in JavaScript and Lua. */
export function wrap(degrees: number) {
  return degrees - 360 * Math.floor(degrees / 360);
}

export function shortestTurn(from: number, target: number) {
  return wrap(target - from + 180) - 180;
}

export function sweep(start: number, delta: number, t: number) {
  return wrap(start + delta * t * t * (3 - 2 * t));
}

type Callback = (this: void) => void;
type Update = (this: void, eased: number, t: number) => boolean | void;

function ease(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - 4 * (1 - t) ** 3;
}

function animationTick(start: number | undefined, duration: number, update: Update, finish?: Callback) {
  function tick() {
    const t = start === undefined ? 1 : Math.min(1, (Time.time - start) / duration);
    if (t >= 0 && update(ease(t), t) === false) {
      return;
    }
    if (t < 1) {
      Wait.frames(tick, 1);
    } else {
      finish?.();
    }
  }
  return tick;
}

export function run(delay: number, duration: number, update: Update, finish?: Callback) {
  const start = Time?.time === undefined ? undefined : Time.time + delay;
  const tick = animationTick(start, duration, update, finish);
  if (delay > 0 && start !== undefined) {
    Wait.time(tick, delay);
  } else {
    tick();
  }
}

/* TTS can leave loading_custom set after a download fails. */
export function loaded(objects: GObject[], ready: Callback) {
  const settled = () => objects.every((piece) => piece.isDestroyed() || !(piece.spawning || piece.loading_custom));
  if (settled()) {
    ready();
  } else {
    Wait.condition(ready, settled, 60, ready);
  }
}

type Slide = { piece: GObject; target: VectorTuple; delay: number; dx?: number; dy?: number };

export function reveal(group: Slide[], duration: number, done: Callback, start?: Callback) {
  let remaining = group.length;
  function landed() {
    remaining--;
    if (remaining === 0) {
      done();
    }
  }
  function slide({ piece, target: [x, y, z], delay, dx = 0, dy = 0 }: Slide) {
    let hidden = true;
    run(
      delay,
      duration,
      (t) => {
        if (piece.isDestroyed() || !piece.getLock()) {
          return;
        }
        piece.setPosition(vector(x + dx * (1 - t), y + dy * (1 - t), z));
        if (hidden) {
          piece.setInvisibleTo([]);
          hidden = false;
        }
      },
      landed
    );
  }
  loaded(
    group.map((item) => item.piece),
    () => {
      start?.();
      if (remaining === 0) {
        done();
        return;
      }
      for (const item of group) {
        slide(item);
      }
    }
  );
}
