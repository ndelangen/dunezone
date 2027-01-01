import { hasHolder } from './hands';
import * as motion from './motion';
import { overlapsFog } from './plan';
import { distanceSquared, inRoom } from './wheelGeometry';
import { identify, frozen, pending } from './wheelState';
import type { Dial, Paint, Pledge, Target, WheelPlay, WheelServices } from './wheelState';

export type Station = ReturnType<typeof createWheelStation>;

export function createWheelStation({ seats, table, plan, planPieces, spice }: WheelServices, paint: Paint) {
  function privateOwner(wheel: GObject) {
    return table.privateZone(wheel)?.getData().FogColor;
  }

  /* A restored wheel can report no zones on its first frame. */
  function privateDraft(wheel: GObject, owner: string) {
    if (privateOwner(wheel) === owner) {
      return true;
    }
    if (!wheel.getLock()) {
      return false;
    }
    const colors: readonly string[] = seats();
    const index = colors.indexOf(owner);
    if (index < 0) {
      return false;
    }
    const home = table.station(colors.length, index + 1, table.wheelX(colors.length), table.wheelZ);
    return distanceSquared(wheel.getPosition(), home) < 0.1 ** 2;
  }

  function atStation(p: Target, owner: string) {
    const colors = seats();
    const n = colors.length;
    return colors.some((color, i) => {
      if (color !== owner) {
        return false;
      }
      const home = table.station(n, i + 1, 0, 0);
      const x = p.x - home.x;
      const z = p.z - home.z;
      const angle = (-i * 2 * Math.PI) / n;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const scale = table.scale(n);
      return (
        Math.abs(x * c - z * s) < (table.privateWidth(n) * scale) / 2 && Math.abs(x * s + z * c) < (11.4 * scale) / 2
      );
    });
  }

  /*
   * TTS omits non-interactable wheels from getZones.
   * Recheck the original shield and exclude overlapping fog.
   */
  function privateStation(wheel: GObject, owner: string, savedZone?: string) {
    if (wheel.isDestroyed() || hasHolder(wheel.held_by_color)) {
      return undefined;
    }
    let zone = plan.zoneOf(wheel);
    const fallback =
      savedZone !== undefined && !zone && !wheel.interactable && wheel.getLock() && wheel.getZones().length === 0;
    if (fallback) {
      zone = getObjectFromGUID(savedZone);
    }
    if (zone?.getGMNotes() !== 'dz:private' || (savedZone !== undefined && zone.getGUID() !== savedZone)) {
      return undefined;
    }
    const data = zone.getData();
    if (data.Name !== 'FogOfWarTrigger' || data.FogColor !== owner || data.FogReverseHiding) {
      return undefined;
    }
    const p = wheel.getPosition();
    if (Math.abs(p.y - zone.getPosition().y) > zone.getScale().y / 2 || !table.covers(zone, p, 0)) {
      return undefined;
    }
    if (fallback && overlapsFog(savedZone, p, table.covers)) {
      return undefined;
    }
    if (atStation(p, owner) && !wheel.is_face_down && !motion.busy(wheel)) {
      return zone.getGUID();
    }
    return undefined;
  }

  function visit(owner: string) {
    for (const wheel of getObjects()) {
      if (identify(wheel)?.owner === owner) {
        if (privateStation(wheel, owner) !== undefined) {
          plan.change(wheel, owner);
        }
        return wheel.getPosition();
      }
    }
    return undefined;
  }

  function hold(wheel: GObject, owner: string) {
    table.onlyFor(wheel, owner);
    wheel.setLock(true);
    wheel.interactable = false;
  }

  function release(owner: string, guid: string, dial: Dial | undefined, play: WheelPlay, restore?: Pledge) {
    const wheel = motion.find(guid);
    planPieces.lock(play, owner, false);
    if (!wheel || identify(wheel)?.owner !== owner) {
      return;
    }
    wheel.setLock(true);
    wheel.interactable = true;
    wheel.setInvisibleTo([]);
    paint(wheel, owner, dial, play);
    if (restore && !hasHolder(wheel.held_by_color)) {
      motion.home(wheel, restore, [0, restore.yaw, 0]);
    }
  }

  function readyStation(play: WheelPlay, owner: string) {
    let wheel: GObject | undefined;
    for (const piece of getObjects()) {
      if (identify(piece)?.owner === owner) {
        if (wheel) {
          return undefined;
        }
        wheel = piece;
      }
    }
    const zone = wheel && privateStation(wheel, owner);
    const inventory = planPieces.signature(play, owner);
    /* An empty signature represents a legal plan without physical pieces. */
    if (!wheel || zone === undefined || inventory === undefined || !wheel.getLock() || wheel.interactable === false) {
      return undefined;
    }
    return { wheel, zone, inventory };
  }

  function ready(play: WheelPlay, owner: string | undefined, value: boolean) {
    if (!owner) {
      return false;
    }
    const dial = play.wheels?.[owner];
    if (dial?.opening) {
      return false;
    }
    if (!value) {
      if (dial?.pledge) {
        const { wheel } = dial.pledge;
        dial.pledge = undefined;
        release(owner, wheel, dial, play);
      }
      return true;
    }
    if (frozen(dial) || pending(play, owner)) {
      return false;
    }
    const station = readyStation(play, owner);
    if (!station || !spice.fund(play, owner, dial)) {
      return false;
    }
    const { wheel, zone, inventory } = station;
    const { x, y, z } = wheel.getPosition();
    const pledged: Dial = dial ?? { value: 0 };
    pledged.pledge = {
      wheel: wheel.getGUID(),
      zone,
      inventory,
      battle: play.battle?.id,
      x,
      y,
      z,
      yaw: wheel.getRotation().y,
    };
    play.wheels ??= {};
    play.wheels[owner] = pledged;
    hold(wheel, owner);
    planPieces.lock(play, owner, true);
    return true;
  }

  function prepared(play: WheelPlay, owner: string, target: Target) {
    if (typeof target.x !== 'number' || typeof target.y !== 'number' || typeof target.z !== 'number') {
      return undefined;
    }
    const dial = play.wheels?.[owner];
    const pledge = dial?.pledge;
    if (!dial || !pledge || pledge.battle !== play.battle?.id || !spice.valid(play, owner, dial)) {
      return undefined;
    }
    const wheel = motion.find(pledge.wheel);
    if (
      !wheel ||
      privateStation(wheel, owner, pledge.zone) === undefined ||
      identify(wheel)?.owner !== owner ||
      !wheel.getLock() ||
      wheel.interactable ||
      planPieces.signature(play, owner, true) !== pledge.inventory
    ) {
      return undefined;
    }
    if (
      distanceSquared(wheel.getPosition(), pledge) > 0.1 ** 2 ||
      !inRoom(target, table.publicRadius(seats().length), wheel.getScale().x)
    ) {
      return undefined;
    }
    return { wheel, dial };
  }

  function room(wheel: GObject) {
    return inRoom(wheel.getPosition(), table.publicRadius(seats().length), wheel.getScale().x);
  }

  /*
   * Helpers may withdraw a public seal or handle a revealed wheel.
   * The owner opens a private draft.
   */
  function canHandle(wheel: GObject, owner: string, dial: Dial | undefined, actor: PlayerColor) {
    if (actor === owner) {
      return true;
    }
    if (!dial || !(dial.revealed || dial.seal || (dial.opening && !dial.opening.home))) {
      return false;
    }
    return table.participating(actor) && !table.inHandOrHidden(wheel);
  }

  return { privateOwner, privateDraft, privateStation, visit, hold, release, ready, prepared, room, canHandle };
}
