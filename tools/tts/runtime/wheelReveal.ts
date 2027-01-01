import { summary } from './forceDial';
import * as motion from './motion';
import { rad } from './revealPose';
import { vector } from './vector';
import { distanceSquared, headings } from './wheelGeometry';
import type { createWheelModel } from './wheelModel';
import type { WheelPayment } from './wheelPayment';
import { createWheelRelease } from './wheelRelease';
import type { Reveal } from './wheelRelease';
import { identify } from './wheelState';
import type { Dial, Opening, Paint, Spot, Target, TurnBacks, WheelPlay, WheelServices } from './wheelState';
import type { Station } from './wheelStation';

type Faces = Partial<Record<string, GObject>>;
export type WheelReveal = ReturnType<typeof createWheelReveal>;

function loading(face: GObject) {
  return !face.isDestroyed() && (face.spawning || face.loading_custom);
}

export function createWheelReveal(
  services: WheelServices,
  paint: Paint,
  station: Station,
  payment: WheelPayment,
  displayFace: ReturnType<typeof createWheelModel>['displayFace']
) {
  const { table, seats, fan, space, plan, planPieces, spice, payments, crestTurnSeconds } = services;
  const release = createWheelRelease(services);
  let session = {};

  function start() {
    session = {};
  }

  /* Keep the centre over the claim and lift the low rim just clear of the panel. */
  function pose(wheel: GObject | undefined, spot: Spot, angle: number) {
    const lift = spot.lift! * Math.sin(rad * angle);
    if (wheel && !wheel.isDestroyed()) {
      wheel.setPosition(vector(spot.x, spot.y + lift, spot.z));
      wheel.setRotation(vector(0, 0, angle));
    }
    fan.pose(spot, angle, lift);
  }

  function finishTurn(wheel: GObject | undefined, dial: Dial) {
    if (dial.turn) {
      pose(wheel, dial.turn, 180);
      fan.finish(dial.turn);
      if (wheel && !wheel.isDestroyed()) {
        wheel.interactable = true;
      }
      dial.turn = undefined;
    }
  }

  function show(plans: Reveal[], token: object, backs?: TurnBacks, attempts = 0) {
    if (session !== token) {
      return;
    }
    /* Leave the backs in place until both custom faces can turn together. */
    if (backs && attempts < 120 && plans.some((entry) => fan.loading(entry.spot))) {
      Wait.frames(() => show(plans, token, backs, attempts + 1), 1);
      return;
    }
    const close = backs ? crestTurnSeconds : 0;
    motion.run(
      0,
      close + 0.4,
      (_, fraction) => {
        if (session !== token) {
          return false;
        }
        const elapsed = fraction * (close + 0.4);
        if (backs) {
          backs(Math.min(1, elapsed / close));
          if (elapsed < close) {
            return undefined;
          }
          backs = undefined;
        }
        const t = (elapsed - close) / 0.4;
        const angle = 180 - 90 * (1 - t) ** 2;
        for (const { dial, spot, wheel } of plans) {
          if (dial.turn === spot) {
            pose(wheel, spot, angle);
          }
        }
        return undefined;
      },
      () => {
        for (const { dial, spot, wheel } of plans) {
          if (dial.turn === spot) {
            finishTurn(wheel, dial);
          }
        }
      }
    );
  }

  function check(play: WheelPlay, owner: string, origin: GObject, plans: Reveal[], faces: Faces, atHome: boolean) {
    const dial = play.wheels?.[owner];
    const locked = dial?.opening;
    if (!dial || !locked) {
      return false;
    }
    const wheel = motion.find(locked.wheel ?? origin.getGUID());
    const pieces = planPieces.list(play, owner);
    const resolved: GObject[] = [];
    /*
     * The card layout is transient until both sides pass.
     * Keep the saved opening free of card slots.
     */
    const spot: Spot = Object.assign(locked, { cards: [] });
    plans.push({ owner, dial, wheel, pieces, spot, resolved });
    if (!wheel || wheel.isDestroyed() || identify(wheel)?.owner !== owner) {
      return false;
    }
    const inventory = planPieces.signature(play, owner, true, resolved);
    if (inventory === undefined || (locked.inventory !== undefined && inventory !== locked.inventory)) {
      return false;
    }
    if (!spice.valid(play, owner, dial)) {
      return false;
    }
    if (atHome) {
      const face = faces[owner];
      if (
        !face ||
        face.isDestroyed() ||
        face.spawning ||
        face.loading_custom ||
        face.getGUID() === undefined ||
        face.getGUID() === ''
      ) {
        return false;
      }
      const home = locked.home;
      if (
        !home ||
        !locked.closed ||
        station.privateStation(wheel, owner, home.zone) === undefined ||
        !wheel.getLock() ||
        wheel.interactable ||
        home.battle !== play.battle?.id
      ) {
        return false;
      }
      if (distanceSquared(wheel.getPosition(), home) > 0.1 ** 2) {
        return false;
      }
    }
    return true;
  }

  function positionWheel(wheel: GObject, { spot, dial }: Reveal) {
    if (spot.home && spot.y > 1.5) {
      spot.lift = 2.25 * spot.sx;
      dial.turn = spot;
    } else if (spot.opponent) {
      if (spot.home) {
        wheel.setPosition(vector(spot.x, spot.y, spot.z));
      }
      wheel.setRotation(vector(0, spot.yaw, 180));
      wheel.setLock(spot.home !== undefined);
    }
    wheel.interactable = !dial.turn;
  }

  function presentWheel(play: WheelPlay, entry: Reveal, faces: Faces, valid: boolean) {
    const { dial, spot, owner, pieces } = entry;
    let wheel = entry.wheel;
    if (!wheel || wheel.isDestroyed()) {
      return;
    }
    if (spot.home) {
      dial.station = spot.home.wheel;
      dial.battle = spot.home.battle;
      plan.paint(wheel, owner, dial, '');
      wheel = faces[owner]!;
      entry.wheel = wheel;
      spot.wheel = wheel.getGUID();
      dial.floating = spot.wheel;
    }
    positionWheel(wheel, entry);
    if (!valid) {
      motion.home(wheel, undefined, [0, wheel.getRotation().y, 0]);
    }
    if (
      valid &&
      !spice.pay(play, owner, dial, wheel) &&
      spot.battleStep !== undefined &&
      spot.battleStep === play.phaseStep
    ) {
      payment.offer(play, wheel, pieces, dial);
    }
    paint(wheel, owner, dial, play);
  }

  function present(play: WheelPlay, entry: Reveal, faces: Faces, valid: boolean) {
    const { dial, spot, owner } = entry;
    dial.opening = false;
    dial.revealed = valid;
    if (!valid) {
      spice.refund(play, owner);
      if (spot.home) {
        station.release(owner, spot.home.wheel, dial, play, spot.home);
        return;
      }
      planPieces.lock(play, owner, false);
    }
    presentWheel(play, entry, faces, valid);
    if (valid) {
      release(play, entry);
      const binding = play.dials?.[owner];
      if (!spot.home && dial.counts && binding) {
        printToAll(owner + '   /   ' + summary(binding, dial));
      }
    }
  }

  function prepareFaces(play: WheelPlay, owner: string, spot: Opening) {
    const faces: Faces = {};
    if (!spot.home) {
      return faces;
    }
    faces[owner] = displayFace(owner, spot);
    if (spot.opponent) {
      const other = play.wheels?.[spot.opponent]?.opening;
      if (other) {
        faces[spot.opponent] = displayFace(spot.opponent, other);
      }
    }
    return faces;
  }

  function discardFaces(faces: Faces) {
    for (const face of Object.values(faces)) {
      if (face && !face.isDestroyed()) {
        face.destruct();
      }
    }
  }

  /* Validate both inventories inside one callback before publishing either plan. */
  function checkPlans(play: WheelPlay, owner: string, wheel: GObject, spot: Opening, faces: Faces) {
    const plans: Reveal[] = [];
    let valid = check(play, owner, wheel, plans, faces, !!spot.home);
    if (spot.opponent) {
      valid = check(play, spot.opponent, wheel, plans, faces, !!spot.home) && valid;
    }
    if (!valid) {
      printToAll(
        spot.home
          ? 'A battle plan changed. Check your wheels and mark ready again.'
          : 'A battle plan changed. Check your wheels and flip again.'
      );
    } else if (!space.arrange(plans, play)) {
      valid = false;
      printToAll(
        spot.home
          ? 'Clear the wheel and card areas, then mark ready again.'
          : 'The cards need more room. Move the wheels toward the centre and flip again.'
      );
    }
    return { valid, plans };
  }

  function reveal(wheel: GObject, owner: string, dial: Dial, play: WheelPlay, backs?: TurnBacks) {
    const spot = dial.opening;
    if (!spot) {
      return;
    }
    const token = session;
    const faces = prepareFaces(play, owner, spot);
    let attempts = 0;
    wheel.interactable = false;
    if (spot.opponent && !spot.home) {
      wheel.setLock(true);
      wheel.setRotationSmooth(vector(0, spot.yaw, 180), false, true);
    }
    const disclose = () => {
      if (token !== session || dial.opening !== spot) {
        return;
      }
      if (attempts < 120 && Object.values(faces).some((face) => face && loading(face))) {
        attempts++;
        Wait.frames(disclose, 1);
        return;
      }
      const { valid, plans } = checkPlans(play, owner, wheel, spot, faces);
      if (!valid) {
        discardFaces(faces);
      }
      for (const entry of plans) {
        present(play, entry, faces, valid);
      }
      if (valid && plans[0].spot.lift !== undefined) {
        show(plans, token, backs);
      }
    };
    if (spot.home) {
      Wait.time(disclose, crestTurnSeconds);
    } else {
      Wait.frames(disclose, 30);
    }
  }

  /* Save the public location and inventory at commitment, even across a reload mid-flip. */
  function commit(
    wheel: GObject,
    owner: string,
    dial: Dial,
    play: WheelPlay,
    opponent?: GObject,
    target?: Target,
    opposite?: Target
  ) {
    const inventory = planPieces.signature(play, owner, target ?? dial.seal);
    planPieces.lock(play, owner, true);
    const p = target ?? wheel.getPosition();
    const scale = wheel.getScale();
    const q = opposite ?? opponent?.getPosition();
    const spot: Opening = {
      x: p.x,
      y: p.y,
      z: p.z,
      ...headings(p, wheel.getRotation().y, table.publicRadius(seats().length), q, !!target),
      wheel: wheel.getGUID(),
      opponent: opponent && identify(opponent)?.owner,
      sx: scale.x,
      sy: scale.y,
      sz: scale.z,
      inventory,
    };
    dial.opening = spot;
    if (target) {
      plan.hide(wheel);
      spot.home = dial.pledge;
      spot.closed = true;
      dial.pledge = undefined;
    }
    if (payments.inBattle(play)) {
      spot.battleStep = play.phaseStep;
    }
    dial.seal = undefined;
    dial.revealed = false;
    play.wheels ??= {};
    play.wheels[owner] = dial;
    paint(wheel, owner, dial);
    if (!target) {
      reveal(wheel, owner, dial, play);
    }
  }

  function launch(play: WheelPlay, left: string, right: string, a?: Target, b?: Target, backs?: TurnBacks) {
    if (left === right || !a || !b) {
      return false;
    }
    const sides = play.battle?.sides;
    if (
      (sides?.left && seats()[sides.left.seat - 1] !== left) ||
      (sides?.right && seats()[sides.right.seat - 1] !== right)
    ) {
      return false;
    }
    const first = station.prepared(play, left, a);
    const second = station.prepared(play, right, b);
    if (!first || !second || b.x - a.x < 2.25 * (first.wheel.getScale().x + second.wheel.getScale().x)) {
      return false;
    }
    commit(first.wheel, left, first.dial, play, second.wheel, a, b);
    commit(second.wheel, right, second.dial, play, first.wheel, b, a);
    reveal(first.wheel, left, first.dial, play, backs);
    return true;
  }

  return { start, finishTurn, reveal, commit, launch };
}
