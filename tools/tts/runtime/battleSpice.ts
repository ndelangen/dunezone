import { letters, usesOnly } from '../../../src/shared/ascii';
import { highestSpend } from '../../../src/shared/play/battleDialing';
import { choices } from './dialing';
import { edit as editDial, numbered } from './forceDial';
import type { Binding } from './forceDial';
import { hasHolder, isSeatColor, seatOf, tagOwner } from './hands';
import { below, find } from './motion';
import type { createPlanPieces } from './planPieces';
import { quantity } from './spiceSpot';
import type { createTableKit } from './tableKit';
import type { Dial, WheelPlay as Play } from './wheelState';

const prefix = 'dz:battle-spice:';
const spice = 'dz:spice';
type Reserved = Partial<Record<string, GObject[]>>;
type DialEdit = {
  binding: Binding;
  old: Dial;
  index: number;
  amount?: number;
  step?: number;
  flip?: boolean;
};

function tagged(tag: string) {
  return getObjects().find((piece) => piece.getGMNotes() === tag);
}

function unheld(object?: GObject) {
  if (object && !hasHolder(object.held_by_color)) {
    return object;
  }
  return undefined;
}

function readyCoin(coin: GObject) {
  if (coin.spawning || hasHolder(coin.held_by_color)) {
    return false;
  }
  return coin.getLock() && coin.getQuantity() <= 1;
}

function canDeposit(list: GObject[], cost: number) {
  const bank = tagged('dz:bank');
  if (list.length !== cost || !unheld(bank)) {
    return false;
  }
  return list.every((coin) => readyCoin(coin));
}

function needsReservation(dial?: Dial) {
  if (!dial) {
    return false;
  }
  return !dial.revealed && !dial.returned;
}

