import { usesOnly } from '../../../src/shared/ascii';
import * as motion from './motion';
import type { EventSession } from './sessionEvents';
import type { SessionModules } from './sessionModules';
import type { SetupEvents } from './sessionSetupEvents';
import { well } from './spiceTags';

export function createSessionObjects(modules: SessionModules, session: EventSession, setup: SetupEvents) {
  const { bids, decks, opening, openingRail, battle, returns, rulebooks, phase, result, revival, prediction, extras } =
    modules;
  const { spots, storm, table, medal, sharedCase, delivery, discoveries } = modules.kit;
  const { plan, planPieces, wheel, tanks, payments, fan, alliance } = modules.stations;

  function onObjectPeek(object: GObject, color: PlayerColor) {
    if (session.state.play) {
      decks.observe(session.state.play, object, color, 'peek');
    }
  }

  function onObjectSearchStart(object: GObject, color: PlayerColor) {
    if (session.state.play) {
      decks.observe(session.state.play, object, color, 'search');
    }
  }

  function canStore(object: GObject) {
    const tag = object.getGMNotes();
    if (tag.startsWith('dz:beacon') || tag.startsWith('dz:battle:') || tag.startsWith('dz:revival:')) {
      return false;
    }
    const [index] = prediction.identify(object);
    if (
      index !== undefined ||
      tag.startsWith('dz:order:') ||
      tag.startsWith('dz:faction:') ||
      tag.startsWith('dz:result:') ||
      tag.startsWith('dz:alliance:')
    ) {
      return false;
    }
    return true;
  }

  function tryObjectEnterContainer(container: GObject, object: GObject) {
    if (sharedCase.moving(container)) {
      return false;
    }
    const [containerIndex] = prediction.identify(container);
    if (containerIndex !== undefined) {
      return false;
    }
    if (!session.state.play) {
      return true;
    }
    return (
      canStore(object) &&
      discoveries.accept(container, object) &&
      payments.accept(container, object) &&
      wheel.accept(container, object, session.state.play) &&
      sharedCase.accept(container, object, extras.deposit)
    );
  }

  function onObjectCollisionEnter(object: GObject, collision: TTSCollisionInfo) {
    if (session.state.play && collision) {
      alliance.contact(session.state.play, object, collision.collision_object);
    }
    fan.touch(object);
  }

  function onObjectEnterContainer(container: GObject, object: GObject) {
    spots.changed(object);
    bids.needle.stack(container);
    fan.forget(object);
    openingRail.change(session.state.play, object);
    if (session.state.play) {
      tanks.enter(container, object, session.state.play);
      payments.enter(container, object);
    }
  }

  function onObjectLeaveContainer(container: GObject, object: GObject) {
    openingRail.change(session.state.play, object);
    if (session.state.play) {
      if (container.getGMNotes().startsWith('dz:purse:') || container.getGMNotes() === 'dz:bank') {
        delivery.withdrawn(object);
      }
      sharedCase.take(container, object);
      returns.pick(session.state.play, object, object.held_by_color, container);
      discoveries.leave(container, object);
      tanks.leave(container, object, session.state.play);
    }
  }

  function onObjectEnterZone(zone: GObject, object: GObject) {
    fan.forget(object, zone);
    table.handPrivacy(zone, object, true);
    openingRail.change(session.state.play, object);
    if (session.state.play && zone.getGMNotes() === 'dz:private') {
      plan.change(object);
    }
    if (session.state.play) {
      planPieces.enterHand(session.state.play, object, zone);
      decks.handChange(zone, object, session.state.play);
    }
  }

  function onObjectLeaveZone(zone: GObject, object: GObject) {
    if (session.state.play) {
      returns.withdraw(session.state.play, zone, object);
    }
    table.handPrivacy(zone, object, false);
    openingRail.change(session.state.play, object);
    if (session.state.play && zone.getGMNotes() === 'dz:private') {
      plan.hide(object);
    }
    if (session.state.play) {
      decks.handChange(zone, object, session.state.play, true);
    }
  }

  function onObjectSpawn(object: GObject) {
    bids.needle.stack(object);
    if (session.state.play) {
      const tag = object.getGMNotes();
      if (tag.startsWith(well) && usesOnly(tag.slice(well.length), '0123456789')) {
        medal.snap(object, spots.loose, 180);
      }
      delivery.bind(object);
      sharedCase.land(object);
      tanks.change(object, session.state.play);
      tanks.orient(object, session.state.play);
    }
  }

  function onObjectDestroy(object: GObject) {
    spots.changed(object);
    fan.forget(object);
    returns.destroy(object);
    openingRail.change(session.state.play, object);
    motion.cancel(object);
    rulebooks.destroy(object);
    if (session.state.play) {
      const [, owner] = planPieces.pick(session.state.play, object, undefined, true);
      decks.releaseCard(session.state.play, object, owner !== undefined);
      plan.hide(object);
      alliance.destroy(object, session.state.play);
      battle.destroy(object, session.state.play);
      phase.destroy(object, session.state.play);
      opening.destroy(object, session.state.play);
      storm.destroy(object, session.state.play);
      result.destroy(object, session.state.play);
      tanks.change(object, session.state.play);
      revival.destroy(object, session.state.play);
      return;
    }
    setup.destroy(object);
  }

  return {
    onObjectPeek,
    onObjectSearchStart,
    tryObjectEnterContainer,
    onObjectCollisionEnter,
    onObjectEnterContainer,
    onObjectLeaveContainer,
    onObjectEnterZone,
    onObjectLeaveZone,
    onObjectSpawn,
    onObjectDestroy,
  } satisfies Required<
    Pick<
      TTSGlobalEvents,
      | 'onObjectPeek'
      | 'onObjectSearchStart'
      | 'tryObjectEnterContainer'
      | 'onObjectCollisionEnter'
      | 'onObjectEnterContainer'
      | 'onObjectLeaveContainer'
      | 'onObjectEnterZone'
      | 'onObjectLeaveZone'
      | 'onObjectSpawn'
      | 'onObjectDestroy'
    >
  >;
}
