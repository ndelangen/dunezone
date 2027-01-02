import { shortestTurn, wrap } from './animation';
import { slotTag } from './layout';
import * as motion from './motion';
import { nearPlate, quantity } from './spiceSpot';
import { destination, held, identity, matching, troopSize } from './tankPieces';
import type { Play, Row, Services, Troop } from './tankPieces';
import { vector } from './vector';

type Point = { x: number; z: number };
type Supply = { count: number; piles: GObject[]; incoming?: boolean };
type Plate = Troop & { width: number; home: VectorTuple };
type Stop = (this: void, message: string) => true;

const reserve = 'dz:reserve:';
const planet = 'dz:planet:';
const countHint = 'Type a troop count from 1 to 99.';
export const clearPlate = 'Clear the reserve spot and unlock the stack first.';

export function troopType(play: Play, seat: number, kind: string) {
  const row = play.tanks?.find((item) => item.seat === seat && item.troops !== undefined);
  return { row, troop: row?.troops?.[Number(kind) - 1] };
}

export function hasPlate(troop: Troop): troop is Plate {
  return troop.width !== undefined && troop.home !== undefined;
}

function rotation(play: Play, seat: number) {
  return vector(0, wrap(180 - ((seat - 1) * 360) / play.count), 0);
}

function onPlate(piece: GObject, home: VectorTuple, width: number) {
  const p = destination(piece);
  return p.x !== undefined && p.z !== undefined && nearPlate(p, { x: home[0], z: home[2] }, 0.5 * width);
}

function validCount(amount: number) {
  return amount >= 1 && amount <= 99 && amount % 1 === 0;
}

