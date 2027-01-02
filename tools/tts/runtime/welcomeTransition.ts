import { hasHolder } from './hands';
import { cancel } from './motion';
import { vector } from './vector';

type Flight = { piece: GObject; x: number; y: number; z: number; chosen: boolean; delay: number };

/* The request owns the animation. Even a cached reply can clear it on the first frame. */
export function createWelcomeTransition(hide: (this: void, piece: GObject) => void) {
  const flights: Flight[] = [];
  const hidden: GObject[] = [];
  let elapsed = 0;
  let next = 0;

  function conceal(piece?: GObject) {
    if (piece && !piece.isDestroyed()) {
      hidden.push(piece);
      hide(piece);
    }
  }

  function gather(piece: GObject, chosen: boolean) {
    if (piece.isDestroyed() || hasHolder(piece.held_by_color)) {
      return;
    }
    cancel(piece);
    const { x, y, z } = piece.getPosition();
    if (y < 0 && !chosen) {
      conceal(piece);
      return;
    }
    piece.setLock(true);
    flights.push({ piece, chosen, x, y, z, delay: elapsed + (chosen ? 0 : Math.abs(x) * 0.012) });
  }

  function tick() {
    if (flights.length === 0) {
      return;
    }
    elapsed += Time.delta_time;
    if (elapsed < next) {
      return;
    }
    /* Only the chosen book keeps moving during a long download. */
    next = elapsed + (elapsed > 0.7 ? 0.08 : 1 / 40);
    for (let i = flights.length - 1; i >= 0; i--) {
      if (!advance(flights[i])) {
        flights.splice(i, 1);
      }
    }
  }

  function advance({ piece, chosen, x, y, z, delay }: Flight) {
    if (piece.isDestroyed()) {
      return false;
    }
    const age = elapsed - delay;
    if (age < 0) {
      return true;
    }
    const t = Math.min(1, age / (chosen ? 0.66 : 0.46));
    const arc = 4 * t * (1 - t);
    const left = 1 - t * t * (3 - 2 * t);
    if (chosen) {
      const sway = Math.sin(Math.max(0, age - 0.66) * 3);
      piece.setPosition(vector(x * left, 1.1 + (y - 1.1) * left + arc * 1.4 + sway * 0.22, -0.65 + (z + 0.65) * left));
      piece.setRotation(vector(-10 * arc, sway * 2.5, 0));
    } else if (t < 1) {
      const scale = 0.25 + 0.75 * left;
      piece.setScale(vector(scale, scale, scale));
      piece.setPosition(vector(x * left, 0.65 + (y - 0.65) * left + 0.15 * arc, -0.65 + (z + 0.65) * left));
      piece.setRotation(vector(0, -x * arc * 1.8, 0));
    } else {
      conceal(piece);
      return false;
    }
    return true;
  }

  function clear(restore = false) {
    if (restore) {
      for (const piece of hidden) {
        if (!piece.isDestroyed()) {
          piece.setInvisibleTo([]);
        }
      }
    }
    hidden.length = 0;
    flights.length = 0;
    elapsed = 0;
    next = 0;
  }
  return { gather, conceal, tick, clear };
}
