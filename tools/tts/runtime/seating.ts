import { DEFAULT_TABLE_SEAT_COUNT } from '../../../src/shared/play/tableSettings';
import { seatColors } from '../seatColors';
import { isSeatColor } from './hands';
import type { FactionColors, Occupant } from './seatPlan';
import { preferredSeats, resize, schedule } from './seatPlan';
import { tablePlayer } from './tablePlayer';

type Services = {
  seats: (this: void) => PlayerSeatColor[];
  table: {
    handHasItems: (this: void, color: PlayerSeatColor) => boolean;
    prepareHands: (this: void, target: PlayerSeatColor[], spare?: PlayerSeatColor) => boolean;
    assignHands: (this: void, target: PlayerSeatColor[]) => void;
  };
  tint: (this: void, hex: string) => ColorLettersGuaranteed;
};
type Changes = {
  expected: Partial<Record<PlayerSeatColor, boolean>>;
  unexpected: Partial<Record<PlayerSeatColor, boolean>>;
  sync?: (this: void) => true | undefined;
};
type Pending = {
  from: PlayerSeatColor;
  to: PlayerSeatColor;
  waiting: (this: void) => boolean;
  complete: (this: void) => true | undefined;
};

const initialFrames = 3;
const pollInterval = 0.1;
const responseTimeout = 8;

/* Guests without a Steam ID still occupy a chair. Both numeric and string IDs are valid. */
function identity(id?: string | number) {
  return id && id !== '' && id !== '0' && id !== 0 ? id : true;
}

function occupant(color: PlayerColor): Occupant {
  const player = tablePlayer(color);
  // A spectating host can start a public action. Track who started it until the callback runs.
  return player && (player.seated || (color === 'Grey' && player.host)) ? identity(player.steam_id) : false;
}

function changeColor(from: PlayerSeatColor, to: PlayerSeatColor) {
  try {
    return Player[from].changeColor(to);
  } catch {
    return false;
  }
}

function roster(current: readonly PlayerSeatColor[]) {
  const players: Occupant[] = [];
  const hosts: Record<number, boolean | undefined> = {};
  for (let seat = 1; seat <= current.length; seat++) {
    const color = current[seat - 1];
    players.push(occupant(color));
    hosts[seat] = Player[color].host;
  }
  return { players, hosts };
}

