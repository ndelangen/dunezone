import { held } from './swappingBoard';
import type { Board, Services } from './swappingBoard';
import { proposal } from './swappingOffers';
import type { Offer, SwapState } from './swappingOffers';
import { tablePlayer } from './tablePlayer';
import { vector } from './vector';

type Ruler = {
  player: PlayerColor;
  seat: number;
  start: VectorTuple;
  radius: number;
  color: ColorInput;
  started: number;
  target?: number;
  since: number;
  x?: number;
  z?: number;
  path?: VectorLineParameter;
};
type Rulers = Record<number, Ruler>;

function mutualOffer(state: SwapState, batch: Rulers, now: number) {
  for (const ruler of Object.values(batch)) {
    const { seat, target } = ruler;
    if (target !== undefined && target !== seat) {
      const other = batch[target];
      if (other?.target === seat && now - Math.max(ruler.since, other.since) >= 0.6) {
        return proposal(state, seat, target);
      }
    }
  }
  return undefined;
}

export function createTradeLines(
  { seating }: Services,
  board: Board,
  check: (this: void, state: SwapState) => void,
  accept: (this: void, state: SwapState, offer: Offer) => void,
  allowed: (this: void, seat: number, color: PlayerColor) => boolean
) {
  const { stage, droppedOn, locate } = board;
  let rulers: Rulers = {};

  function draw() {
    const layer = stage.objects.lines;
    if (!layer || layer.object.isDestroyed()) {
      return;
    }
    const lines: VectorLineParameter[] = [];
    for (const ruler of Object.values(rulers)) {
      if (ruler.path) {
        lines.push(ruler.path);
      }
    }
    layer.object.setVectorLines(lines);
  }

  function cancel(a?: number, b?: number) {
    if (Object.keys(rulers).length === 0) {
      return;
    }
    if (a !== undefined) {
      delete rulers[a];
      if (b !== undefined) {
        delete rulers[b];
      }
    }
    if (a === undefined || Object.keys(rulers).length === 0) {
      rulers = {};
    }
    draw();
  }

  function canMeasure(state: SwapState, seat: number) {
    const piece = stage.objects['crest:' + seat]?.object;
    return !state.picks[seat - 1].ready && piece && !piece.isDestroyed() && !held(piece) && !piece.getLock();
  }

  function aim(ruler: Ruler, p: Vector, now: number) {
    const hit = droppedOn(p, true);
    if (hit?.seat !== ruler.target) {
      ruler.target = hit?.seat;
      ruler.since = now;
    }
    const x = hit?.p[0] ?? p.x;
    const z = hit?.p[2] ?? p.z;
    if (x === ruler.x && z === ruler.z) {
      return false;
    }
    ruler.x = x;
    ruler.z = z;
    const a = ruler.start;
    const dx = x - a[0];
    const dz = z - a[2];
    const distance = Math.sqrt(dx * dx + dz * dz);
    const radius = hit?.radius ?? 0;
    ruler.path = undefined;
    if (distance > ruler.radius + radius) {
      // Opposite strokes run side by side and stop at the edge of each crest.
      function point(d: number) {
        return vector(a[0] + (d * dx - 0.1 * dz) / distance, 1.53, a[2] + (d * dz + 0.1 * dx) / distance);
      }
      ruler.path = { points: [point(ruler.radius), point(distance - radius)], color: ruler.color, thickness: 0.13 };
    }
    return true;
  }

  function samplePointers(state: SwapState, batch: Rulers, now: number) {
    let changed = false;
    for (const ruler of Object.values(batch)) {
      const player = tablePlayer(ruler.player);
      if (!player?.seated || !canMeasure(state, ruler.seat) || now - ruler.started > 12) {
        delete batch[ruler.seat];
        changed = true;
      } else {
        changed = aim(ruler, player.getPointerPosition(), now) || changed;
      }
    }
    return changed;
  }

  function canTrade(state: SwapState) {
    return stage.active === state && !state.busy && !seating.busy() && !stage.dealing;
  }

  function measure(state: SwapState, batch: Rulers) {
    if (rulers !== batch || Object.keys(batch).length === 0) {
      return;
    }
    if (!canTrade(state)) {
      cancel();
      return;
    }
    check(state);
    if (rulers !== batch) {
      return;
    }
    /* Sample both pointers before testing a pair so passing over a crest leaves no offer behind. */
    const now = Time.time;
    const changed = samplePointers(state, batch, now);
    const offer = mutualOffer(state, batch, now);
    if (offer) {
      accept(state, offer);
      if (seating.busy()) {
        cancel();
        return;
      }
    }
    if (changed) {
      draw();
    }
    if (Object.keys(batch).length > 0) {
      Wait.frames(() => measure(state, batch), 3);
    }
  }

  // TTS reports both ends of a Game Key press but has no native ruler event.
  function tradeLine(color: PlayerColor, hovered: GObject | undefined, p: Vector, released: boolean) {
    for (const ruler of Object.values(rulers)) {
      if (ruler.player === color) {
        if (released) {
          cancel(ruler.seat);
        }
        return;
      }
    }
    const state = stage.active;
    if (released || !state || stage.dealing || stage.repair || state.busy || seating.busy() || !p) {
      return;
    }
    check(state);
    const hit = droppedOn(p, true);
    if (!hit || rulers[hit.seat] || !canMeasure(state, hit.seat) || !allowed(hit.seat, color)) {
      return;
    }
    const seat = hit.seat;
    const key = hovered && locate(hovered)?.key;
    if (key && !['crest:', 'rim:'].some((prefix) => key === prefix + seat)) {
      return;
    }
    const start = Object.keys(rulers).length === 0;
    const now = Time.time;
    rulers[seat] = {
      player: color,
      seat,
      start: hit.p,
      radius: hit.radius,
      color: stringColorToRGB(color),
      started: now,
      since: now,
    };
    if (start) {
      measure(state, rulers);
    }
  }

  function bind() {
    if (addHotkey !== undefined) {
      addHotkey('Trade line', tradeLine, true);
    }
  }

  return { cancel, bind };
}
