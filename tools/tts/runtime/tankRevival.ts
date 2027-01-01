import { home } from './motion';
import { quantity } from './spiceSpot';
import { held, identity, inside, matching, revival, selectTroop, tracking, valid } from './tankPieces';
import type { Bay, Group, Play, Services, Session, Troop } from './tankPieces';
import { clearPlate, hasPlate, troopType } from './tankReserves';
import type { createReserves } from './tankReserves';
import { vector } from './vector';

type Callback = (this: void, moved: number) => void;
type Result = LuaMultiReturn<[true] | [undefined, string]>;
type Request = {
  play: Play;
  bay: Bay;
  seat: number;
  kind: string;
  piles: GObject[];
  allowance: number;
  callback: Callback;
  color?: PlayerColor;
};
type Events = {
  layout: (this: void, play: Play) => void;
  occupants: (this: void, play: Play) => Record<number, Group>;
};

const wait = 'Let the troops settle first.';
const empty = 'There are no troops to revive in the tanks.';

function chooseStack(target: GObject, seat: number, group: Group, bay: Bay, allowance: number) {
  const [owner, kind] = identity(target);
  if (owner !== seat) {
    return 'Choose a stack from the same faction in the Tanks.';
  }
  if (!group.troops[kind]?.includes(target)) {
    return 'Choose an available troop stack in the tanks.';
  }
  const available = quantity(target);
  if (allowance > available) {
    const amount = available === 1 ? '1 troop' : available + ' troops';
    return 'This stack has ' + amount + '. Type a smaller count or use the revival tile for the whole type.';
  }
  bay.row.selected = kind;
  return undefined;
}