export function createSeating({ seats, table, tint }: Services) {
  let changing: Changes | undefined;
  let lateMove: Pending | undefined;

  function keepOccupied(current: readonly PlayerSeatColor[], count: number) {
    if (count >= current.length) {
      return current;
    }
    const kept = current.slice();
    for (let i = kept.length - 1; i >= 0; i--) {
      const color = kept[i];
      if (!occupant(color) && !table.handHasItems(color)) {
        kept.splice(i, 1);
        if (kept.length === count) {
          break;
        }
      }
    }
    return kept;
  }

  /* A fresh table grows to fit everyone already seated in hotseat. */
  function fresh() {
    return keepOccupied(seatColors, DEFAULT_TABLE_SEAT_COUNT);
  }

  function compact(
    current: readonly PlayerSeatColor[],
    count: number
  ): LuaMultiReturn<[readonly PlayerSeatColor[]] | [undefined, number]> {
    const kept = keepOccupied(current, count);
    if (kept.length > count) {
      return $multi(undefined, kept.length);
    }
    return $multi(kept);
  }

  function busy() {
    return changing !== undefined;
  }

  function pending() {
    return lateMove;
  }

  /* A save or color event can arrive before the first poll. Track guest selections
     separately because an anonymous Steam ID cannot identify a replacement. */
  function observe(color?: PlayerColor) {
    if (!changing) {
      if (!lateMove || lateMove.waiting()) {
        return undefined;
      }
      const move = lateMove;
      lateMove = undefined;
      return move.complete();
    }
    if (isSeatColor(color)) {
      if (changing.expected[color]) {
        changing.expected[color] = undefined;
      } else {
        changing.unexpected[color] = true;
      }
    }
    changing.sync?.();
    return undefined;
  }

  /* Redrafting stops the polls. TTS can still complete an accepted switch. */
  function cancel() {
    if (changing) {
      observe();
      changing = undefined;
      table.assignHands(seats());
    }
  }

  /* A player in a color the table doesn't use takes a vacant seat, so the deal gives them a faction. */
  function seatOffTable() {
    const live = seats();
    let moved = false;
    for (const color of seatColors) {
      if (!live.includes(color) && occupant(color)) {
        let vacant: number | undefined;
        for (let i = 0; i < live.length && vacant === undefined; i++) {
          if (!occupant(live[i]) && !table.handHasItems(live[i])) {
            vacant = i;
          }
        }
        if (vacant === undefined) {
          break;
        }
        live[vacant] = color;
        moved = true;
      }
    }
    if (moved) {
      table.assignHands(live);
    }
    return moved;
  }

  function assign(picks: readonly FactionColors[], done: (this: void) => void) {
    /* A trade may exchange factions while TTS is still switching colors. */
    if (lateMove) {
      done();
      return;
    }
    seatOffTable();
    const current = seats();
    const colors = seatColors.filter((color) => current.includes(color) || !occupant(color));
    const target = preferredSeats(current, picks, colors, { tint, rgb: stringColorToRGB });
    const occupants = roster(current);
    if (current.every((color, i) => color === target[i])) {
      done();
      return;
    }
    const plan = schedule(current, target, colors, occupants.players);
    if (!plan) {
      printToAll('All 16 colors are occupied. Everyone keeps their seat color.');
      done();
      return;
    }
    const { moves, spare } = plan;
    if (!table.prepareHands(target, spare)) {
      printToAll('Seat colors stayed the same. Check the affected hands for cards or extra hand zones.');
      done();
      return;
    }

    switchColors(target, moves, occupants, done);
  }

  function switchColors(
    target: PlayerSeatColor[],
    moves: NonNullable<ReturnType<typeof schedule>>['moves'],
    { players, hosts }: ReturnType<typeof roster>,
    done: (this: void) => void
  ) {
    const request: Changes = { expected: {}, unexpected: {} };
    changing = request;

    function present(i: number, color: PlayerSeatColor) {
      if (players[i] === true && request.unexpected[color]) {
        return false;
      }
      const player = Player[color];
      return (
        occupant(color) === players[i] && (!players[i] || (player.color === color && player.host === hosts[i + 1]))
      );
    }

    function finish(success: boolean) {
      const live = seats();
      if (success) {
        for (let i = 0; i < target.length; i++) {
          live[i] = target[i];
        }
      } else {
        printToAll('TTS couldn’t switch every color. Use the seat colors shown on the table.');
      }
      table.assignHands(live);
      /* Color notifications can trail the actual change by a frame. */
      Wait.frames(() => {
        if (changing === request) {
          changing = undefined;
          done();
        }
      }, 2);
    }

    function advance(index: number): void {
      if (changing !== request) {
        return;
      }
      const move = moves[index];
      const refused = () => rollback(index - 1);
      if (!move) {
        if (!target.every((color, i) => present(i, color))) {
          refused();
          return;
        }
        finish(true);
        return;
      }
      attempt(move.seat - 1, move.from, move.to, () => advance(index + 1), refused);
      return undefined;
    }

    function rollback(index: number): void {
      if (changing !== request) {
        return;
      }
      const move = moves[index];
      if (!move) {
        finish(false);
        return;
      }
      attempt(
        move.seat - 1,
        move.to,
        move.from,
        () => rollback(index - 1),
        () => finish(false)
      );
      return undefined;
    }

    function attempt(
      i: number,
      from: PlayerSeatColor,
      to: PlayerSeatColor,
      confirmed: (this: void) => void,
      refused: (this: void) => void
    ) {
      function handsBusy() {
        return table.handHasItems(from) || table.handHasItems(to);
      }
      if (seats()[i] !== from || !present(i, from) || occupant(to) || handsBusy()) {
        refused();
        return;
      }

      /* Commit only verified moves. Even a refused rollback must keep each player
         in control of their original physical chair. */
      let blocked = false;
      function sync(): true | undefined {
        const live = seats();
        if (live[i] !== from || occupant(from) === players[i] || !present(i, to)) {
          return undefined;
        }
        if (handsBusy()) {
          blocked = true;
          return undefined;
        }
        const other = live.indexOf(to);
        if (other >= 0) {
          live[other] = from;
        }
        live[i] = to;
        request.sync = undefined;
        return true;
      }
      request.sync = sync;
      request.expected[to] = true;
      const accepted = changeColor(from, to);

      function waiting() {
        const arriving = occupant(to);
        /* TTS can report the departure one frame before the arrival. */
        if (!arriving && !occupant(from)) {
          return true;
        }
        return present(i, from) && (!arriving || arriving === players[i]);
      }

      function timeout() {
        /* Never roll anyone back into a pending destination. Release the table
           with verified colors and let only the same identified player arrive. */
        request.sync = undefined;
        if (waiting()) {
          lateMove = {
            from,
            to,
            waiting,
            complete: () => {
              if (players[i] !== true && !occupant(from) && sync()) {
                table.assignHands(seats());
                return true;
              }
              return undefined;
            },
          };
        }
        finish(false);
      }

      function confirm(polls: number): void {
        if (changing !== request) {
          return;
        }
        request.sync?.();
        if (!request.sync) {
          confirmed();
          return;
        }
        if (blocked) {
          request.sync = undefined;
          finish(false);
          return;
        }
        if (!accepted) {
          request.sync = undefined;
          request.expected[to] = undefined;
          refused();
          return;
        }

        /* An acknowledgement can precede both the roster and the event. */
        const poll = () => confirm(polls + 1);
        if (polls < initialFrames) {
          Wait.frames(poll, 1);
          return;
        }
        if ((polls - initialFrames) * pollInterval < responseTimeout) {
          Wait.time(poll, pollInterval);
          return;
        }
        timeout();
        return undefined;
      }
      confirm(0);
    }

    /* Let TTS register new hand zones before checking the live roster again. */
    Wait.frames(() => {
      if (changing === request) {
        if (seats().every((color, i) => present(i, color))) {
          advance(0);
        } else {
          finish(false);
        }
      }
    }, 2);
  }

  return { resize, occupant, fresh, compact, busy, pending, observe, cancel, assign };
}
