import type { StarterSettings } from '../starterSettings';
import { wrap } from './animation';
import { hasHolder } from './hands';
import { busy } from './motion';
import { taggedSeat } from './ring';
import { nearPlate } from './spiceSpot';
import type { SpiceTable } from './spiceSpot';
import type { createTableKit } from './tableKit';
import { vector } from './vector';

type Point = { x: number; z: number };
type Services = Pick<ReturnType<typeof createTableKit>, 'pieces' | 'table' | 'seats' | 'delivery'>;
type Confirm = (this: void, delivered: number) => void;
export type BankSettings = Pick<StarterSettings, 'bankX' | 'bankZ' | 'bankRadius' | 'spiceSpawnMax'>;

const bankTag = 'dz:bank';
const spiceTag = 'dz:spice';
const scale = 0.75;
const height = 0.102;

function sizeBank(data: GObjectData) {
  data.Locked = true;
  data.Transform.scaleX = scale;
  data.Transform.scaleY = height;
  data.Transform.scaleZ = scale;
}

export function reserve(piece: GObject) {
  const tag = piece.getGMNotes();
  return tag === bankTag ? 0 : taggedSeat(tag, 'dz:purse:');
}

export function findCase(seat?: number, unique = false) {
  const tag = seat === undefined ? bankTag : 'dz:purse:' + seat;
  let match: GObject | undefined;
  for (const piece of getObjects()) {
    if (piece.getGMNotes() === tag) {
      if (!unique) {
        return piece;
      }
      if (match) {
        return undefined;
      }
      match = piece;
    }
  }
  return match;
}

/* The phase track may appear while the bank is still in the spawn queue. */
export function bankSpot(play: SpiceTable, position: VectorTuple) {
  const data = play.queue?.find((item) => item.GMNotes === bankTag);
  if (data) {
    sizeBank(data);
    data.Transform.posX = position[0];
    data.Transform.posY = position[1];
    data.Transform.posZ = position[2];
    return;
  }
  const bank = findCase();
  if (bank) {
    bank.setLock(true);
    bank.setScale(vector(scale, height, scale));
    bank.setPosition(position);
  }
}

/* Only move the two old stock banks. Keep the foot of a resized bank on the same surface. */
function restoreBank(bank: GObject, { bankX, bankZ, bankRadius }: BankSettings) {
  const p = bank.getPosition();
  const size = bank.getScale();
  const ratio = 18.5 / bankRadius;
  const move = nearPlate(p, { x: bankX * ratio, z: bankZ * ratio }, 0.01) || nearPlate(p, { x: 19.92, z: 4.5 }, 0.01);
  const resize = Math.abs(size.x - scale) + Math.abs(size.z - scale) + Math.abs(size.y - height) > 0.001;
  if (resize) {
    bank.setScale(vector(scale, height, scale));
  }
  if (move || resize) {
    bank.setPosition(vector(move ? bankX : p.x, p.y + (height - size.y) / 2, move ? bankZ : p.z));
  }
}

export function isSpice(piece: GObject) {
  if (piece.type !== 'Stack') {
    return piece.getGMNotes() === spiceTag;
  }
  const coins = (piece.getObjects() ?? []) as ObjectData[];
  return coins.length > 0 && coins.every((coin) => coin.gm_notes === spiceTag);
}

function canDeposit(piece: GObject) {
  return (piece.type === 'Tile' || piece.type === 'Custom_Tile' || piece.type === 'Stack') && isSpice(piece);
}

export function close(p: Point, q: Point, radius: number) {
  return (p.x - q.x) ** 2 + (p.z - q.z) ** 2 <= radius ** 2;
}

export function onBank(coin: GObject, bank: GObject, p: Point) {
  if (coin.isDestroyed() || coin.getLock() || busy(coin) || hasHolder(coin.held_by_color)) {
    return false;
  }
  return close(p, bank.getPosition(), bank.getScale().x) && canDeposit(coin);
}

/* TTS can peel off one coin, skip the drop event and leave the rest on top of the bank. */
function clearBank(bank: GObject) {
  if (bank.isDestroyed() || hasHolder(bank.held_by_color)) {
    return;
  }
  for (const coin of getObjects()) {
    if (coin.getGMNotes() === spiceTag || coin.type === 'Stack') {
      const p = coin.getPosition();
      if (p.y >= 0.5 && p.y < 3 && onBank(coin, bank, p)) {
        coin.destruct();
      }
    }
  }
}

