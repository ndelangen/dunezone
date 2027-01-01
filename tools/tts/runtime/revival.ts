import { wrap } from './animation';
import { hasHolder, seatOf } from './hands';
import type { createOrder } from './order';
import { revivalRows } from './orderRows';
import type { Row } from './orderRows';
import type { PhasePlay } from './phaseTrack';
import { allowance, instructions, restoreClaims } from './revivalClaims';
import type { Claim, Claims, Pending, Tank } from './revivalClaims';
import { createRevivalTile } from './revivalTile';
import type { createTableKit } from './tableKit';

type Play = PhasePlay & Claims;
type Kit = ReturnType<typeof createTableKit>;
type Services = Parameters<typeof createRevivalTile>[0] & {
  seats: Kit['seats'];
  table: Pick<Kit['table'], 'notify' | 'participating' | 'privateZone'>;
};
type Order = Pick<ReturnType<typeof createOrder>, 'checklist' | 'seat' | 'phase'>;
type Stage = Parameters<Kit['vats']['place']>[2];
type Tanks = {
  hidden: (this: void, play: Play) => boolean;
  casualties: (this: void, play: Play) => Partial<Record<number, boolean>>;
  troopSeat: (this: void, piece: GObject) => number | undefined;
  cycle: (this: void, play: Play, seat: number, change: number, color: PlayerColor) => void;
  free: (
    this: void,
    play: Play,
    seat: number,
    amount: number,
    finish: (this: void, count: number) => void,
    color: PlayerColor,
    target?: GObject
  ) => LuaMultiReturn<[true] | [undefined, string]>;
  onChanged?: (this: void, play: Play) => void;
  onManual?: (this: void, play: Play, seat: number) => void;
  onReveal?: (this: void, play: Play, stage: Parameters<Kit['vats']['rise']>[0]) => void;
};
type Phase = { revivalTitle: (this: void, play: Play, waiting: number) => void };

function faction(play: Play, seat: number) {
  return play.tanks?.find((row) => row.seat === seat);
}

function eligible(play: Play, seat: number) {
  return !play.suddenDeath || revivalRows(play).some((row) => row.seat === seat);
}

