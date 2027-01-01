import { wrap } from './animation';
import { hasHolder } from './hands';
import * as motion from './motion';
import type { createPaymentLabel, PaymentPlay } from './paymentLabel';
import type { createSpiceSpot, SpiceTable, Spot } from './spiceSpot';
import { nearPlate, quantity } from './spiceSpot';
import { paymentMemo, recipient, sameGroup } from './spiceTags';

type Play = SpiceTable & PaymentPlay & { paymentSerial?: number };
type Transfer = { from: number; to: number; color: PlayerColor; moving?: GObject };
type Withdrawal = { source: GObject; indices: number[]; amount: number };
type Plan = Spot & { memo: string; name: string; rotation: VectorTuple };
type Confirm = (this: void, delivered: number, unsettled: boolean) => void;
type Receipt = { amount: number; confirm: Confirm };
type Batch = { expected: number; receipts: Receipt[] };
type Services = {
  spots: Pick<ReturnType<typeof createSpiceSpot>, 'changed' | 'loose' | 'move' | 'row'>;
  label: ReturnType<typeof createPaymentLabel>;
  table: {
    participating: (this: void, color: PlayerColor) => boolean;
    notify: (this: void, message: string, color: PlayerColor) => void;
  };
  deposit: (this: void, coins: GObject, purse: GObject, prepare: (this: void, coin: GObject) => void) => void;
};

function resetTags(coin: GObject) {
  for (const tag of coin.getTags()) {
    coin.removeTag(tag);
  }
}

function ensureTag(coin: GObject, tag: string) {
  if (!coin.hasTag(tag)) {
    coin.addTag(tag);
  }
}

/* A shortfall comes out of the oldest drop first. Never credit spice that was already on the plate. */
export function settleReceipts(batch: Batch, count: number, unsettled: boolean) {
  let missing = Math.max(0, batch.expected - count);
  for (const { amount, confirm } of batch.receipts) {
    const lost = Math.min(missing, amount);
    confirm(amount - lost, unsettled);
    missing -= lost;
  }
}

function movingOrHeld(piece: GObject) {
  return motion.busy(piece) || hasHolder(piece.held_by_color);
}

function free(piece: GObject) {
  return !piece.isDestroyed() && !piece.getLock() && !movingOrHeld(piece);
}

function recipientCase(seat: number) {
  let purse: GObject | undefined;
  for (const piece of getObjects()) {
    if (piece.getGMNotes() === `dz:purse:${seat}`) {
      if (purse || movingOrHeld(piece)) {
        return "Check the recipient's spice case. The spice is still on the table.";
      }
      purse = piece;
    }
  }
  return purse ?? "The recipient's spice case is missing.";
}

/* Native stacks change GUID as they form. Find every surviving tile by receipt. */
function landed(target: Plan) {
  const survivors: GObject[] = [];
  const piles: GObject[] = [];
  let count = 0;
  function countPile(piece: GObject) {
    survivors.push(piece);
    if (!motion.busy(piece) && !nearPlate(piece.getPosition(), target)) {
      return;
    }
    piles.push(piece);
    if (free(piece)) {
      count += quantity(piece);
    }
  }
  for (const piece of getObjects()) {
    if (piece.memo === target.memo && piece.getGMNotes() === 'dz:spice') {
      countPile(piece);
    }
  }
  return { survivors, piles, count };
}