/* Use the current bounds of the hidden zone. The entire stack must fit, including its top tile. */
function covered(zone: GObject | undefined, color: PlayerColor, spot: Point, top: number) {
  if (!zone) {
    return false;
  }
  const data = zone.getData();
  if (data.Name !== 'FogOfWarTrigger' || data.FogColor !== color || data.FogReverseHiding) {
    return false;
  }
  const p = zone.getPosition();
  const size = zone.getScale();
  const angle = zone.getRotation().y * (Math.PI / 180);
  const x = spot.x - p.x;
  const z = spot.z - p.z;
  return (
    Math.abs(x * Math.cos(angle) - z * Math.sin(angle)) + 0.4 <= size.x / 2 &&
    Math.abs(x * Math.sin(angle) + z * Math.cos(angle)) + 0.4 <= size.z / 2 &&
    p.y - size.y / 2 <= 0.55 &&
    p.y + size.y / 2 >= top
  );
}

export function bankDrawSpot(p: Point, outer: number) {
  const radius = Math.sqrt(p.x ** 2 + p.z ** 2);
  if (radius >= outer + 0.4) {
    const step = 1.74 / radius;
    return { x: p.x - step * p.z, z: p.z + step * p.x };
  }
  return undefined;
}

export function createPaymentCases({ pieces, table, seats, delivery }: Services, settings: BankSettings) {
  const { spiceSpawnMax } = settings;

  function bankData(front: string) {
    const bank = pieces.bag('Spice bank', [pieces.spice(front)], '#d59b40');
    bank.Name = 'Custom_Model_Infinite_Bag';
    const mesh: { TypeIndex: number } = bank.CustomMesh;
    mesh.TypeIndex = 7;
    delete bank.Bag;
    bank.GMNotes = bankTag;
    sizeBank(bank);
    return bank;
  }

  /* An infinite bag consumes anything that lands in it. */
  function accept(bag: GObject, piece: GObject) {
    if (reserve(bag) === undefined) {
      return true;
    }
    if (!canDeposit(piece)) {
      return false;
    }
    delivery.clear(piece);
    return true;
  }

  function enter(bag: GObject, coins: GObject) {
    if (reserve(bag) === undefined) {
      return;
    }
    if (bag.type === 'Infinite') {
      if (bag.getGMNotes() === bankTag && coins.getGMNotes() === spiceTag) {
        Wait.frames(() => clearBank(bag), 2);
      }
      return;
    }
    if (coins.getGMNotes() !== spiceTag || coins.getQuantity() < 2) {
      return;
    }
    /* A case counts a dropped stack as one item. Draw it back out to deposit each tile separately. */
    const guid = coins.getGUID();
    Wait.frames(() => {
      if (!bag.isDestroyed() && (bag.getObjects() as ObjectData[]).some((piece) => piece.guid === guid)) {
        const p = bag.getPosition();
        bag.takeObject({
          guid,
          position: vector(p.x, p.y + 1, p.z),
          smooth: false,
          callback_function: (stack) => pieces.deposit(stack, bag, delivery.clear),
        });
      }
    }, 1);
  }

  /* An absent index draws a copy of the infinite bank's template. Older banks have finite stock. */
  function selectSpice(source: GObject, amount: number, color: PlayerColor): number[] | undefined {
    if (source.type === 'Infinite') {
      return source.getGMNotes() === bankTag ? [] : undefined;
    }
    const selected = pieces.looseTiles(source, spiceTag);
    if (selected.length >= amount) {
      return selected;
    }
    table.notify("There isn't enough loose spice in that case.", color);
    return undefined;
  }

  function depositCoin(source: GObject, destination: GObject, coin: GObject) {
    delivery.clear(coin);
    if (coin.getQuantity() <= 1 && !destination.isDestroyed() && destination.putObject(coin)) {
      return true;
    }
    if (!source.isDestroyed()) {
      source.putObject(coin);
    }
    return false;
  }

  function withdraw(source: GObject, amount: number, color: PlayerColor, destination: GObject, confirm?: Confirm) {
    const p = destination.getPosition();
    const selected = selectSpice(source, amount, color);
    if (!selected) {
      return false;
    }
    let remaining = amount;
    let delivered = 0;
    function finish(count: number) {
      remaining -= count;
      if (remaining > 0) {
        return;
      }
      if (confirm) {
        confirm(delivered);
      } else if (delivered !== amount) {
        table.notify(`The case received ${delivered} of ${amount} spice.`, color);
      }
    }
    function receive(coin?: GObject) {
      if (remaining <= 0) {
        return;
      }
      if (coin && !coin.isDestroyed() && depositCoin(source, destination, coin)) {
        delivered++;
      }
      finish(1);
    }
    for (let i = amount; i > 0; i--) {
      const coin = source.takeObject({
        index: selected[i - 1],
        smooth: false,
        callback_function: receive,
        position: vector(p.x, p.y + 0.75 + 0.13 * i, p.z),
      });
      if (!coin) {
        finish(i);
        break;
      }
    }
    /* Report partial transfers once. A late callback must leave manually settled coins alone. */
    if (remaining > 0) {
      Wait.time(() => {
        if (remaining > 0) {
          finish(remaining);
        }
      }, 10);
    }
    return true;
  }

  function charity(seat: number, amount: number, color: PlayerColor) {
    const bank = findCase();
    const purse = findCase(seat, true);
    if (!bank || !purse) {
      table.notify("Check the spice bank and the faction's spice case.", color);
      return;
    }
    withdraw(bank, amount, color, purse);
  }

  function bank(seat: number, amount: number, confirm: Confirm) {
    const target = findCase();
    const purse = findCase(seat);
    const color = seats()[seat - 1];
    if (!target || !purse || hasHolder(target.held_by_color) || hasHolder(purse.held_by_color)) {
      table.notify('Put the bank and your spice case on the table first.', color);
      return false;
    }
    return withdraw(purse, amount, color, target, confirm);
  }

  function drawSpot(source: GObject, seat: number, color: PlayerColor, count: number, top: number) {
    if (seat === 0) {
      const spot = bankDrawSpot(source.getPosition(), table.ring.outer);
      if (!spot || table.privateZone(source)) {
        table.notify('Put the bank outside the board in the public area.', color);
        return undefined;
      }
      return { spot, yaw: 180 };
    }
    const spot = table.station(count, seat, table.caseX + 1.4, table.leaderRail);
    const yaw = wrap(180 - ((seat - 1) * 360) / count);
    if (!covered(table.privateZone(source), color, spot, top)) {
      table.notify('Check that your hidden zone covers the case and the space beside it.', color);
      return undefined;
    }
    return { spot, yaw };
  }

  function drawStack(source: GObject, color: PlayerColor, amount: number, spot: Point, yaw: number, spacing: number) {
    if (getObjects().some((piece) => nearPlate(piece.getPosition(), spot, 0.95))) {
      table.notify('Clear the space beside the spice case first.', color);
      return;
    }
    const indices = selectSpice(source, amount, color);
    if (!indices) {
      return;
    }
    for (let i = 1; i <= amount; i++) {
      const tile = source.takeObject({
        index: indices[amount - i],
        smooth: false,
        rotation: vector(0, yaw, 0),
        position: vector(spot.x, 0.65 + spacing * i, spot.z),
      });
      if (!tile) {
        table.notify('Check the stack. The case changed during the draw.', color);
        return;
      }
      /* Older saves shrank the personal supply on crowded tables. */
      if (Math.abs(tile.getScale().x - 0.4) > 0.001) {
        tile.setScale(vector(0.4, 1, 0.4));
      }
    }
  }

  function takeStack(source: GObject, seat: number, actor: PlayerColor, requested: number, play: SpiceTable) {
    if (play.queue || busy(source) || !table.participating(actor)) {
      return;
    }
    /* A helper can draw behind a shield. Only its owner sees case feedback. */
    const color = seat === 0 ? actor : seats()[seat - 1];
    if (!color) {
      return;
    }
    if (hasHolder(source.held_by_color)) {
      table.notify('Put the spice case down first.', color);
      return;
    }
    const amount = requested === 0 ? 10 : requested;
    const limit = seat === 0 ? spiceSpawnMax : 99;
    if (amount < 1 || amount > limit || amount % 1 !== 0) {
      table.notify(`Type an amount from 1 to ${limit}.`, color);
      return;
    }
    const spacing = Math.min(0.13, 10 / amount);
    const target = drawSpot(source, seat, color, play.count, 0.7 + amount * spacing);
    if (target) {
      drawStack(source, color, amount, target.spot, target.yaw, spacing);
    }
  }

  function bind(piece: GObject, take: (this: void, color: PlayerColor, amount: number) => void) {
    const seat = reserve(piece);
    if (seat === undefined) {
      return;
    }
    if (seat === 0) {
      restoreBank(piece, settings);
    }
    const hint =
      seat === 0 ? `Type 1 to ${spiceSpawnMax} to take a stack.` : 'Type an amount to take a stack behind your shield.';
    piece.setDescription(hint + ' Type 0 for 10. Drag for one. Drop spice here to return it.');
    piece.clearContextMenu();
    for (const amount of [1, 2, 5, 10]) {
      piece.addContextMenuItem(`Take ${amount} spice`, (color) => {
        if (!piece.isDestroyed()) {
          take(color, amount);
        }
      });
    }
  }

  return { bankData, bank, charity, accept, enter, selectSpice, withdraw, takeStack, bind };
}