export function createRevival(kit: Services, order: Order, tanks: Tanks, phases: Phase) {
  const { table, seats } = kit;
  const tile = createRevivalTile(kit);
  const sending = new Set<Claim>();

  function active(play: Play, covered = tanks.hidden(play)) {
    return (
      !covered && !play.queue && !play.battle && play.turns?.revival === true && play.turns.step === play.phaseStep
    );
  }

  /* An empty bay counts as done until a casualty arrives. Only explicit claims persist. */
  function checklist(play: Play) {
    const occupied = tanks.casualties(play);
    const hints: Record<number, string> = {};
    const waiting: Row[] = [];
    const rows = revivalRows(play);
    for (const row of rows) {
      const { seat } = row;
      const claim = play.revival?.claims[String(seat)];
      const hint = instructions(faction(play, seat) ?? row, claim, occupied[seat], sending);
      if (hint !== undefined) {
        hints[seat] = hint;
        waiting.push(row);
      }
    }
    return { waiting, hints, count: rows.length };
  }

  function refresh(play: Play, menuChanged?: boolean) {
    const { waiting, hints, count } = checklist(play);
    order.checklist(play, waiting, hints, (_, crest) => bindCrest(play, crest));
    phases.revivalTitle(play, waiting.length);
    const coin = tile.current();
    if (coin && !coin.isDestroyed()) {
      if (menuChanged) {
        updateMenu(play, coin);
      }
      tile.progress(coin, count - waiting.length, count);
    }
  }

  /* Only the shared tile needs a default seat. A troop or crest identifies its faction. */
  function targetRow(play: Play, piece: GObject, color: PlayerColor, targetSeat?: number) {
    if (
      !active(play) ||
      !play.revival ||
      !table.participating(color) ||
      hasHolder(piece.held_by_color) ||
      table.privateZone(piece)
    ) {
      return undefined;
    }
    let seat = targetSeat ?? order.seat(piece);
    if (tile.isTile(piece)) {
      if (tile.displaced(piece)) {
        return undefined;
      }
      seat ??= seatOf(seats(), color);
    }
    if (seat === undefined) {
      table.notify("Type a count on the faction's troop stack in the Tanks.", color);
    } else if (eligible(play, seat)) {
      return faction(play, seat);
    } else {
      table.notify('Only the Fremen can revive in Sudden Death.', color);
    }
    return undefined;
  }

  function bindCrest(play: Play, crest: GObject) {
    const { turns, revival: round } = play;
    function mark(color: PlayerColor, pass: boolean) {
      if (
        !round ||
        play.turns !== turns ||
        play.revival !== round ||
        crest.isDestroyed() ||
        order.seat(crest) === undefined
      ) {
        return;
      }
      const row = targetRow(play, crest, color);
      if (!row) {
        return;
      }
      const key = String(row.seat);
      const claim = round.claims[key];
      if (!claim) {
        round.claims[key] = pass ? { passed: true } : { manual: true };
      } else if (!pass && 'pending' in claim && !sending.has(claim)) {
        round.claims[key] = { taken: true };
      } else {
        return;
      }
      refresh(play, true);
    }
    crest.clearContextMenu();
    crest.addContextMenuItem('Pass', (color) => mark(color, true));
    crest.addContextMenuItem('Mark as revived', (color) => mark(color, false));
  }

  function requestedAmount(play: Play, row: Tank, number?: number) {
    const n = allowance(row.revival);
    if (n === 0) {
      return tanks.casualties(play)[row.seat]
        ? 'Right-click the crest above the phase track to pass.'
        : "This faction's Tanks are empty.";
    }
    if (number === undefined && (n === undefined || row.troops?.length !== 1)) {
      return 'Type your free count on a troop stack in the Tanks. You can also move troops by hand.';
    }
    const amount = number ?? n;
    if (amount === undefined || amount < 1 || amount > (n ?? 99) || amount % 1 !== 0) {
      return 'Type a number from 1 to ' + (n ?? 99) + '.';
    }
    return amount;
  }

  function take(play: Play, row: Tank, color: PlayerColor, number?: number, target?: GObject) {
    const round = play.revival;
    if (!round) {
      return;
    }
    const { claims } = round;
    const key = String(row.seat);
    const previous = claims[key];
    if (previous) {
      table.notify(
        'pending' in previous
          ? 'Check the revival crest above the phases.'
          : 'This faction has already taken or passed its revival.',
        color
      );
      return;
    }
    const amount = requestedAmount(play, row, number);
    if (typeof amount === 'string') {
      table.notify(amount, color);
      return;
    }
    /* Reserve the claim before a stack splits. A save can lose the native
       callback, so never repeat a pending withdrawal on load. */
    const claim: Pending = { pending: true };
    claims[key] = claim;
    sending.add(claim);
    function finish(count: number) {
      if (!sending.delete(claim)) {
        return;
      }
      delete claims[key];
      if (count > 0) {
        claims[key] = { count };
      } else if (claim.removed) {
        claims[key] = { taken: true };
      }
      if (play.revival === round && active(play)) {
        refresh(play);
      }
    }
    const [ok, reason] = tanks.free(play, row.seat, amount, finish, color, target);
    if (!ok) {
      finish(0);
      table.notify(reason ?? 'Check the troops in the Tanks.', color);
    } else if (sending.has(claim)) {
      refresh(play);
    }
  }

  function onManual(play: Play, seat: number) {
    if (!active(play) || !play.revival || !eligible(play, seat)) {
      return;
    }
    const { claims } = play.revival;
    const key = String(seat);
    const claim = claims[key];
    /* A player can take a leader mid-split. Keep that withdrawal even if the split fails. */
    if (claim && 'pending' in claim && sending.has(claim)) {
      claim.removed = true;
    } else if (!claim || 'manual' in claim || 'passed' in claim || 'pending' in claim) {
      claims[key] = { taken: true };
      refresh(play, claim && ('manual' in claim || 'passed' in claim));
    }
  }

  function click(piece: GObject, color: PlayerColor, play: Play) {
    if (tile.isTile(piece)) {
      const row = targetRow(play, piece, color);
      if (row) {
        take(play, row, color);
      }
    }
  }

  function number(piece: GObject, color: PlayerColor, count: number, play: Play) {
    if (!active(play)) {
      return undefined;
    }
    if (order.seat(piece) !== undefined) {
      return true;
    }
    const seat = tanks.troopSeat(piece);
    if (seat === undefined && !tile.isTile(piece)) {
      return undefined;
    }
    const row = targetRow(play, piece, color, seat);
    if (row) {
      take(play, row, color, count, seat === undefined ? undefined : piece);
    }
    return true;
  }

  /* Players pay by hand for single revivals. They may repeat this after a free claim. */
  function one(play: Play, piece: GObject, color: PlayerColor) {
    if (!tile.isTile(piece)) {
      return;
    }
    const row = targetRow(play, piece, color);
    if (!row) {
      return;
    }
    const claim = play.revival?.claims[String(row.seat)];
    if (claim && 'pending' in claim) {
      table.notify('Check your pending revival first.', color);
      return;
    }
    const [ok, reason] = tanks.free(
      play,
      row.seat,
      1,
      (count) => {
        if (count > 0) {
          tanks.onManual?.(play, row.seat);
        }
      },
      color
    );
    if (!ok) {
      table.notify(reason, color);
    }
  }

  /* A completed crest is parked. Its undo action lives on the shared tile. */
  function updateMenu(play: Play, piece: GObject) {
    const round = play.revival;
    if (!round) {
      return;
    }
    piece.clearContextMenu();
    piece.addContextMenuItem('Revive one troop', (color) => {
      if (play.revival === round) {
        one(play, piece, color);
      }
    });
    const { claims } = round;
    for (const row of revivalRows(play)) {
      const key = String(row.seat);
      const claim = claims[key];
      if (claim && ('passed' in claim || 'manual' in claim)) {
        const label = ('passed' in claim ? 'Undo pass' : 'Undo revival mark') + ' (' + seats()[row.seat - 1] + ')';
        piece.addContextMenuItem(label, (color) => {
          if (
            play.revival === round &&
            tile.isTile(piece) &&
            claims[key] === claim &&
            targetRow(play, piece, color, row.seat)
          ) {
            delete claims[key];
            refresh(play, true);
          }
        });
      }
    }
  }

  function rotate(
    piece: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number,
    play: Play
  ) {
    if (!tile.isTile(piece)) {
      if (play.turns?.revival && order.seat(piece) !== undefined) {
        return true;
      }
      return undefined;
    }
    if (!active(play)) {
      return true;
    }
    if (flip !== oldFlip) {
      click(piece, color, play);
    } else if (spin !== oldSpin) {
      const row = targetRow(play, piece, color);
      if (row) {
        tanks.cycle(play, row.seat, wrap(spin - oldSpin) > 180 ? -1 : 1, color);
      }
    }
    Wait.frames(() => {
      tile.drop(piece);
    }, 16);
    return true;
  }

  function phase(play: Play, stage?: Stage) {
    if (!play.tanks || play.tanks.length === 0) {
      return;
    }
    const covered = tanks.hidden(play);
    if (tile.place(covered, active(play, covered), stage)) {
      restoreClaims(play, 1 + Math.floor((play.phaseStep ?? 0) / play.phases.length));
      refresh(play, true);
    }
  }

  function destroy(piece: GObject, play: Play) {
    if (!active(play) || (!tile.lost(piece) && order.seat(piece) === undefined)) {
      return;
    }
    const before = tile.current();
    Wait.frames(() => {
      if (tile.current() === before && active(play)) {
        order.phase(play);
        phase(play);
      }
    }, 1);
  }

  function pending(play: Play) {
    return active(play) && play.revival ? checklist(play).waiting : [];
  }

  tanks.onChanged = (play) => {
    if (active(play) && play.revival) {
      refresh(play);
    }
  };
  tanks.onManual = onManual;
  tanks.onReveal = phase;

  return { pending, isTile: tile.isTile, click, number, drop: tile.drop, rotate, phase, destroy };
}
