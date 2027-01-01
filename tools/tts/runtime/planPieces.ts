import { hasHolder } from './hands';
import type { createLeaders } from './leaders';
import { find } from './motion';
import type { createPieces } from './pieces';
import type { createPlan, PlanPlay } from './plan';
import { overlapsFog } from './plan';
import { createPlanFan } from './planFan';
import type { FanServices, PlanPiece } from './planFan';
import type { createTabletop } from './tabletop';
import { vector } from './vector';

export type { PlanPiece } from './planFan';
type Inventory = Partial<Record<string, PlanPiece[]>>;
export type PlanPiecesPlay = Pick<PlanPlay, 'wheels'> & {
  count: number;
  plans?: Inventory;
  leaderLifts?: Inventory;
};
type Services = FanServices & {
  table: Pick<ReturnType<typeof createTabletop>, 'notify'>;
  pieces: Pick<ReturnType<typeof createPieces>, 'battlePriority'>;
  leaders: Pick<ReturnType<typeof createLeaders>, 'drop'>;
  plan: Pick<ReturnType<typeof createPlan>, 'zoneOf'>;
};
type Drop = (this: void, color: PlayerColor, piece: GObject) => void;

function list(play: PlanPiecesPlay, color: string) {
  return play.plans?.[color] ?? [];
}

// The pickup handler expects the one-based index of this GUID in the saved plan.
function owner(play: Pick<PlanPiecesPlay, 'plans'>, piece: GObject): LuaMultiReturn<[] | [string, number]> {
  const guid = piece.getGUID();
  const plans = play.plans ?? {};
  for (const color in plans) {
    const index = plans[color]?.findIndex((item) => item.guid === guid);
    if (index !== undefined && index >= 0) {
      return $multi(color, index + 1);
    }
  }
  return $multi();
}

function canPick(play: PlanPiecesPlay, owner: string, color?: string) {
  const dial = play.wheels?.[owner];
  return owner === color && !dial?.pledge && !dial?.opening && !dial?.seal;
}

function privateFor(zone: GObject | undefined, color: string): zone is GObject {
  if (zone) {
    const data = zone.getData();
    return data.FogColor === color && !data.FogReverseHiding;
  }
  return false;
}

function hand(zone: GObject) {
  return zone.type === 'Hand' || zone.type === 'HandTrigger';
}

// The base leader carries every portrait above it. Keep each GUID so they can drop independently.
function stack(base: GObject, leaders: PlanPiece[]) {
  const p = base.getPosition();
  leaders.forEach((item, index) => {
    find(item.guid)?.setPosition(vector(p.x, p.y + 0.15 * (index + 1), p.z));
  });
}

/* Cards with equal priority keep their drop order in both fans. */
function cardPosition(items: PlanPiece[], priority: number) {
  for (let i = 0; i < items.length; i++) {
    const other = items[i];
    if (other.kind === 'card' && (other.priority ?? 3) > priority) {
      return i;
    }
  }
  return items.length;
}

