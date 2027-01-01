import { describeResult, resultKindForCount } from '../../../src/shared/play/resultRules';
import type { GameResultKind } from '../../../src/shared/play/resultRules';
import { hasHolder } from './hands';
import * as motion from './motion';
import { phaseAt } from './order';
import type { createOrder, OrderPlay, Turns } from './order';
import type { Row } from './orderRows';
import { phaseLabel } from './phaseTrack';
import type { createPieces } from './pieces';
import { transform } from './prints';
import { taggedSeat } from './ring';
import type { createRing } from './ring';
import type { createTabletop } from './tabletop';
import { vector } from './vector';

export type Declaration = { seats: number[]; kind: GameResultKind; by: PlayerColor; turns?: Turns };
type Play = Omit<OrderPlay, 'result'> & { result?: Declaration; ending?: object };
type Services = {
  axis: number;
  pieces: Pick<ReturnType<typeof createPieces>, 'tint' | 'tile' | 'relief'>;
  order: Pick<ReturnType<typeof createOrder>, 'phase' | 'seat'>;
  ring: Pick<ReturnType<typeof createRing>, 'home'>;
  table: Pick<ReturnType<typeof createTabletop>, 'participating' | 'privateZone' | 'notify'>;
};

const prefix = 'dz:result:';

export function available(play: OrderPlay) {
  const opening = play.opening;
  const phase = phaseAt(play.phases, play.phaseStep ?? 0);
  if (!play.order || play.order.length === 0 || !phase || opening?.steps[opening.index - 1]) {
    return false;
  }
  return !!play.suddenDeath || (phase.id === 'mentat-pause' && !phase.before);
}

// Follow the rim from the wreath toward the treachery bay.
function spot(index: number, count: number) {
  const radius = [19.4, 20.36, 18.44][Math.floor(index / 6)];
  const angle = (50.5 + (count <= 2 ? 4.2 : 3.1) * (index % 6)) * (Math.PI / 180);
  return vector(-radius * Math.sin(angle), 0.58, radius * Math.cos(angle));
}

function tagKey(tag: string) {
  if (tag?.startsWith(prefix) && tag.length > prefix.length) {
    return tag.slice(prefix.length);
  }
  return undefined;
}

function outside(p: Vector, x: number, z: number, radius: number) {
  return (p.x - x) ** 2 + (p.z - z) ** 2 > radius ** 2;
}

function resultCaption(kind: GameResultKind) {
  if (kind === 'alliance') {
    return 'Alliance won';
  }
  return kind === 'faction' ? 'Winner' : 'No winner';
}

function wreathLabel({ result, suddenDeath }: Play, names: string[]) {
  if (result) {
    const sentence = describeResult(resultKindForCount(names.length)!, names);
    return {
      caption: resultCaption(result.kind),
      hint: `${sentence}. ${result.by} declared the result. Flip to continue playing.`,
    };
  }
  if (names.length > 0) {
    return {
      caption: names.length === 1 ? 'One faction' : names.length + ' allies',
      hint: 'Add crests, flip to declare victory or turn to cancel.',
    };
  }
  const source = suddenDeath ? 'the rim' : 'the turn track';
  return { caption: 'Victory', hint: `Drop crests from ${source} here. Flip with no crests to declare no winner.` };
}