export function createRevival(
  { vats, table, occupant }: Services,
  session: Session,
  reserves: ReturnType<typeof createReserves>,
  gold: ColorInput,
  { layout, occupants }: Events
) {
  function troopSeat(piece: GObject) {
    const [seat, kind] = identity(piece);
    const bay = seat === undefined ? undefined : session.bays[seat];
    if (bay && kind !== undefined && kind !== 'leader' && inside(vats, piece) && valid(piece, bay.row, kind)) {
      return seat;
    }
    return undefined;
  }

  function cycle(play: Play, seat: number, change: number, color: PlayerColor) {
    const bay = session.bays[seat];
    if (!bay || !tracking(session, play)) {
      return;
    }
    const group = occupants(play)[seat];
    if (bay.busy || group.moving) {
      table.notify(wait, color);
      return;
    }
    const { row } = bay;
    const prior = row.selected === undefined ? undefined : group.troops[row.selected];
    const piles = selectTroop(row, group, change);
    if (!piles) {
      table.notify(empty, color);
      return;
    }
    if (prior && prior !== piles) {
      for (const pile of prior) {
        pile.highlightOff();
      }
    }
    for (const pile of piles) {
      pile.highlightOn(gold, 2);
    }
    const troop = row.troops?.[Number(row.selected) - 1];
    table.notify(troop?.name ?? 'Troop', color);
  }

  function available(piece: GObject, seat: number, kind: string) {
    return (
      !held(piece) &&
      !piece.getLock() &&
      inside(vats, piece) &&
      matching(piece, seat, kind) &&
      !table.inHandOrHidden(piece)
    );
  }

  function deposit(piece: GObject, id: string, bag: GObject, { play, seat, bay }: Request) {
    if (bag.isDestroyed() || held(bag) || table.inHandOrHidden(bag)) {
      return false;
    }
    reserves.prepare(piece, play, seat);
    const before = bag.getQuantity();
    /* Native putObject can fire onObjectEnterContainer immediately.
       Exempt only this tile. */
    bay.returning = id;
    const deposited = bag.putObject(piece);
    bay.returning = undefined;
    if (!deposited && !piece.isDestroyed() && bag.getQuantity() <= before) {
      return false;
    }
    bag.highlightOn(gold, 1);
    return true;
  }

  function startTransfer(request: Request, troop?: Troop, bag?: GObject) {
    const { play, bay, seat, kind, callback, color } = request;
    const step = play.phaseStep;
    const player = color && occupant(color);
    let moved = 0;
    let pending = 1;
    bay.busy = true;

    function finish() {
      pending--;
      if (pending > 0) {
        return;
      }
      bay.busy = undefined;
      layout(play);
      callback(moved);
    }

    function send(piece: GObject) {
      if (piece.isDestroyed() || !available(piece, seat, kind)) {
        return undefined;
      }
      const count = quantity(piece);
      const id = piece.getGUID();
      if (troop && hasPlate(troop)) {
        if (!reserves.toPlate(piece, play, seat, kind, troop, color)) {
          return undefined;
        }
      } else if (bag) {
        if (!deposit(piece, id, bag, request)) {
          return undefined;
        }
      } else {
        reserves.prepare(piece, play, seat);
        home(piece, troop?.home);
      }
      session.sources[id] = undefined;
      moved += count;
      return true;
    }

    function splitPile(pile: GObject, count: number, take: number) {
      const original = pile.getGUID();
      const p = pile.getPosition();
      function split(tile: GObject) {
        if (session.bays[seat] !== bay) {
          return;
        }
        if (tile.isDestroyed() || tile.getQuantity() > 1) {
          finish();
          return;
        }
        if (
          play.phaseStep !== step ||
          play.battle ||
          !revival(session, play) ||
          (color && player !== occupant(color)) ||
          !send(tile)
        ) {
          /* A blocked delivery can go back on its pile while both pieces are still in the tanks. */
          const rest = getObjectFromGUID(original);
          if (rest && rest !== tile && available(tile, seat, kind) && available(rest, seat, kind)) {
            rest.putObject(tile);
          }
        }
        finish();
      }

      for (let i = 1; i <= Math.min(take, count - 1); i++) {
        pending++;
        const tile = pile.takeObject({
          position: vector(p.x, p.y + 1 + (count + i) * 0.13, p.z),
          smooth: false,
          callback_function: split,
        });
        if (!tile) {
          pending--;
          break;
        }
      }
      /* Older bags hold singles.
         Keep the claim pending until TTS replaces the last tile's handle. */
      if (take === count) {
        pending++;
        Wait.frames(() => {
          const last = getObjectFromGUID(original);
          if (last) {
            split(last);
          } else {
            finish();
          }
        }, 2);
      }
    }

    return { send, splitPile, finish };
  }

  function destination({ play, seat, kind }: Request) {
    const { troop } = troopType(play, seat, kind);
    let bag: GObject | undefined;
    if (troop?.width !== undefined) {
      if (!hasPlate(troop) || !reserves.stock(seat, kind, troop)) {
        return clearPlate;
      }
    } else {
      const tag = 'dz:reserve:' + seat + ':' + kind;
      bag = getObjects().find((item) => item.getGMNotes() === tag);
      if ((!bag && !troop?.home) || (bag && (held(bag) || table.inHandOrHidden(bag)))) {
        return 'Set the reserve bag down first, or move these troops by hand.';
      }
    }

    return { troop, bag };
  }

  function transfer(request: Request): Result {
    const target = destination(request);
    if (typeof target === 'string') {
      return $multi(undefined, target);
    }
    const { send, splitPile, finish } = startTransfer(request, target.troop, target.bag);
    let remaining = request.allowance;
    for (const pile of request.piles) {
      if (remaining <= 0) {
        break;
      }
      const count = quantity(pile);
      const take = Math.min(count, remaining);
      if (take === count && (!target.bag || count === 1)) {
        if (!send(pile)) {
          break;
        }
      } else {
        splitPile(pile, count, take);
      }
      remaining -= take;
    }
    finish();
    return $multi(true);
  }

  /* The medal, a typed count and a single paid revival all draw real troops. */
  function free(
    play: Play,
    seat: number,
    allowance: number,
    callback: Callback,
    color?: PlayerColor,
    target?: GObject
  ): Result {
    const bay = session.bays[seat];
    if (play.battle || !revival(session, play) || !bay) {
      return $multi(undefined, 'Wait for the revival phase.');
    }
    if (bay.busy) {
      return $multi(undefined, 'Finish the current revival first.');
    }
    const group = occupants(play)[seat];
    if (group.moving) {
      return $multi(undefined, wait);
    }
    if (target) {
      const problem = chooseStack(target, seat, group, bay, allowance);
      if (problem) {
        return $multi(undefined, problem);
      }
    }
    const selected = bay.row.selected;
    if (selected !== undefined && !group.troops[selected] && group.kinds.length > 0) {
      return $multi(undefined, 'Turn the revival tile to choose an available troop type or type a count on a stack.');
    }
    const piles = target ? [target] : selectTroop(bay.row, group, 0);
    const kind = bay.row.selected;
    if (!piles || kind === undefined) {
      return $multi(undefined, empty);
    }
    return transfer({ play, bay, seat, kind, piles, allowance, callback, color });
  }

  return { troopSeat, cycle, free };
}