export function createPlanPieces(services: Services) {
  const { table, pieces, leaders, plan } = services;
  const fan = createPlanFan(services);

  function add(play: PlanPiecesPlay, color: string, wheel: GObject, piece: GObject, kind: PlanPiece['kind']) {
    const zone = plan.zoneOf(wheel);
    if (!privateFor(zone, color)) {
      return undefined;
    }
    const guid = piece.getGUID();
    if (guid === undefined || guid === '' || piece.getLock()) {
      return undefined;
    }
    const [existing] = owner(play, piece);
    if (existing !== undefined) {
      return undefined;
    }
    play.plans ??= {};
    const items = (play.plans[color] ??= []);
    const scale = piece.getScale();
    let at = items.length;
    let priority: number | undefined;
    if (kind === 'card') {
      if (items.filter((item) => item.kind === 'card').length >= 4) {
        table.notify('Pick up one of the four cards before adding another.', color as PlayerSeatColor);
        return undefined;
      }
      priority = pieces.battlePriority(piece);
      at = cardPosition(items, priority);
    }
    items.splice(at, 0, {
      guid,
      kind,
      priority,
      wheel: wheel.getGUID(),
      zone: zone.getGUID(),
      scale: vector(scale.x, scale.y, scale.z),
      gravity: piece.use_gravity !== false,
    });
    if (fan.layout(items, color, wheel, zone)) {
      return true;
    }
    items.splice(at, 1);
    return undefined;
  }

  function closeGap(play: PlanPiecesPlay, color: string, item: PlanPiece) {
    const items = list(play, color);
    if (items.length === 0) {
      delete play.plans?.[color];
      return;
    }
    if (!canPick(play, color, color)) {
      return;
    }
    const wheel = item.wheel === undefined ? undefined : find(item.wheel);
    const zone = plan.zoneOf(wheel);
    if (wheel && zone?.getGUID() === item.zone && privateFor(zone, color)) {
      fan.layout(items, color, wheel, zone);
    }
  }

  function putDown(play: PlanPiecesPlay, guid: string, drop?: { base: GObject; color: PlayerColor; route?: Drop }) {
    const lifted = play.leaderLifts?.[guid];
    if (!lifted || !play.leaderLifts) {
      return;
    }
    delete play.leaderLifts[guid];
    if (Object.keys(play.leaderLifts).length === 0) {
      delete play.leaderLifts;
    }
    if (drop) {
      stack(drop.base, lifted);
    }
    for (let i = lifted.length - 1; i >= 0; i--) {
      const item = lifted[i];
      const piece = find(item.guid);
      if (piece) {
        fan.release(piece, item);
        drop?.route?.(drop.color, piece);
        // A carried portrait can re-enter its hidden zone a physics tick after release.
        Wait.frames(() => {
          if (!piece.isDestroyed() && !hasHolder(piece.held_by_color)) {
            const [claimed] = owner(play, piece);
            if (!claimed) {
              leaders.drop(piece, play);
            }
          }
        }, 2);
      }
    }
  }

  function drop(play: PlanPiecesPlay, piece: GObject, color: PlayerColor, route?: Drop) {
    if (play.leaderLifts) {
      putDown(play, piece.getGUID(), { base: piece, color, route });
    }
  }

  function liftPortraits(items: PlanPiece[], index: number) {
    const lifted: PlanPiece[] = [];
    for (let i = index - 1; i >= 0; i--) {
      const item = items[i];
      const piece = item.kind === 'leader' ? find(item.guid) : undefined;
      if (piece && !hasHolder(piece.held_by_color) && !piece.getLock()) {
        items.splice(i, 1);
        lifted.push(item);
        fan.lift(piece, item);
      }
    }
    return lifted;
  }

  function lift(play: PlanPiecesPlay, base: GObject, items: PlanPiece[], index: number) {
    const lifted = liftPortraits(items, index);
    if (lifted.length === 0) {
      return;
    }
    const guid = base.getGUID();
    play.leaderLifts ??= {};
    play.leaderLifts[guid] = lifted;
    function follow() {
      if (play.leaderLifts?.[guid] !== lifted) {
        return;
      }
      if (base.isDestroyed()) {
        putDown(play, guid);
        return;
      }
      if (!hasHolder(base.held_by_color)) {
        // Allow one frame for onObjectDrop before cleaning up an interrupted grab.
        Wait.frames(() => {
          if (play.leaderLifts?.[guid] === lifted) {
            putDown(play, guid);
          }
        }, 1);
        return;
      }
      stack(base, lifted);
      Wait.frames(follow, 1);
    }
    stack(base, lifted);
    Wait.frames(follow, 1);
  }

  function pick(
    play: PlanPiecesPlay,
    piece: GObject,
    color?: string,
    destroyed?: boolean
  ): LuaMultiReturn<[] | [true] | [false, string]> {
    const [seat, slot] = owner(play, piece);
    if (seat === undefined) {
      return $multi();
    }
    const items = list(play, seat);
    const index = slot - 1;
    const item = items[index];
    if (!destroyed && !canPick(play, seat, color)) {
      piece.drop?.();
      fan.restoreSlot(piece, item);
      return $multi(true as const);
    }
    items.splice(index, 1);
    if (!destroyed) {
      fan.release(piece, item);
      if (item.kind === 'leader') {
        lift(play, piece, items, index);
      }
    }
    closeGap(play, seat, item);
    return $multi(false as const, seat);
  }

  // Native Draw can skip pickup. Sealed plans keep their inventory until both players reveal.
  function enterHand(play: PlanPiecesPlay, piece: GObject, zone: GObject) {
    if (!play.plans || piece.type !== 'Card' || !hand(zone)) {
      return;
    }
    const [seat] = owner(play, piece);
    if (seat && zone.getData().FogColor === seat && canPick(play, seat, seat)) {
      pick(play, piece, seat);
    }
  }

  function inPlace(piece: GObject, item: PlanPiece, color: string, sealed: boolean) {
    if (!item.pos) {
      return true;
    }
    const p = piece.getPosition();
    const [x, y, z] = item.pos;
    if ((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2 > 0.12 ** 2) {
      return false;
    }
    let zone = plan.zoneOf(piece);
    if (!zone && sealed && piece.getZones().length === 0) {
      zone = getObjectFromGUID(item.zone);
      if (overlapsFog(item.zone, p, plan.covers)) {
        return false;
      }
    }
    return zone?.getGUID() === item.zone && privateFor(zone, color) && plan.covers(zone, p, 0);
  }

  // Recheck both inventories before publishing either plan. A pickup or displaced card cancels consent.
  function signature(play: PlanPiecesPlay, color: string, sealed?: boolean | object, resolved?: GObject[]) {
    const ids: string[] = [];
    for (const item of list(play, color)) {
      const piece = find(item.guid);
      if (!piece || piece.isDestroyed() || hasHolder(piece.held_by_color)) {
        return undefined;
      }
      fan.finish(item);
      if (sealed ? !piece.getLock() || piece.interactable : piece.getLock() || piece.interactable === false) {
        return undefined;
      }
      if (!inPlace(piece, item, color, !!sealed)) {
        return undefined;
      }
      ids.push(item.guid);
      resolved?.push(piece);
    }
    return ids.join('/');
  }

  function lock(play: PlanPiecesPlay, color: string, locked: boolean) {
    for (const item of list(play, color)) {
      const piece = find(item.guid);
      if (piece && (!locked || !hasHolder(piece.held_by_color))) {
        fan.adjust(piece, item, color, locked);
      }
    }
  }

  function start(play: PlanPiecesPlay) {
    fan.reset();
    // A saved drag has no corresponding drop event after reload.
    for (const guid in play.leaderLifts ?? {}) {
      putDown(play, guid);
    }
    for (const color in play.plans ?? {}) {
      const items = list(play, color);
      const locked = !canPick(play, color, color);
      let missing: PlanPiece | undefined;
      for (let i = items.length - 1; i >= 0; i--) {
        const item = items[i];
        const piece = find(item.guid);
        if (!piece) {
          missing = item;
          items.splice(i, 1);
        } else if (
          !locked &&
          item.kind === 'card' &&
          piece.getZones().some((zone) => hand(zone) && zone.getData().FogColor === color)
        ) {
          missing = item;
          items.splice(i, 1);
          fan.release(piece, item);
        } else {
          fan.adjust(piece, item, color, locked);
          fan.restoreSlot(piece, item);
        }
      }
      if (missing) {
        closeGap(play, color, missing);
      }
    }
  }

  // Reuse the objects checked on both sides. A saved countdown may finish before TTS rebuilds its GUID index.
  function publish(play: PlanPiecesPlay, color: string, resolved: GObject[]) {
    const items = list(play, color);
    items.forEach((item, i) => fan.release(resolved[i], item));
    delete play.plans?.[color];
    return items;
  }

  return { list, owner, add, canPick, drop, pick, enterHand, signature, lock, start, publish };
}