export function createResult({ axis, pieces, order, ring, table }: Services) {
  const x = -axis;
  const z = axis;
  const gold = pieces.tint('#EABA71');
  const aqua = pieces.tint('#78D1CA');
  let parts: Record<string, GObject> = {};
  let rows: Record<number, Row> = {};
  let rimSeats: Partial<Record<string, number>> = {};
  let nominees: number[] = [];
  let turning = false;

  function name(seat: number) {
    return phaseLabel(rows[seat].name);
  }

  function part(key: string, data: GObjectData, p: VectorTuple) {
    let piece = parts[key];
    const t = data.Transform;
    if (!piece || piece.isDestroyed()) {
      data.GMNotes = prefix + key;
      data.Sticky = false;
      data.Grid = false;
      data.Snap = false;
      data.Hands = false;
      data.DragSelectable = false;
      t.posX = p[0];
      t.posY = p[1];
      t.posZ = p[2];
      piece = spawnObjectData({ data });
      parts[key] = piece;
      piece.interactable = !data.Locked;
    } else if (!hasHolder(piece.held_by_color)) {
      if (data.Locked) {
        piece.interactable = false;
      }
      motion.home(piece, p, vector(t.rotX, t.rotY, t.rotZ));
    }
    return piece;
  }

  function show(play: Play) {
    const { result } = play;
    const chosen = result?.seats ?? nominees;
    const names = chosen.map((seat) => name(seat));
    const { caption, hint } = wreathLabel(play, names);
    const coin = parts.coin;
    coin.setName(caption);
    coin.setDescription(hint);
    coin.setColorTint(result ? aqua : gold);
    const winners = names.join(' + ');
    const title = result && chosen.length > 0 && winners.length <= 24 ? winners : caption;
    const size = Math.min(1, 17 / title.length);
    parts.title.setScale(vector(size, size, size));
    parts.title.TextTool?.setValue(title);
    showCrests(chosen, names, result ? hint : undefined);
  }

  function showCrests(chosen: number[], names: string[], resultHint?: string) {
    const keep: Record<string, boolean> = { coin: true, title: true };
    const width = chosen.length <= 2 ? 1.24 : 0.84;
    for (let i = 0; i < chosen.length; i++) {
      const row = rows[chosen[i]];
      const key = String(chosen[i]);
      const data = pieces.tile(names[i], row.token, undefined, width, false, row.color);
      data.HideWhenFaceDown = false;
      const crest = part(key, data, spot(i, chosen.length));
      crest.setScale(vector(width / 2, 1, width / 2));
      crest.setDescription(resultHint ?? 'Move this crest away to withdraw the nomination.');
      if (resultHint !== undefined) {
        crest.highlightOn(gold);
      } else {
        crest.highlightOff();
      }
      keep[key] = true;
    }
    for (const key in parts) {
      if (!keep[key]) {
        if (!parts[key].isDestroyed()) {
          parts[key].destruct();
        }
        delete parts[key];
      }
    }
  }

  function restorePieces(play: Play, active: boolean) {
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes();
      if (active && play.suddenDeath) {
        const seat = taggedSeat(tag);
        if (seat !== undefined) {
          rimSeats[piece.getGUID()] = seat;
        }
      }
      const key = tagKey(tag);
      if (key !== undefined) {
        if (active && !parts[key]) {
          parts[key] = piece;
        } else {
          piece.destruct();
        }
      }
    }
  }

  function phase(play: Play) {
    const active = available(play);
    /* Older saves included unfinished nominations. Only declared results persist. */
    play.ending = undefined;
    nominees = [];
    parts = {};
    rows = {};
    rimSeats = {};
    turning = false;
    restorePieces(play, active);
    if (!active) {
      play.result = undefined;
      return;
    }
    for (const row of play.order) {
      rows[row.seat] = row;
    }
    part(
      'title',
      {
        Name: '3DText',
        Locked: true,
        Tooltip: false,
        Text: { Text: 'Victory', colorstate: gold, fontSize: 27 },
        Transform: { ...transform(1), rotX: 90, rotY: -45 },
      },
      vector(x - 0.98, 0.54, z + 0.98)
    );
    const coin = part(
      'coin',
      {
        Name: 'backgammon_piece_white',
        ColorDiffuse: gold,
        Transform: { ...transform(1.89), rotY: 0, scaleY: 0.9 },
      },
      vector(x, 0.63, z)
    );
    pieces.relief(coin, '/vector/icon/wreath.svg', 1.18, 0.104, pieces.tint('#291C12'));
    show(play);
  }

  function keyOf(piece: GObject) {
    const key = tagKey(piece.getGMNotes());
    if (key !== undefined && parts[key] && !parts[key].isDestroyed() && parts[key].getGUID() === piece.getGUID()) {
      return key;
    }
    return undefined;
  }

  /* Players need the wreath to resume a paused game. Rebuild it once TTS removes the old piece. */
  function destroy(piece: GObject, play: Play) {
    const key = tagKey(piece.getGMNotes());
    if (key === undefined || !parts[key] || parts[key].getGUID() !== piece.getGUID()) {
      return;
    }
    const previous = parts;
    Wait.frames(() => {
      if (parts !== previous || !parts[key]?.isDestroyed()) {
        return;
      }
      if (key === 'coin' || key === 'title') {
        phase(play);
      } else {
        show(play);
      }
    }, 1);
  }

  function home(coin: GObject) {
    if (!hasHolder(coin.held_by_color)) {
      motion.home(coin, vector(x, 0.63, z), vector(0, 0, 0));
    }
  }

  function withdraw(seat: number, p: Vector) {
    const index = nominees.indexOf(seat);
    if (index < 0) {
      return;
    }
    const point = spot(index, nominees.length);
    if (outside(p, point[0], point[2], 0.55)) {
      nominees.splice(index, 1);
    }
  }

  function onWreath(coin: GObject, p: Vector) {
    if (hasHolder(coin.held_by_color) || table.privateZone(coin)) {
      return false;
    }
    const q = coin.getPosition();
    return !outside(p, q.x, q.z, 0.96) && !outside(q, x, z, 0.4);
  }

  function nominate(piece: GObject, play: Play, color: PlayerColor, seat: number) {
    /* Return the public crest without changing its readiness. */
    if (play.suddenDeath) {
      ring.home(piece, play, seat);
    } else {
      order.phase(play);
    }
    if (!play.result && !turning && table.participating(color) && !nominees.includes(seat)) {
      nominees.push(seat);
      show(play);
    }
  }

  function drop(piece: GObject, play: Play, color: PlayerColor) {
    const coin = parts.coin;
    if (!coin || coin.isDestroyed()) {
      return undefined;
    }
    const key = keyOf(piece);
    if (key === 'coin') {
      home(piece);
      return true;
    }
    const p = piece.getPosition();
    if (key !== undefined && !Number.isNaN(Number(key))) {
      if (!play.result && table.participating(color)) {
        withdraw(Number(key), p);
      }
      show(play);
      return true;
    }
    const seat = play.suddenDeath ? rimSeats[piece.getGUID()] : order.seat(piece);
    if (seat === undefined || !rows[seat] || !onWreath(coin, p)) {
      return undefined;
    }
    nominate(piece, play, color, seat);
    return true;
  }

  function declare(play: Play, color: PlayerColor) {
    if (play.result) {
      play.turns = play.result.turns;
      play.result = undefined;
      order.phase(play);
      printToAll(color + ' resumed play.', aqua);
    } else if (play.battle) {
      table.notify('Finish the battle before declaring a result.', color);
    } else {
      const kind = resultKindForCount(nominees.length)!;
      play.result = { seats: nominees, kind, by: color, turns: play.suddenDeath ? play.turns : undefined };
      nominees = [];
      order.phase(play);
      const sentence = describeResult(
        kind,
        play.result.seats.map((seat) => name(seat))
      );
      printToAll(`${sentence}. ${color} declared the result.`, gold);
    }
  }

  function afterTurn(piece: GObject, update: (this: void) => void) {
    Wait.frames(() => {
      if (!piece.isDestroyed() && keyOf(piece)) {
        update();
      }
    }, 16);
  }

  function rotate(piece: GObject, flip: number, oldFlip: number, play: Play, color: PlayerColor) {
    const key = keyOf(piece);
    if (key === undefined) {
      return undefined;
    }
    if (key !== 'coin') {
      afterTurn(piece, () => show(play));
      return true;
    }
    if (turning) {
      return true;
    }
    const p = piece.getPosition();
    if (hasHolder(piece.held_by_color) || table.privateZone(piece) || outside(p, x, z, 0.4)) {
      afterTurn(piece, () => home(piece));
      return true;
    }
    turning = true;
    if (table.participating(color)) {
      if (flip !== oldFlip) {
        declare(play, color);
      } else {
        nominees = [];
      }
      show(play);
    }
    afterTurn(piece, () => {
      turning = false;
      home(piece);
    });
    return true;
  }

  return { phase, destroy, drop, rotate };
}
