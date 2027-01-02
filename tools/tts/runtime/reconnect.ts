import { seatOf } from './hands';
import type { SessionModules } from './sessionModules';

type Chair = { layout: PlayerSeatColor[]; seat: number };

function account(player: Player) {
  const id = String(player.steam_id ?? '');
  return id === '' || id === '0' ? undefined : id;
}

/* TTS can report seated=true for Grey in both rosters. */
function hasSeat(player: Player) {
  return player.color !== 'Grey' && (player.seated || player.color === 'Black');
}

function move(player: Player, color: PlayerSeatColor) {
  try {
    return player.changeColor(color);
  } catch {
    return false;
  }
}

/** Keep Steam IDs in memory for this session. Loading a save starts a new session. */
export function createReconnect({ seats, seating }: Pick<SessionModules['kit'], 'seats' | 'seating'>) {
  const away = new Map<string, Chair>();

  function disconnect(player: Player) {
    const id = account(player);
    if (!id) {
      return;
    }
    const layout = seats();
    const previous = away.get(id);
    if (player.color === 'Grey' && previous?.layout === layout) {
      // Another drop before TTS finished seating them. Cancel this retry but keep the chair.
      away.set(id, { ...previous });
      return;
    }
    away.delete(id);
    const seat = seatOf(layout, player.color);
    if (!seat) {
      return;
    }
    // Deleting the current key stops Lua's Map iterator. Snapshot before pruning.
    const snapshot = [...away];
    for (const [other, chair] of snapshot) {
      if (chair.layout !== layout || chair.seat === seat) {
        away.delete(other);
      }
    }
    // Hotseat can share one account across several chairs.
    if (!Player.getPlayers().some((p) => hasSeat(p) && p.color !== player.color && account(p) === id)) {
      away.set(id, { layout, seat });
    }
  }

  function changed(color: PlayerColor) {
    // TTS reports Grey on disconnect, too. Cancel only when someone takes a seat.
    if (color !== 'Grey' && away.size > 0) {
      const id = account(Player[color]);
      if (id) {
        away.delete(id);
      }
    }
  }

  function restore(id: string, chair: Chair): 'stop' | 'retry' {
    // Faction assignment changes colors in place. A new layout invalidates the old chair.
    if (seating.busy() || seating.pending()) {
      return 'retry';
    }
    const color = chair.layout[chair.seat - 1];
    if (!color || Player.getPlayers().some((p) => hasSeat(p) && account(p) === id)) {
      return 'stop';
    }
    // Never use Player.Grey. Several spectators may be waiting for different seats.
    const guests = Player.getSpectators().filter((p) => account(p) === id);
    if (guests.length === 0) {
      return 'retry';
    }
    const guest = guests[0];
    if (guests.length !== 1 || guest.color !== 'Grey') {
      return 'stop';
    }
    if (seating.occupant(color)) {
      guest.broadcast(`Someone else is sitting in your old seat (${color}).`);
      return 'stop';
    }
    return move(guest, color) ? 'stop' : 'retry';
  }

  function connect(player: Player) {
    const id = account(player);
    const previous = id && away.get(id);
    if (!id || !previous) {
      return;
    }
    if (player.color !== 'Grey') {
      away.delete(id);
      return;
    }
    const chair = { ...previous };
    away.set(id, chair);
    // The connection event can precede the roster. Stop after ten seconds or a newer event.
    let remaining = 40;
    const retry = () => {
      if (away.get(id) !== chair) {
        return;
      }
      if (chair.layout !== seats() || restore(id, chair) === 'stop' || --remaining === 0) {
        away.delete(id);
      } else {
        Wait.time(retry, 0.25);
      }
    };
    Wait.frames(retry, 1);
  }

  return { connect, disconnect, changed };
}
