import { wrap } from './animation';
import * as motion from './motion';
import { ring } from './swappingBoard';
import type { Board, Draw, Progress, Services } from './swappingBoard';
import type { Faction, SwapState } from './swappingOffers';
import { vector } from './vector';

type Reveal = {
  board: Board;
  progress: Progress;
  identify: (this: void, pick: Faction, seat: number) => void;
  seatPlayers: (this: void, state: SwapState) => void;
};

function gatherPosition(p: VectorTuple, level: number, t: number, linear: number) {
  const angle = t * 1.3;
  const c = (1 - t) * Math.cos(angle);
  const d = (1 - t) * Math.sin(angle);
  const lift = 2.45 * Math.sin(Math.PI * Math.min(1, linear * 1.28));
  return vector(p[0] * c + p[2] * d, p[1] + (level - p[1]) * t + lift, p[2] * c - p[0] * d);
}

/*
 * The save already holds every assignment, including picks away from the visible tray.
 * Turn the visible faces over in place, gather the sunbursts and deal from the top.
 */
export function reveal(
  { seats, table }: Services,
  { board, progress, identify, seatPlayers }: Reveal,
  state: SwapState,
  origins: Draw['origins']
) {
  const { stage, position, yaw, remove } = board;
  const objects = stage.objects;
  const count = seats().length;
  const radius = table.radius(count);
  const interval = Math.min(0.35, 2.14 / (count - 1));
  let remaining = count;
  progress.stage('Dealing factions', 0, count);

  function current() {
    return stage.dealing && stage.objects === objects;
  }

  function landed() {
    if (!current()) {
      return;
    }
    remaining--;
    progress.stage('Dealing factions', count - remaining, count);
    if (remaining === 0) {
      Wait.frames(() => {
        if (current()) {
          seatPlayers(state);
        }
      }, 2);
    }
  }

  function moveToRing(seat: number, seal: GObject, level: number, lag: number) {
    motion.run(0.86 + lag * 0.31, 0.47, (t, linear) => {
      if (!current()) {
        return false;
      }
      const arc = Math.sin(Math.PI * linear);
      const y = level + (0.73 - level) * t + arc * 1.42;
      seal.setPosition(position(seat, ring * t, y, -arc * 1.57));
      seal.setRotation(vector(0, 270 + (wrap(yaw(seat) + 90) - 180) * t, 7 * arc));
      return undefined;
    });
  }

  function gather(seat: number) {
    const origin = origins[state.picks[seat - 1].id];
    const face = objects['target:' + seat].object;
    const seal = objects['seal:' + seat].object;
    const p = origin?.p ?? vector(0, 1, 0);
    const level = 1.12 + 0.29 * (count - seat);
    const lag = (seat - 1) / (count - 1);
    let showing = origin !== undefined;
    if (origin) {
      face.setScale(vector(origin.radius, 1, origin.radius));
      face.setPosition(p);
      face.setRotation(vector(0, 180, 0));
    }
    motion.run(0.13 * lag, 0.67, (t, linear) => {
      if (!current()) {
        return false;
      }
      const flip = Math.min(1, linear * 1.75);
      if (showing && origin) {
        /*
         * Search results and tray tokens have different sizes.
         * Match the back at the half turn.
         */
        const r = 1.56 + (origin.radius - 1.56) * Math.max(0, 1 - 2 * flip);
        face.setScale(vector(r, 1, r));
        if (flip >= 0.5) {
          showing = false;
          face.setPosition(motion.below);
        }
      }
      const piece = showing ? face : seal;
      piece.setPosition(gatherPosition(p, level, t, linear));
      piece.setRotation(vector(0, 180 + 90 * t, 180 * (showing ? flip : flip - 1)));
      return undefined;
    });
    moveToRing(seat, seal, level, lag);
  }

  function deal(seat: number) {
    gather(seat);
    const key = 'seal:' + seat;
    const target = objects['target:' + seat];
    const crest = objects['crest:' + seat];

    function travel(t: number, linear: number) {
      if (!current()) {
        return false;
      }
      const arc = linear < 1 ? Math.sin(Math.PI * linear) : 0;
      const r = ring + (radius - ring) * t;
      crest.object.setPosition(position(seat, r, 0.73 + 0.02 * t + 3.1 * arc, 1.2 * arc));
      crest.object.setRotation(vector(0, crest.yaw + 14 * arc, -9 * arc));
      return undefined;
    }

    function turn(t: number, linear: number) {
      if (!current()) {
        return false;
      }
      let face = objects[key];
      let roll = t * 180;
      if (t >= 0.5) {
        if (face !== undefined) {
          remove(key);
          identify(state.picks[seat - 1], seat);
        }
        face = target;
        roll -= 180;
      }
      face.object.setPosition(position(seat, ring, 0.73 + 2.1 * Math.sin(Math.PI * linear)));
      face.object.setRotation(vector(0, face.yaw, roll));
      return undefined;
    }
    motion.run(1.38 + (seat - 1) * interval, 0.6, turn, () => motion.run(0, 0.66, travel, landed));
  }

  for (let seat = 1; seat <= count; seat++) {
    deal(seat);
  }
}
