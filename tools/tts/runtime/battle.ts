import { resolveCalls } from '../../../src/shared/play/battleCalls';
import type { BattleOutcome } from '../../../src/shared/play/battleCalls';
import { shortestTurn } from './animation';
import { choose, clear } from './battlePlace';
import { createBattleRail } from './battleRail';
import { announcement, recordResult, slots } from './battleState';
import type { Battle, Control, Play as BattlePlay, Point, Side, SideKey } from './battleState';
import type { createBeacon } from './beacon';
import { seatOf, tagOwner } from './hands';
import { busy } from './motion';
import type { PhasePlay } from './phaseTrack';
import type { Occupant } from './seatPlan';
import { tablePlayer } from './tablePlayer';
import type { createTabletop } from './tabletop';
import type { createTerrain } from './terrain';
import { vector } from './vector';
import type { WheelPlay } from './wheelState';

type Play = BattlePlay & WheelPlay & PhasePlay;
type Claimant = { seat: number | undefined; color: PlayerColor };
type Gesture = { color: PlayerColor; flipped: boolean; delta: number };
type Services = Parameters<typeof createBattleRail>[0] & {
  seconds: number;
  table: Pick<ReturnType<typeof createTabletop>, 'privateZone' | 'seatYaw' | 'scale'>;
  terrain: Pick<ReturnType<typeof createTerrain>, 'battleAt' | 'battleHighlight'>;
  beacon: Pick<ReturnType<typeof createBeacon>, 'show' | 'hide' | 'mark' | 'drop' | 'lost'>;
  occupant: (this: void, color: PlayerSeatColor) => Occupant;
  plan: {
    refreshClaims: (this: void) => void;
    seatChange: (this: void, color?: PlayerColor) => void;
  };
  wheel: {
    ready: (this: void, play: Play, owner: PlayerSeatColor, ready: boolean) => boolean;
    launch: (
      this: void,
      play: Play,
      left: PlayerSeatColor,
      right: PlayerSeatColor,
      a: Point,
      b: Point,
      turnBacks: (this: void, t: number) => void
    ) => boolean;
    settleBattle: (this: void, play: Play) => void;
    visit: (this: void, color: PlayerColor) => Point | undefined;
  };
  payments: {
    inBattle: (this: void, play: Play) => boolean;
    battleSeat: (this: void, token: GObject, color: PlayerColor) => number | undefined;
    home: (this: void, token: GObject, play: Play, seat: number) => void;
  };
  spice: { refund: (this: void, play: Play, owner: string) => void };
};

function claimedSide(battle: Battle, seat?: number) {
  return Object.values(battle.sides).find((side) => side.seat === seat);
}

function acceptsReadiness(battle: Battle) {
  return battle.stage === 'preparing' || battle.stage === 'countdown';
}

function inStage(play: Play, battle: Battle, stage: Battle['stage']) {
  return play.battle === battle && battle.stage === stage;
}

function isSide(key: Control): key is SideKey {
  return key === 'left' || key === 'right';
}

