import * as motion from './motion';
import { vector } from './vector';
import { createWheelControls } from './wheelControls';
import { createWheelDrop } from './wheelDrop';
import { createWheelModel } from './wheelModel';
import { createWheelPaint } from './wheelPaint';
import { createWheelPayment } from './wheelPayment';
import { createWheelReveal } from './wheelReveal';
import { display, identify } from './wheelState';
import type { Dial, WheelPlay, WheelServices } from './wheelState';
import { createWheelStation } from './wheelStation';

export function createWheel(services: WheelServices) {
  const { fan, forces, plan, planPieces, readout, spice } = services;
  const model = createWheelModel(services);
  const paint = createWheelPaint(services);
  const station = createWheelStation(services, paint);
  const payment = createWheelPayment(services);
  const reveal = createWheelReveal(services, paint, station, model.displayFace);
  const controls = createWheelControls(services, paint, station);
  const { accept, drop } = createWheelDrop(services, paint, station, controls);

  /* Owners whose saved wheel sat outside the battle panel flow. */
  const stray = new Set<string>();

  function resetStation(play: WheelPlay, owner: string, dial: Dial) {
    const face = dial.floating && motion.find(dial.floating);
    if (face && display(face)?.owner === owner) {
      readout.clear(face);
      face.destruct();
    }
    delete play.wheels?.[owner];
    if (dial.station) {
      station.release(owner, dial.station, undefined, play);
    }
  }

  function settleWheel(play: WheelPlay, owner: string, dial?: Dial) {
    if (!dial?.floating || dial.battle !== play.battle?.id) {
      return;
    }
    if (dial.station) {
      resetStation(play, owner, dial);
      return;
    }
    /* Older saves moved the real wheel onto the board. */
    const object = getObjectFromGUID(dial.floating);
    dial.floating = undefined;
    if (object && identify(object)) {
      object.setLock(false);
    }
  }

  function settleBattle(play: WheelPlay) {
    fan.clear();
    const wheels = play.wheels ?? {};
    for (const owner in wheels) {
      settleWheel(play, owner, wheels[owner]);
    }
  }

  function restoreDial(play: WheelPlay, owner: string, dial: Dial) {
    /*
     * A public flip has already drawn the pieces.
     * Finish the turn without publishing twice.
     */
    if (dial.turn) {
      reveal.finishTurn(motion.find(dial.turn.wheel), dial);
    }
    if (dial.station && dial.battle !== play.battle?.id) {
      resetStation(play, owner, dial);
    }
    /*
     * Older saves could hold a wheel flipped open, or sealed, away from its station.
     * Only the battle panel reveals a plan now, so clear the plan and send the wheel home.
     */
    if ((dial as { seal?: object }).seal || (dial.opening && !dial.opening.home) || (dial.revealed && !dial.station)) {
      delete play.wheels?.[owner];
      planPieces.lock(play, owner, false);
      spice.refund(play, owner);
      stray.add(owner);
      return;
    }
    const spot = dial.opening;
    if (spot && spot.home && !motion.find(spot.wheel)) {
      dial.opening = false;
      station.release(owner, spot.home.wheel, dial, play);
    }
    if (dial.pledge && dial.pledge.battle !== play.battle?.id) {
      station.ready(play, owner, false);
    }
  }

  function restoreFace(play: WheelPlay, object: GObject, owner: string) {
    const dial = play.wheels?.[owner];
    if (dial?.station && dial.floating === object.getGUID()) {
      object.setLock(true);
      object.interactable = true;
      paint(object, owner, dial, play);
    } else if (!(dial?.opening && dial.opening.home)) {
      object.destruct();
    }
  }

  function restoreWheel(play: WheelPlay, object: GObject, owner: string) {
    const home = stray.has(owner) ? station.stationOf(owner) : undefined;
    if (home) {
      const { y } = object.getPosition();
      paint(object, owner);
      motion.home(object, vector(home.x, y, home.z), [0, object.getRotation().y, 0]);
    }
    let dial = play.wheels?.[owner];
    if (dial && play.wheels) {
      dial = spice.restore(play, owner, dial, station.privateDraft(object, owner));
      play.wheels[owner] = dial;
    }
    if (dial?.station || !dial?.revealed) {
      controls.pin(object, play);
    }
    if (!dial) {
      return;
    }
    if (dial.station) {
      station.hold(object, owner);
      plan.paint(object, owner, dial, '');
      return;
    }
    if (dial.pledge?.wheel === object.getGUID() || dial.opening) {
      station.hold(object, owner);
    }
    paint(object, owner, dial, play);
    if (dial.revealed || dial.opening) {
      reveal.reveal(object, owner, dial, play);
    }
  }

  function restorePiece(play: WheelPlay, object: GObject) {
    fan.restore(object);
    forces.bind(object, play);
    const face = display(object);
    const owner = (face ?? identify(object))?.owner;
    if (!owner) {
      return;
    }
    if (face) {
      restoreFace(play, object, owner);
    } else {
      restoreWheel(play, object, owner);
    }
  }

  function start(play: WheelPlay) {
    stray.clear();
    reveal.start();
    fan.start(play);
    planPieces.start(play);
    spice.start(play);
    const wheels = play.wheels ?? {};
    for (const owner in wheels) {
      const dial = wheels[owner];
      if (dial) {
        restoreDial(play, owner, dial);
      }
    }
    for (const object of getObjects()) {
      restorePiece(play, object);
    }
  }

  return {
    plan: model.plan,
    visit: station.visit,
    pin: controls.pin,
    ready: station.ready,
    manual: payment.manual,
    phase: payment.phase,
    accept,
    settleBattle,
    start,
    increment: controls.increment,
    number: controls.number,
    tryRotate: controls.tryRotate,
    launch: reveal.launch,
    drop,
  };
}