export function createSpiceDelivery({ spots, label, table, deposit }: Services) {
  const pending: Partial<Record<string, Batch>> = {};

  function inTransit(coin: GObject) {
    return pending[coin.memo ?? ''] !== undefined;
  }

  /* Hand-labelled coins must stack with ordinary spice once inside the case. */
  function clear(coin: GObject) {
    spots.changed(coin);
    resetTags(coin);
    coin.memo = '';
    coin.setName('Spice');
    coin.setDescription('');
    coin.clearContextMenu();
  }

  function collect(coins: GObject, seat: number, color: PlayerColor) {
    if (!table.participating(color)) {
      return;
    }
    if (!free(coins) || inTransit(coins)) {
      return;
    }
    const purse = recipientCase(seat);
    if (typeof purse === 'string') {
      table.notify(purse, color);
      return;
    }
    clear(coins);
    deposit(coins, purse, clear);
  }

  function bind(piece: GObject) {
    if (piece.getGMNotes() !== 'dz:spice') {
      return;
    }
    const seat = recipient(piece);
    piece.use_snap_points = true;
    if (seat === undefined || piece.memo === undefined) {
      ensureTag(piece, spots.loose);
      return;
    }
    /* Older saves have a receipt but no native stacking tag. */
    ensureTag(piece, piece.memo);
    spots.changed(piece);
    const busy = inTransit(piece);
    motion.interactive(piece, !busy);
    if (busy) {
      return;
    }
    piece.clearContextMenu();
    piece.addContextMenuItem('Collect spice', (color) => {
      if (!piece.isDestroyed() && recipient(piece) === seat) {
        collect(piece, seat, color);
      }
    });
  }

  function withdrawn(coin: GObject) {
    /* The purse's leave event can arrive after draw stamps an outgoing tile. */
    if (coin.getGMNotes() === 'dz:spice' && !inTransit(coin)) {
      clear(coin);
      bind(coin);
    }
  }

  function accepts(pile: GObject, group: string) {
    return sameGroup(pile, group) && (inTransit(pile) || free(pile) || motion.busy(pile));
  }

  /* A matching payment wins over an empty plate, even while the first coin is moving. */
  function destination(row: Spot[], group: string) {
    let empty: Spot | undefined;
    for (const spot of row) {
      if (!spot.blocked) {
        if (!spot.pile) {
          empty ??= spot;
        } else if (accepts(spot.pile, group)) {
          return spot;
        }
      }
    }
    return empty;
  }

  function plan(play: Play, { from, to, color, moving }: Transfer): Plan | undefined {
    const group = label.group(play, from);
    const spot = destination(spots.row(play, to, getObjects(), moving), group);
    if (!spot) {
      table.notify(`Clear a space in front of ${label.faction(play, to)}'s shield first.`, color);
      return undefined;
    }
    let memo = spot.pile?.memo;
    if (memo === undefined) {
      play.paymentSerial = (play.paymentSerial ?? 0) + 1;
      memo = paymentMemo({ seat: to, index: spot.index, serial: play.paymentSerial, group });
    }
    const yaw = wrap(180 - ((to - 1) * 360) / play.count);
    return { ...spot, memo, name: label.name(play, from), rotation: [0, yaw, 0] };
  }

  function stamp(coin: GObject, target: Plan) {
    /* TTS stacks tiles with matching tags even when their memos differ. */
    spots.changed(coin);
    resetTags(coin);
    coin.memo = target.memo;
    coin.addTag(target.memo);
    coin.use_snap_points = true;
    coin.setName(target.name);
    coin.setDescription("Drop on the recipient's crest or spice case to collect.");
    coin.interactable = false;
    spots.changed(coin);
  }

  function verifyDelivery(target: Plan, current: Batch, memo: string) {
    let attempts = 0;
    function verify() {
      const { count, piles, survivors } = landed(target);
      attempts++;
      const unsettled = piles.length !== 1 || count !== current.expected;
      if (attempts < 120 && unsettled) {
        if (piles.length > 1 && count === current.expected) {
          piles[0].putObject(piles[1]);
        }
        Wait.frames(verify, 3);
        return;
      }
      pending[memo] = undefined;
      /* Even a tile knocked off the plate must be pickable after timeout. */
      for (const piece of survivors) {
        bind(piece);
      }
      settleReceipts(current, count, unsettled);
    }
    Wait.frames(verify, 4);
  }

  function watch(target: Plan, amount: number, confirm: Confirm) {
    const { memo } = target;
    const batch = pending[memo];
    if (batch) {
      batch.expected += amount;
      batch.receipts.push({ amount, confirm });
      return;
    }
    const current = { expected: target.count + amount, receipts: [{ amount, confirm }] };
    pending[memo] = current;
    if (target.pile) {
      motion.interactive(target.pile, false);
    }
    verifyDelivery(target, current, memo);
  }

  function move(coins: GObject, target: Plan, confirm: Confirm) {
    watch(target, quantity(coins), confirm);
    stamp(coins, target);
    spots.move(coins, target, 0.68 + 0.13 * target.count, target.rotation);
  }

  function draw({ source, indices, amount }: Withdrawal, target: Plan, confirm: Confirm) {
    let taken = 0;
    for (let i = amount; i > 0; i--) {
      const position: VectorTuple = [target.x, 0.65 + 0.13 * (target.count + i), target.z];
      const coin = source.takeObject({ index: indices[i - 1], smooth: false, rotation: target.rotation, position });
      if (!coin) {
        break;
      }
      stamp(coin, target);
      taken++;
    }
    watch(target, taken, confirm);
  }

  return { clear, collect, bind, withdrawn, plan, move, draw };
}
