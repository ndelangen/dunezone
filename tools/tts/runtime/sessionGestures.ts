import * as motion from './motion';
import { stepOf } from './openingSteps';
import type { EventPlay, EventSession } from './sessionEvents';
import type { SessionModules } from './sessionModules';
import type { SetupEvents } from './sessionSetupEvents';

/* Preserve the full event arguments for handlers that currently ignore the trailing values. */
type GestureModules = SessionModules & {
  returns: { drop: (this: void, play: EventPlay, object: GObject, color: PlayerColor) => boolean | undefined };
  revival: { drop: (this: void, object: GObject, play: EventPlay, color: PlayerColor) => boolean | undefined };
  decks: {
    drop: (this: void, object: GObject, play: EventPlay, color: PlayerColor) => void;
    rotate: (
      this: void,
      object: GObject,
      flip: number,
      oldFlip: number,
      play: EventPlay,
      spin: number,
      oldSpin: number,
      color: PlayerColor
    ) => void;
  };
};

export function createSessionGestures(
  modules: GestureModules,
  session: EventSession,
  setup: SetupEvents,
  openOptions: (this: void) => void
) {
  const {
    battle,
    beacon,
    bids,
    decks,
    draft,
    firstStorm,
    order,
    opening,
    openingRail,
    phase,
    placement,
    prediction,
    result,
    returns,
    revival,
  } = modules;
  const { forces, ring, spots, storm, table } = modules.kit;
  const { alliance, equipment, fan, payments, plan, planPieces, tanks, wheel } = modules.stations;

  /*
   * TTS can drag several pieces at once.
   * Veto a pickup before it moves a fixed control.
   */
  function fixedControl(play: EventPlay, object: GObject) {
    const [force] = forces.identify(object);
    if (force || object.getGMNotes().startsWith('dz:wheel:')) {
      return true;
    }
    const [key] = openingRail.action(object);
    if (
      key ||
      phase.isCoin(object) ||
      phase.isInfo(object) ||
      revival.isTile(object) ||
      (play.battle && battle.rail.key(object))
    ) {
      return true;
    }
    return stepOf(play.opening) && object.getGMNotes() === 'dz:setup:coin';
  }

  function pressInfo(object: GObject, player: Player) {
    if ((player.seated || player.host) && !session.state.restoring && !object.getLock()) {
      modules.kit.flat.flash(object);
      openOptions();
    }
  }

  function pressControl(play: EventPlay, object: GObject, player: Player) {
    if (phase.isInfo(object)) {
      pressInfo(object, player);
      return true;
    }
    const [key, seat] = openingRail.action(object);
    if (key && seat === undefined) {
      opening.press(play, object, player.color);
      return true;
    }
    if (revival.isTile(object)) {
      revival.click(object, player.color, play);
      return true;
    }
    const [force] = forces.identify(object);
    if (force) {
      if (!motion.busy(object)) {
        wheel.increment(object, player.color, play);
      }
      return true;
    }
    return plan.press(object, player.color) || battle.press(play, object, player.color);
  }

  function canPickSetup(player: Player, targets: GObject[]) {
    for (const object of targets) {
      if (setup.control(object, player.color, targets.length === 1)) {
        return false;
      }
    }
    return true;
  }

  function onPlayerAction(player: Player, action: PlayerAction, targets: GObject[]) {
    if (action !== Player.Action.PickUp) {
      return true;
    }
    const { play } = session.state;
    if (!play) {
      return canPickSetup(player, targets);
    }
    /* A group drag must never activate a control or change a private plan. */
    if (targets.length === 1 && !play.queue && pressControl(play, targets[0], player)) {
      return false;
    }
    for (const object of targets) {
      const [owner] = planPieces.owner(play, object);
      if (owner !== undefined && !planPieces.canPick(play, owner, player.color)) {
        return false;
      }
      if (fixedControl(play, object)) {
        return false;
      }
    }
    return true;
  }

  function onObjectPickUp(color: PlayerColor, object: GObject) {
    if (session.state.stage === 'draft') {
      draft.pick(color, object);
      return;
    }
    const { play } = session.state;
    if (play) {
      alliance.pick(object);
      const [blocked, owner] = planPieces.pick(play, object, color);
      if (blocked) {
        return;
      }
      if (owner !== undefined) {
        decks.liftCard(play, object, owner as PlayerSeatColor);
      }
      returns.pick(play, object, color);
      placement.snaps.bind(object);
      tanks.pick(object, play);
      /*
       * Forced pickups can bypass the veto.
       * TTS runs the normal drop handler on release.
       */
      if (fixedControl(play, object)) {
        plan.hide(object);
        object.drop?.();
        return;
      }
      fan.pick(object);
      equipment.leaders.pick(object, play);
      if (beacon.pick(object, color)) {
        return;
      }
      plan.hide(object);
    }
  }

  function onObjectNumberTyped(object: GObject, color: PlayerColor, value: number) {
    if (motion.busy(object) || setup.number(object, color, value)) {
      return true;
    }
    const { play } = session.state;
    if (play) {
      if (play.queue && object.getGMNotes().startsWith('dz:')) {
        return true;
      }
      return (
        opening.number(object, color, value, play) ||
        storm.number(object, color, value, play) ||
        decks.number(object, color, value, play) ||
        revival.number(object, color, value, play) ||
        tanks.number(object, color, value, play) ||
        payments.number(object, color, value, play) ||
        wheel.number(object, color, value, play)
      );
    }
    return undefined;
  }

  function tryObjectRotate(
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number
  ) {
    if (motion.busy(object)) {
      return false;
    }
    const { play } = session.state;
    if (!play) {
      if (flip === oldFlip && object.getGMNotes() === 'dz:draft:options') {
        return true;
      }
      return !setup.control(object, color, flip !== oldFlip);
    }
    if (play.queue && object.getGMNotes().startsWith('dz:')) {
      return false;
    }
    const [key] = openingRail.action(object);
    if (key) {
      return false;
    }
    const [owner] = planPieces.owner(play, object);
    if (owner !== undefined) {
      return false;
    }
    if (Math.abs(flip - oldFlip) === 180 && returns.flip(play, object)) {
      return false;
    }
    if (phase.turn(object, play, color, spin, flip, oldSpin, oldFlip)) {
      return false;
    }
    if (object.getGMNotes().startsWith('dz:beacon')) {
      beacon.turn(object, play, color, spin, flip, oldSpin, oldFlip);
      return false;
    }
    if (play.turns?.revival && order.seat(object) !== undefined) {
      return false;
    }
    return (
      payments.tryRotate(object, color, flip, oldFlip) &&
      decks.tryRotate(object, flip, oldFlip, play, color) &&
      prediction.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin) &&
      wheel.tryRotate(object, flip, oldFlip, play, color, spin, oldSpin)
    );
  }

  function dropControl(play: EventPlay, object: GObject, color: PlayerColor) {
    return (
      openingRail.drop(object) ||
      returns.drop(play, object, color) ||
      battle.drop(object, play, color) ||
      prediction.drop(object, play) ||
      alliance.drop(object, play, color) ||
      result.drop(object, play, color) ||
      revival.drop(object, play, color) ||
      order.drop(object, play)
    );
  }

  function dropPaymentOrCrest(play: EventPlay, object: GObject, color: PlayerColor) {
    const [payer, handled] = payments.drop(object, play, color);
    if (!handled) {
      const [moved, swapped] = ring.drop(object, play, color);
      if (moved) {
        storm.refresh(play);
        firstStorm.changed(play);
        order.reorder(play, swapped);
        alliance.reorder(play);
      }
    }
    if (payer) {
      wheel.manual(play, payer);
      decks.manualPayment(play, payer);
    }
  }

  function onObjectDrop(color: PlayerColor, object: GObject) {
    spots.changed(object);
    bids.needle.stack(object);
    if (session.state.play) {
      decks.releaseCard(session.state.play, object);
      planPieces.drop(session.state.play, object, color, onObjectDrop);
    }
    openingRail.change(session.state.play, object);
    if (session.state.play) {
      tanks.release(object, session.state.play);
    }
    if (motion.busy(object)) {
      return;
    }
    const { play } = session.state;
    if (!play) {
      setup.drop(color, object);
      return;
    }
    if (play.queue || dropControl(play, object, color)) {
      return;
    }
    if (table.stationsOpen(play)) {
      plan.change(object, color);
      if (wheel.drop(object, play, color)) {
        decks.releaseCard(play, object, true);
        return;
      }
    }
    if (decks.handDrop(object, play, color)) {
      return;
    }
    opening.drop(object, play, color);
    phase.drop(object, play);
    storm.drop(object, play);
    decks.drop(object, play, color);
    if (tanks.drop(object, play, color) || equipment.leaders.drop(object, play)) {
      return;
    }
    tanks.orient(object, play);
    dropPaymentOrCrest(play, object, color);
  }

  function refreshResult(play: EventPlay) {
    phase.refresh(play);
    if (play.suddenDeath) {
      const current = phase.at(play)!;
      if (current.id === 'revival') {
        revival.phase(play);
      } else if (current.id === 'battle') {
        battle.start(play);
      }
    }
  }

  function onObjectRotate(
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number
  ) {
    if (motion.busy(object)) {
      return;
    }
    const { play } = session.state;
    if (!play) {
      setup.rotate(object, spin, flip, color, oldSpin, oldFlip);
      return;
    }
    if (play.queue || battle.rotate(object, spin, flip, color, oldSpin, oldFlip, play)) {
      return;
    }
    prediction.rotate(object, flip, oldFlip, play, color);
    const previous = play.result;
    if (result.rotate(object, flip, oldFlip, play, color)) {
      if (previous !== play.result) {
        refreshResult(play);
      }
      return;
    }
    if (revival.rotate(object, spin, flip, color, oldSpin, oldFlip, play)) {
      return;
    }
    if (order.rotate(object, spin, flip, color, oldSpin, oldFlip, play)) {
      opening.ready(play);
      return;
    }
    opening.rotate(object, flip, oldFlip, play, color, spin, oldSpin);
    storm.rotate(object, flip, oldFlip, play);
    decks.rotate(object, flip, oldFlip, play, spin, oldSpin, color);
    tanks.rotate(object, spin, flip, color, oldSpin, oldFlip, play);
    tanks.orient(object, play);
    payments.rotate(object, flip, oldFlip, play, color);
  }

  return {
    onPlayerAction,
    onObjectPickUp,
    onObjectNumberTyped,
    tryObjectRotate,
    onObjectDrop,
    onObjectRotate,
  } satisfies Required<
    Pick<
      TTSGlobalEvents,
      | 'onPlayerAction'
      | 'onObjectPickUp'
      | 'onObjectNumberTyped'
      | 'tryObjectRotate'
      | 'onObjectDrop'
      | 'onObjectRotate'
    >
  >;
}