export function createBattle(services: Services) {
  const { seats, table, terrain, beacon, occupant, plan, wheel, payments, spice, seconds } = services;
  const rail = createBattleRail(services);
  let clock: object | undefined;
  let occupants: Partial<Record<PlayerSeatColor, Occupant>> = {};

  function actor(color: PlayerColor) {
    if (tablePlayer(color)?.seated) {
      return seatOf(seats(), color);
    }
    return undefined;
  }

  function owner(side: Side) {
    return seats()[side.seat - 1];
  }

  function resetPlans(play: Play, battle: Battle, refund: boolean) {
    clock = undefined;
    occupants = {};
    for (const side of Object.values(battle.sides)) {
      if (side.ready) {
        wheel.ready(play, owner(side), false);
      }
      if (refund) {
        spice.refund(play, owner(side));
      }
      side.ready = false;
    }
    battle.stage = 'preparing';
  }

  function recover(play: Play, battle: Battle, message: string) {
    resetPlans(play, battle, true);
    plan.refreshClaims();
    rail.show(play);
    for (const side of Object.values(battle.sides)) {
      table.notify(message, owner(side));
    }
  }

  function revealState(play: Play, side: Side) {
    const dial = play.wheels?.[owner(side)];
    if (dial?.opening || dial?.turn) {
      return 'moving';
    }
    return dial?.revealed ? 'revealed' : 'closed';
  }

  function follow(play: Play, battle: Battle) {
    if (!inStage(play, battle, 'opening')) {
      return;
    }
    const left = revealState(play, battle.sides.left!);
    const right = revealState(play, battle.sides.right!);
    if (left === 'moving' || right === 'moving') {
      Wait.frames(() => follow(play, battle), 3);
    } else if (left === 'revealed' && right === 'revealed') {
      battle.stage = 'revealed';
      rail.show(play);
    } else {
      recover(play, battle, 'Check your plan, then click your wheel when ready.');
    }
  }

  /* Helpers can ready a vacant seat. A new occupant still needs to consent. */
  function resetChangedSeat(play: Play, battle: Battle, side: Side, departing?: PlayerColor) {
    const color = owner(side);
    const current = occupant(color);
    if (!side.ready) {
      return undefined;
    }
    if (color !== departing && occupants[color] === current) {
      return undefined;
    }
    wheel.ready(play, color, false);
    side.ready = false;
    delete occupants[color];
    clock = undefined;
    battle.stage = 'preparing';
    return true;
  }

  function reconcile(play: Play, departing?: PlayerColor) {
    /* Hide the old owner's numbers before releasing a pledge repaints the wheel. */
    plan.seatChange(departing);
    const battle = play.battle;
    if (!battle || !acceptsReadiness(battle)) {
      return undefined;
    }
    let changed: true | undefined;
    for (const side of Object.values(battle.sides)) {
      if (resetChangedSeat(play, battle, side, departing)) {
        changed = true;
      }
    }
    if (changed) {
      rail.show(play);
    }
    return changed;
  }

  function launch(play: Play, battle: Battle) {
    clock = undefined;
    const { center, sides } = battle;
    if (!clear(play, center)) {
      recover(play, battle, 'Clear space in front of the battle crests, then click your wheel when ready.');
      return;
    }
    const started = wheel.launch(
      play,
      owner(sides.left!),
      owner(sides.right!),
      { x: center.x + slots.left, y: 1.76, z: center.z },
      { x: center.x + slots.right, y: 1.76, z: center.z },
      rail.turnBacks
    );
    if (!started) {
      recover(play, battle, 'A plan changed. Check your plan, then click your wheel when ready.');
      return;
    }
    battle.stage = 'opening';
    rail.show(play);
    follow(play, battle);
  }

  function countdown(play: Play, battle: Battle) {
    const ticket = {};
    clock = ticket;
    battle.stage = 'countdown';
    function tick(time: number) {
      if (ticket !== clock || !inStage(play, battle, 'countdown')) {
        return;
      }
      if (reconcile(play)) {
        return;
      }
      if (time > 0) {
        rail.show(play, time);
        Wait.time(() => tick(time - 1), 1);
      } else {
        launch(play, battle);
      }
    }
    tick(seconds);
  }

  function idle(play: Play) {
    terrain.battleHighlight(play);
    const tableFree = !play.queue && !play.result;
    if (tableFree && payments.inBattle(play)) {
      beacon.show(play, (point) => {
        terrain.battleHighlight(play, terrain.battleAt(play, point)?.index);
      });
    } else {
      beacon.hide();
    }
  }

  /* A reload before zero requires fresh consent. Once the flip begins the wheels resume it. */
  function start(play: Play, restoring?: boolean) {
    const battle = play.battle;
    if (!battle) {
      idle(play);
      return;
    }
    battle.above ??= battle.center.z > battle.point.z;
    beacon.mark(battle.point);
    terrain.battleHighlight(play, battle.index);
    if (restoring && acceptsReadiness(battle)) {
      resetPlans(play, battle, false);
      plan.seatChange();
    }
    rail.show(play);
    if (battle.stage === 'opening') {
      follow(play, battle);
    }
  }

  function mark(play: Play, point: Point, color: PlayerColor) {
    if (!table.participating(color)) {
      idle(play);
      return;
    }
    if (point.x ** 2 + point.z ** 2 > 15 ** 2) {
      table.notify('Drop the battle marker on the board.', color);
      idle(play);
      return;
    }
    let above = point.z <= 0;
    let center = choose(play, point, above);
    if (!center) {
      above = !above;
      center = choose(play, point, above);
    }
    if (!center) {
      table.notify('Make room for both wheels across the board from the battle.', color);
      idle(play);
      return;
    }
    const target = terrain.battleAt(play, point);
    play.battleSerial = (play.battleSerial ?? 0) + 1;
    play.battle = {
      id: play.battleSerial,
      above,
      stage: 'preparing',
      sides: {},
      point,
      center,
      index: target?.index,
      name: target?.name ?? 'Marked territory',
    };
    start(play);
  }

  function finish(play: Play, battle: Battle, outcome?: BattleOutcome) {
    if (outcome) {
      recordResult(play, battle, outcome);
      wheel.settleBattle(play);
      printToAll(announcement(play, battle, outcome));
    } else {
      resetPlans(play, battle, true);
    }
    occupants = {};
    delete play.battle;
    plan.refreshClaims();
    rail.clear();
    idle(play);
  }

  function claim(play: Play, battle: Battle, key: SideKey, { seat, color }: Claimant) {
    if (battle.stage !== 'preparing' || battle.sides[key]) {
      return;
    }
    if (seat === undefined) {
      table.notify('Drop a faction token here to claim this side.', color);
      return;
    }
    if (claimedSide(battle, seat)) {
      table.notify('Turn the claimed crest to leave that side first.', color);
      return;
    }
    battle.sides[key] = { seat, ready: false };
    plan.refreshClaims();
    rail.show(play);
  }

  function toggle(play: Play, battle: Battle, side: Side, requester: PlayerColor) {
    const color = owner(side);
    if (!wheel.ready(play, color, !side.ready)) {
      table.notify("Check that the faction's wheel is face up in its hidden area.", requester);
      return;
    }
    side.ready = !side.ready;
    occupants[color] = side.ready ? occupant(color) : undefined;
    if (battle.sides.left?.ready && battle.sides.right?.ready) {
      plan.refreshClaims();
      countdown(play, battle);
      return;
    }
    clock = undefined;
    battle.stage = 'preparing';
    plan.refreshClaims();
    rail.show(play);
  }

  function privateSide(battle: Battle, object: GObject, color: PlayerColor) {
    if (tagOwner(object.getGMNotes(), 'dz:wheel:') !== color) {
      return undefined;
    }
    const seat = actor(color);
    if (seat === undefined || !table.privateZone(object)) {
      return undefined;
    }
    return claimedSide(battle, seat);
  }

  /* Ready battleplan and the public crest share a pledge. Only the owner's camera moves. */
  function toggleReady(play: Play, object: GObject, color?: PlayerColor) {
    const battle = play.battle;
    if (!color || battle?.stage !== 'preparing') {
      return undefined;
    }
    const side = privateSide(battle, object, color);
    if (!side || side.ready) {
      return undefined;
    }
    toggle(play, battle, side, color);
    if (side.ready) {
      const { x, z } = battle.center;
      tablePlayer(color)?.lookAt({ position: vector(x, 1.55, z), pitch: 68, yaw: 0, distance: 17 });
    }
    return true;
  }

  function visit(play: Play, battle: Battle, color: PlayerColor) {
    const side = claimedSide(battle, actor(color));
    if (!side) {
      table.notify('Claim a side to visit your private wheel.', color);
      return;
    }
    const point = wheel.visit(color);
    if (point) {
      tablePlayer(color)?.lookAt({
        position: vector(point.x, 0.72, point.z),
        pitch: 72,
        yaw: table.seatYaw(play.count, side.seat),
        distance: 11.2 * table.scale(play.count),
      });
    }
  }

  function vote(play: Play, battle: Battle, key: BattleOutcome, color: PlayerColor) {
    const side = claimedSide(battle, actor(color));
    if (side) {
      delete battle.tableChoice;
      side.choice = key;
      if (battle.sides.left?.choice === battle.sides.right?.choice) {
        finish(play, battle, key);
        return;
      }
    } else {
      /* A helper speaks for the table. Resolve must confirm that call. */
      battle.tableChoice = key;
    }
    rail.show(play);
  }

  function control(play: Play, battle: Battle, { color, flipped, delta }: Gesture) {
    if (!flipped) {
      rail.shift(play, delta < 0, color);
      return;
    }
    if (battle.stage === 'preparing') {
      finish(play, battle);
      return;
    }
    if (battle.stage === 'revealed') {
      const { left, right } = battle.sides;
      finish(play, battle, battle.tableChoice ?? resolveCalls(left?.choice, right?.choice));
      return;
    }
  }

  function turnSide(play: Play, battle: Battle, key: SideKey, { color, flipped }: Gesture) {
    const side = battle.sides[key];
    if (flipped) {
      if (side) {
        toggle(play, battle, side, color);
      } else {
        claim(play, battle, key, { seat: actor(color), color });
      }
    } else if (side && !side.ready) {
      spice.refund(play, owner(side));
      delete battle.sides[key];
      plan.refreshClaims();
      rail.show(play);
    }
  }

  function act(play: Play, battle: Battle, key: Control, gesture: Gesture) {
    if (battle.stage === 'opening') {
      return;
    }
    if (key === 'control') {
      control(play, battle, gesture);
      return;
    }
    if (key === 'plan') {
      visit(play, battle, gesture.color);
      return;
    }
    if (battle.stage === 'revealed') {
      vote(play, battle, key, gesture.color);
      return;
    }
    if (isSide(key)) {
      turnSide(play, battle, key, gesture);
    }
  }

  function pressSide(play: Play, battle: Battle, key: SideKey, gesture: Gesture) {
    const { color } = gesture;
    const seat = actor(color);
    const side = battle.sides[key];
    if (!side) {
      claim(play, battle, key, { seat, color });
    } else if (side.seat !== seat || side.ready) {
      toggle(play, battle, side, color);
    }
    const updated = battle.sides[key];
    if (!updated || updated.seat !== seat) {
      return;
    }
    if (!updated.ready) {
      act(play, battle, 'plan', gesture);
    }
  }

  function press(play: Play, object: GObject, color: PlayerColor) {
    const battle = play.battle;
    if (!battle) {
      return undefined;
    }
    const key = rail.key(object);
    if (!key) {
      return undefined;
    }
    const available = object.interactable && !busy(object);
    if (!available || !table.participating(color)) {
      return true;
    }
    const gesture = { color, flipped: true, delta: 0 };
    if (battle.stage !== 'revealed' && isSide(key)) {
      pressSide(play, battle, key, gesture);
    } else {
      act(play, battle, key, gesture);
    }
    return true;
  }

  function rotate(
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number,
    play: Play
  ) {
    const key = rail.key(object);
    if (!key || !play.battle) {
      return undefined;
    }
    const delta = shortestTurn(oldSpin, spin);
    if (table.participating(color)) {
      const flipped = flip !== oldFlip;
      if (flipped || Math.abs(delta) > 0.5) {
        act(play, play.battle, key, { color, flipped, delta });
      }
    }
    rail.home(object, key);
    return true;
  }

  function drop(object: GObject, play: Play, color: PlayerColor) {
    const battle = play.battle;
    if (!battle) {
      const point = beacon.drop(object, color);
      if (point) {
        mark(play, point, color);
        return true;
      }
      return undefined;
    }
    const key = rail.key(object);
    if (key) {
      rail.home(object, key);
      return true;
    }
    const seat = payments.battleSeat(object, color);
    if (seat === undefined) {
      return undefined;
    }
    const target = rail.hit(battle, object.getPosition());
    if (target) {
      claim(play, battle, target, { seat, color });
      payments.home(object, play, seat);
      return true;
    }
    return undefined;
  }

  function destroy(object: GObject, play: Play) {
    const color = tagOwner(object.getGMNotes(), 'dz:wheel:');
    if (color) {
      spice.refund(play, color);
    }
    if (play.battle) {
      rail.repair(object, play);
    } else if (object.getGMNotes() === 'dz:beacon' && beacon.lost(object)) {
      Wait.frames(() => {
        if (!play.battle && payments.inBattle(play)) {
          idle(play);
        }
      }, 1);
    }
  }

  return { rail, start, reconcile, toggleReady, press, rotate, drop, destroy };
}