export function createReserves({ table, seats, planPieces, leaders, pieces }: Services, gold: ColorInput) {
  /* The placement guide includes only troops still in their reserve positions. */
  function atHome(play: Play, piece: GObject, seat: number) {
    const [index, kind] = identity(piece);
    if (index !== seat || kind === 'leader' || held(piece)) {
      return false;
    }
    const { troop } = troopType(play, seat, kind);
    return !!troop?.home && onPlate(piece, troop.home, troop.width ?? table.scale(play.count));
  }

  /* Native flips, splits and merges may finish after the event.
     Correct the heading without changing faces. */
  function orient(piece: GObject, play?: Play) {
    if (!play || play.queue || piece.isDestroyed()) {
      return;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || !seats()[seat - 1]) {
      return;
    }
    const settle = (left: number) => {
      if (piece.isDestroyed() || held(piece) || motion.busy(piece) || piece.getLock()) {
        return;
      }
      const [owner] = planPieces.owner(play, piece);
      if (owner !== undefined) {
        return;
      }
      if (left > 0 && (piece.spawning || piece.resting === false)) {
        Wait.frames(() => settle(left - 1), 3);
        return;
      }
      if (kind === 'leader') {
        leaders.orient(piece);
        return;
      }
      const yaw = atHome(play, piece, seat) ? rotation(play, seat)[1] : 180;
      if (Math.abs(shortestTurn(yaw, piece.getRotation().y)) > 0.1) {
        motion.home(piece, undefined, [0, yaw, piece.is_face_down ? 180 : 0]);
      }
    };
    Wait.frames(() => settle(30), 3);
  }

  function prepare(piece: GObject, play: Play, seat: number) {
    troopSize(piece, table.scale(play.count));
    piece.setRotation(rotation(play, seat));
  }

  /* Saves made before plates had a loose sample beside a finite case. */
  function sampleSpot(bag: GObject, play: Play, seat: number, scale: number) {
    const a = ((seat - 1) * 2 * Math.PI) / play.count;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const p = bag.getPosition();
    const across = (p.x * c + p.z * s) / scale - 1.4;
    const depth = (p.z * c - p.x * s + table.radius(play.count)) / scale;
    if (Math.abs(across) <= 8 && depth >= 6.4 && depth <= 8.7) {
      return vector(p.x - 1.4 * scale * c, 1, p.z - 1.4 * scale * s);
    }
    return undefined;
  }

  /* An empty spot returns undefined.
     A blocked spot returns false so a draw cannot cover another piece. */
  function caseSample(spot: VectorTuple, scale: number, tag: string): GObject | false | undefined {
    let sample: GObject | undefined;
    for (const other of getObjects()) {
      const p = other.getPosition();
      const distance = (p.x - spot[0]) ** 2 + (p.z - spot[2]) ** 2;
      const nearby = distance < (1.05 * scale) ** 2;
      if (nearby && !slotTag(other.getGMNotes(), planet)) {
        if (
          sample ||
          distance > (0.5 * scale) ** 2 ||
          other.getGMNotes() !== tag ||
          held(other) ||
          other.getLock() ||
          table.inHandOrHidden(other) ||
          other.getQuantity() > 1
        ) {
          return false;
        }
        sample = other;
      }
    }
    return sample;
  }

  /* The sample counts toward the request.
     Typing six next to one sample withdraws five. */
  function drawFromCase(
    bag: GObject,
    play: Play,
    seat: number,
    troop: Troop | undefined,
    tag: string,
    amount: number,
    stop: Stop
  ) {
    if (!validCount(amount)) {
      return stop(countHint);
    }
    if (held(bag)) {
      return stop('Set the troop case down first.');
    }
    const scale = table.scale(play.count);
    const spot = troop && (troop.home ?? sampleSpot(bag, play, seat, scale));
    if (!spot) {
      return stop("Set the case on the faction's public strip with room on its left.");
    }
    const sample = caseSample(spot, scale, tag);
    if (sample === false) {
      return stop('Clear the troop spot beside this case first.');
    }
    const needed = amount - (sample ? 1 : 0);
    const indices = pieces.looseTiles(bag, tag);
    if (indices.length < needed) {
      return stop("There aren't enough loose troops in this case.");
    }
    if (sample) {
      prepare(sample, play, seat);
      sample.setPosition(vector(spot[0], 0.6, spot[2]));
      sample.highlightOn(gold, 1);
    }
    for (let i = 1; i <= needed; i++) {
      const tile = bag.takeObject({
        index: indices[indices.length - i],
        smooth: false,
        rotation: rotation(play, seat),
        position: vector(spot[0], 0.65 + 0.13 * i, spot[2]),
      });
      if (!tile) {
        return stop('The case changed. Check the stack before drawing again.');
      }
    }
    return true;
  }

  /* A mid-flight save can leave separate piles on a plate.
     Count each one, including incoming flights. */
  function stock(seat: number, kind: string, troop: Plate, except?: GObject) {
    const plate = reserve + seat + ':' + kind;
    const result: Supply = { count: 0, piles: [] };
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      if (piece !== except && tag !== plate && !slotTag(tag, planet) && onPlate(piece, troop.home, troop.width)) {
        if (held(piece) || !matching(piece, seat, kind) || table.inHandOrHidden(piece)) {
          return undefined;
        }
        if (motion.busy(piece)) {
          result.incoming = true;
        } else if (piece.getLock()) {
          return undefined;
        } else {
          result.piles.push(piece);
        }
        result.count += quantity(piece);
      }
    }
    return result;
  }

  /* Fill the public strip from the reserves toward the left edge.
     Older saves keep their single spot. */
  function shipmentSpots(play: Play, seat: number, troop: Plate, row: Row, scale: number) {
    const candidates: Point[] = [];
    if (row.centered) {
      for (const x of [-3.44, -4.75, -6.06, -7.37]) {
        candidates.push(table.station(play.count, seat, x, table.shipmentDepth));
      }
    } else if ((row.troops?.length ?? 0) > 3) {
      candidates.push(table.station(play.count, seat, -7.5, 7.6));
    } else {
      const a = ((seat - 1) * 2 * Math.PI) / play.count;
      const d = 1.4 * scale;
      candidates.push({ x: troop.home[0] - d * Math.cos(a), z: troop.home[2] - d * Math.sin(a) });
    }
    return candidates;
  }

  function shipmentGap(row: Row, piece: GObject, tag: string, scale: number) {
    if (row.centered && (tag.startsWith(reserve) || tag.startsWith('dz:troop:'))) {
      return 0.55 * scale + piece.getScale().x;
    }
    return 1.05 * scale;
  }

  function shipment(play: Play, seat: number, troop: Plate, row: Row) {
    const scale = table.scale(play.count);
    const candidates = shipmentSpots(play, seat, troop, row, scale);
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      if (!slotTag(tag, planet)) {
        const p = destination(piece);
        const gap = shipmentGap(row, piece, tag, scale);
        for (let i = candidates.length - 1; i >= 0; i--) {
          if (p.x !== undefined && p.z !== undefined && nearPlate(p, candidates[i], gap)) {
            candidates.splice(i, 1);
          }
        }
        if (candidates.length === 0) {
          return undefined;
        }
      }
    }
    return candidates[0];
  }

  function drawFromPlate(piece: GObject, play: Play, kind: string, troop: Plate, row: Row, amount: number, stop: Stop) {
    if (held(piece)) {
      return true;
    }
    if (!validCount(amount)) {
      return stop(countHint);
    }
    const supply = stock(row.seat, kind, troop);
    if (!supply) {
      return stop(clearPlate);
    }
    if (supply.incoming) {
      return stop('Let the reserve stack settle first.');
    }
    if (amount > supply.count) {
      return stop("There aren't enough troops in this reserve.");
    }
    const { piles } = supply;
    const at = piles.indexOf(piece);
    if (at >= 0) {
      piles[at] = piles[0];
      piles[0] = piece;
    }
    const spot = shipment(play, row.seat, troop, row);
    if (!spot) {
      return stop('Clear a space to the left of the reserves first.');
    }
    return movePiles(piles, spot, table.scale(play.count), amount, stop);
  }

  function movePiles(piles: GObject[], spot: Point, scale: number, amount: number, stop: Stop) {
    const turn = vector(0, 180, piles[0].is_face_down ? 180 : 0);
    let moved = 0;
    for (const pile of piles) {
      const count = quantity(pile);
      /* Move whole piles intact.
         Taking the last tile would reuse a handle TTS already replaced. */
      if (count <= amount - moved) {
        troopSize(pile, scale);
        motion.home(pile, [spot.x, 0.65 + 0.13 * moved, spot.z], turn);
        moved += count;
        if (moved === amount) {
          break;
        }
      } else {
        for (let i = moved + 1; i <= amount; i++) {
          const tile = pile.takeObject({
            smooth: false,
            position: vector(spot.x, 0.6 + 0.13 * i, spot.z),
            rotation: turn,
          });
          if (!tile) {
            return stop('Check the troops beside the reserves before drawing again.');
          }
          troopSize(tile, scale);
        }
        break;
      }
    }
    return true;
  }

  function number(piece: GObject, color: PlayerColor, amount: number, play: Play) {
    const notes = piece.getGMNotes() ?? '';
    const plate = slotTag(notes, reserve);
    let seat: number | undefined;
    let kind: string | undefined;
    if (plate) {
      const end = notes.indexOf(':', reserve.length);
      seat = Number(notes.slice(reserve.length, end));
      kind = notes.slice(end + 1);
    } else {
      [seat, kind] = identity(piece);
      if (seat === undefined || !atHome(play, piece, seat)) {
        return false;
      }
    }
    if (!seats()[seat - 1] || !table.participating(color) || table.inHandOrHidden(piece)) {
      return true;
    }
    function stop(message: string): true {
      table.notify(message, color);
      return true;
    }
    if (kind === undefined) {
      return false;
    }
    const { troop, row } = troopType(play, seat, kind);
    if (!troop || !row || !hasPlate(troop)) {
      return plate && drawFromCase(piece, play, seat, troop, 'dz:troop:' + notes.slice(reserve.length), amount, stop);
    }
    return drawFromPlate(piece, play, kind, troop, row, amount, stop);
  }

  function toPlate(piece: GObject, play: Play, seat: number, kind: string, troop: Plate, color?: PlayerColor) {
    const supply = stock(seat, kind, troop, piece);
    if (!supply) {
      table.notify(clearPlate, color);
      return false;
    }
    const scale = table.scale(play.count);
    troopSize(piece, troop.width);
    const height = 0.65 + 0.1 * scale * supply.count;
    motion.home(piece, [troop.home[0], height, troop.home[2]], rotation(play, seat), () => {
      if (!table.inHandOrHidden(piece)) {
        const landed = stock(seat, kind, troop, piece);
        landed?.piles[0]?.putObject(piece);
      }
    });
    return true;
  }

  function unavailable(piece: GObject) {
    return held(piece) || table.inHandOrHidden(piece);
  }

  function returnTargets(seat: number, kind: string) {
    const faction = 'dz:faction:' + seat;
    const tag = reserve + seat + ':' + kind;
    let crest: GObject | undefined;
    let bag: GObject | undefined;
    for (const item of getObjects()) {
      const notes = item.getGMNotes();
      if (notes === faction) {
        crest = item;
      }
      if (notes === tag) {
        bag = item;
      }
    }
    if (!crest || unavailable(crest) || (bag && unavailable(bag))) {
      return undefined;
    }
    return { crest, bag };
  }

  function returnToBag(piece: GObject, bag: GObject, play: Play, seat: number) {
    pieces.deposit(piece, bag, (tile) => {
      if (unavailable(bag) || table.inHandOrHidden(tile)) {
        return false;
      }
      prepare(tile, play, seat);
      return undefined;
    });
    bag.highlightOn(gold, 1);
  }

  function canReturn(piece: GObject, color: PlayerColor, seat: number) {
    return (
      !!seats()[seat - 1] &&
      table.participating(color) &&
      !held(piece) &&
      !piece.getLock() &&
      !table.inHandOrHidden(piece)
    );
  }

  /* Only troops dropped onto the crest travel.
     Casualties next to a reserve stay put. */
  function returnTroops(piece: GObject, play: Play, color: PlayerColor, seat: number, kind: string) {
    if (!canReturn(piece, color, seat)) {
      return undefined;
    }
    const { troop } = troopType(play, seat, kind);
    if (!troop) {
      return undefined;
    }
    const targets = returnTargets(seat, kind);
    if (!targets) {
      return undefined;
    }
    const { crest, bag } = targets;
    const p = piece.getPosition();
    const q = crest.getPosition();
    if ((p.x - q.x) ** 2 + (p.z - q.z) ** 2 > crest.getScale().x ** 2 || !matching(piece, seat, kind)) {
      return undefined;
    }
    if (hasPlate(troop)) {
      toPlate(piece, play, seat, kind, troop, color);
    } else if (bag) {
      returnToBag(piece, bag, play, seat);
    } else if (troop.home) {
      prepare(piece, play, seat);
      motion.home(piece, troop.home);
    } else {
      table.notify('Take the reserve bag out first, or move these troops by hand.', color);
      return undefined;
    }
    return true;
  }

  return { atHome, orient, prepare, stock, number, toPlate, returnTroops };
}