export function createBattleSpice(
  { seats, table, pieces }: Pick<ReturnType<typeof createTableKit>, 'seats' | 'table' | 'pieces'>,
  planPieces: Pick<ReturnType<typeof createPlanPieces>, 'list'>
) {
  let reserved: Reserved = {};

  function notify(owner: string, message: string) {
    if (isSeatColor(owner)) {
      table.notify(message, owner);
    }
  }

  function purse(owner: string) {
    const seat = seatOf(seats(), owner);
    return seat === undefined ? undefined : tagged('dz:purse:' + seat);
  }

  /* A missing or held stack counts as zero. Only a plan with no stacks can draw from a case. */
  function looseSpice(play: Play, owner: string) {
    let total: number | undefined;
    for (const item of planPieces.list(play, owner)) {
      if (item.kind === 'spice') {
        const stack = unheld(find(item.guid));
        if (!stack || stack.getGMNotes() !== spice) {
          return 0;
        }
        total = (total ?? 0) + quantity(stack);
      }
    }
    return total;
  }

  function hide(coin: GObject, owner: string) {
    coin.setGMNotes(prefix + owner);
    coin.setLock(true);
    coin.interactable = false;
    table.onlyFor(coin);
  }

  function coins(owner: string) {
    reserved[owner] ??= [];
    const list = reserved[owner];
    for (let i = list.length - 1; i >= 0; i--) {
      const coin = list[i];
      if (coin.isDestroyed() || coin.getGMNotes() !== prefix + owner) {
        list.splice(i, 1);
      }
    }
    return list;
  }

  function deposit(coin: GObject, owner: string, bag?: GObject) {
    if (!bag || bag.isDestroyed()) {
      return false;
    }
    coin.setGMNotes(spice);
    coin.setLock(false);
    coin.interactable = true;
    coin.setInvisibleTo([]);
    if (!bag.putObject(coin)) {
      hide(coin, owner);
      return false;
    }
    return true;
  }

  /* A bag can only accept a tile once it finishes spawning. A new edit can reuse it meanwhile. */
  function reduce(owner: string, target: number) {
    const list = coins(owner);
    if (list.length <= target) {
      return;
    }
    const bag = purse(owner);
    function finish() {
      if (reserved[owner] !== list) {
        return;
      }
      while (list.length > target) {
        const coin = list.at(-1)!;
        if (coin.spawning) {
          Wait.frames(finish, 1);
          return;
        }
        if (!deposit(coin, owner, bag)) {
          notify(owner, 'Check your spice case before changing your plan.');
          return;
        }
        list.pop();
      }
    }
    finish();
  }

  function adjust(owner: string, amount: number) {
    const list = [...coins(owner)];
    reserved[owner] = list;
    const previous = list.length;
    if (previous >= amount) {
      reduce(owner, amount);
      return true;
    }
    const bag = unheld(purse(owner));
    if (!bag) {
      return false;
    }
    const indices = pieces.looseTiles(bag, spice);
    if (indices.length < amount - previous) {
      return false;
    }
    for (let i = 0; i < amount - previous; i++) {
      const coin = bag.takeObject({ index: indices[indices.length - 1 - i], smooth: false, position: below });
      if (!coin) {
        reduce(owner, previous);
        return false;
      }
      hide(coin, owner);
      list.push(coin);
    }
    return true;
  }

  function refund(play: Play, owner: string) {
    if (coins(owner).length === 0) {
      return;
    }
    adjust(owner, 0);
    const dial = play.wheels?.[owner];
    if (dial) {
      dial.returned = true;
    }
  }

  function fund(play: Play, owner: string, dial?: Dial) {
    const amount = dial?.spice ?? 0;
    const loose = looseSpice(play, owner);
    if (loose !== undefined && amount > loose) {
      notify(owner, 'Add more loose spice to the wheel or dial less spice.');
      return false;
    }
    if (!adjust(owner, loose === undefined ? amount : 0)) {
      notify(owner, 'You need more spice in your case for that plan.');
      return false;
    }
    if (dial) {
      delete dial.returned;
    }
    return true;
  }

  function available(play: Play, owner: string) {
    const loose = looseSpice(play, owner);
    if (loose !== undefined) {
      return loose;
    }
    const bag = purse(owner);
    return coins(owner).length + (bag ? pieces.looseTiles(bag, spice).length : 0);
  }

  function edit(
    play: Play,
    owner: string,
    { binding, old, index, amount, step, flip }: DialEdit
  ): LuaMultiReturn<[Dial] | [undefined, string?]> {
    if (index === 0 && amount !== undefined) {
      const limit = available(play, owner);
      if (amount > limit) {
        amount = highestSpend(choices(binding.mode, binding.faces, numbered(old.counts ?? [])), limit);
        notify(owner, 'You can spend up to ' + amount + ' spice on this plan.');
      }
    }
    const [dial, error] = editDial(binding, old, index, amount, step, flip);
    if (!dial) {
      return $multi(undefined, error);
    }
    if (fund(play, owner, dial)) {
      return $multi(dial);
    }
    return $multi(undefined);
  }

  /* A tile can be saved before it receives a GUID. Rebuild reservations from the owner tags. */
  function collectReservations() {
    const wheels: Record<string, boolean> = {};
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes() ?? '';
      const wheel = tagOwner(tag, 'dz:wheel:');
      if (wheel) {
        wheels[wheel] = true;
      }
      const owner = tag.startsWith(prefix) ? tag.slice(prefix.length) : '';
      if (usesOnly(owner, letters)) {
        hide(piece, owner);
        reserved[owner] ??= [];
        reserved[owner].push(piece);
      }
    }
    return wheels;
  }

  function start(play: Play) {
    reserved = {};
    const wheels = collectReservations();
    for (const owner in reserved) {
      const dial = play.wheels?.[owner];
      if (!wheels[owner] || !needsReservation(dial)) {
        adjust(owner, 0);
      }
    }
  }

  function lowerSpend(play: Play, owner: string, dial: Dial) {
    const binding = play.dials?.[owner];
    if (!binding) {
      return undefined;
    }
    if (binding.mode !== 'advanced' && binding.mode !== 'gf92') {
      return undefined;
    }
    const [changed] = edit(play, owner, { binding, old: dial, index: 0, amount: dial.spice });
    if (changed) {
      changed.pledge = dial.pledge;
    }
    return changed;
  }

  function restore(play: Play, owner: string, dial: Dial, hidden: boolean) {
    if (!needsReservation(dial)) {
      return dial;
    }
    if (dial.opening || dial.seal) {
      return dial;
    }
    if (!hidden && coins(owner).length === 0) {
      return dial;
    }
    if (fund(play, owner, dial)) {
      return dial;
    }
    const changed = lowerSpend(play, owner, dial);
    if (changed) {
      return changed;
    }
    adjust(owner, 0);
    notify(owner, 'Reset your battle plan. Your case could not cover its cost.');
    return undefined;
  }

  function valid(play: Play, owner: string, dial: Dial) {
    const cost = dial.spice ?? 0;
    if (cost === 0) {
      return true;
    }
    const loose = looseSpice(play, owner);
    if (loose !== undefined) {
      return loose >= cost;
    }
    const list = coins(owner);
    const openingAtTable = dial.opening && !dial.opening.home;
    if (openingAtTable && list.length === 0) {
      return true;
    }
    return canDeposit(list, cost);
  }

  function depositReserved(owner: string, list: GObject[]) {
    const bank = tagged('dz:bank');
    let paid = 0;
    for (let i = list.length - 1; i >= 0; i--) {
      if (deposit(list[i], owner, bank)) {
        list.splice(i, 1);
        paid++;
      }
    }
    reduce(owner, 0);
    return paid;
  }

  /* Record exactly what the bank took so a later crest action cannot charge twice. */
  function pay(play: Play, owner: string, dial: Dial, wheel: GObject) {
    const list = coins(owner);
    if (list.length === 0) {
      return false;
    }
    const cost = dial.spice ?? 0;
    if (cost === 0 || looseSpice(play, owner) !== undefined) {
      adjust(owner, 0);
      return false;
    }
    const paid = depositReserved(owner, list);
    dial.payment = { wheel: wheel.getGUID(), step: play.phaseStep, status: paid === dial.spice ? 'paid' : 'check' };
    if (paid !== dial.spice) {
      printToAll(owner + ' paid ' + paid + ' of ' + dial.spice + ' spice. Check the balance by hand.');
    }
    return true;
  }

  return { refund, fund, edit, start, restore, valid, pay };
}
