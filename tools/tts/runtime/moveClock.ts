import { cleanName } from './label';
import type { DialServices } from './moveDial';
import { clearSavedDials, dialArtwork, movementSeconds, startDial } from './moveDial';

type Faction = { seat: number; name: string };
type TurnState = {
  step: number | string;
  movement?: boolean;
  battle?: boolean;
  done: number[];
  paused?: boolean;
  elapsed?: Record<string, number>;
};
export type ClockPlay = {
  order: Faction[];
  phaseStep?: number;
  turns?: TurnState;
  storm?: number;
  count: number;
  ring?: number[];
  queue?: GObjectData[];
  battle?: object;
  result?: object;
  auction?: { standalone?: object };
};

type Services = DialServices & {
  seats: (this: void) => readonly PlayerSeatColor[];
  rotation: (this: void, play: ClockPlay, seat: number) => number;
  short: (this: void, text: string, limit: number, ellipsis: boolean) => string;
  table: {
    phaseHeadingZ: number;
    participating: (this: void, color: PlayerColor) => boolean;
    notify: (this: void, message: string, color: PlayerSeatColor, tint: ColorInput) => void;
  };
};

function paused(play: ClockPlay) {
  return !!(play.turns?.paused || play.queue || play.battle || play.result || play.auction?.standalone);
}

function faction(play: ClockPlay, id: number) {
  return play.order[id - 1];
}

/* Both phases follow the active crest. Only Movement saves a timer, keyed by seat. */
export function createMoveClock(services: Services) {
  const { table, seats } = services;
  const art = dialArtwork(services);
  type Active = { id: number; turns: TurnState; dial: ReturnType<typeof startDial> };
  let clock: Active | undefined;

  function displayName(row: Faction) {
    const name = cleanName(row.name, 'collapse');
    return name === '' ? seats()[row.seat - 1] : services.short(name, 26, true);
  }

  function stop() {
    clock?.dial.stop();
    clock = undefined;
  }

  function restore() {
    stop();
    clearSavedDials();
  }

  function aim(play: ClockPlay, { id, dial }: Active) {
    dial.aim(services.rotation(play, faction(play, id).seat), play.storm);
  }

  function follow(play: ClockPlay, turns: TurnState, id: number) {
    if (clock?.turns !== turns) {
      stop();
      clock = { id, turns, dial: startDial(art, !!turns.battle, table.phaseHeadingZ) };
    }
    if (clock.id !== id || !clock.dial.hasCaption()) {
      clock.dial.identify(displayName(faction(play, id)));
    }
    clock.id = id;
    aim(play, clock);
    return clock.dial;
  }

  function show(play: ClockPlay, id?: number, restart?: boolean) {
    const { turns } = play;
    if (id === undefined || !turns) {
      stop();
      return;
    }
    const dial = follow(play, turns, id);
    if (turns.battle) {
      return;
    }
    const key = String(faction(play, id).seat);
    const elapsed = (turns.elapsed ??= {});
    elapsed[key] = restart ? 0 : (elapsed[key] ?? 0);
    dial.draw(elapsed[key], paused(play));
  }

  function expire(play: ClockPlay, current: Active, row: Faction) {
    const more = current.turns.done.length + 1 < play.order.length;
    const hint = more ? ' Flip the crest back up for another three minutes.' : '';
    printToAll(`${displayName(row)} ran out of time.${hint}`, art.amber);
    return current.id;
  }

  function chargeTime(play: ClockPlay, current: Active, delta: number) {
    const { id, dial, turns } = current;
    const times = turns.elapsed;
    if (turns.battle || !times) {
      return undefined;
    }
    const row = faction(play, id);
    const key = String(row.seat);
    const before = times[key];
    if (paused(play)) {
      dial.draw(before, true);
      return undefined;
    }
    const elapsed = before + delta;
    times[key] = elapsed;
    if (elapsed >= movementSeconds) {
      return expire(play, current, row);
    }
    if (before < movementSeconds / 2 && elapsed >= movementSeconds / 2) {
      table.notify(
        'Half your movement time remains. Flip your faction crest when you finish.',
        seats()[row.seat - 1],
        art.gold
      );
    }
    dial.draw(elapsed, false);
    return undefined;
  }

  function isCurrent(timer: Active | undefined, play: ClockPlay): timer is Active {
    return timer !== undefined && play.turns === timer.turns;
  }

  function tick(play: ClockPlay, delta?: number) {
    if (!isCurrent(clock, play) || delta === undefined) {
      return undefined;
    }
    if (!clock.dial.hasRim()) {
      aim(play, clock);
    }
    clock.dial.rotate(delta);
    return chargeTime(play, clock, delta);
  }

  function adjust(play: ClockPlay, current: Active, reset: boolean) {
    const { turns, id, dial } = current;
    if (!reset) {
      turns.paused = !turns.paused;
    } else if (turns.elapsed) {
      turns.elapsed[String(faction(play, id).seat)] = 0;
    }
    dial.invalidate();
  }

  function activeTimer(play: ClockPlay, step: number | undefined, color: PlayerColor) {
    if (!clock?.turns.movement || !isCurrent(clock, play)) {
      return undefined;
    }
    if (step !== play.phaseStep || play.queue) {
      return undefined;
    }
    if (table.participating(color)) {
      return clock;
    }
    return undefined;
  }

  function controls<T extends ClockPlay>(play: T, coin: GObject, refresh: (this: void, play: T) => void) {
    const step = play.phaseStep;
    function change(color: PlayerColor, reset: boolean) {
      const current = activeTimer(play, step, color);
      if (!current) {
        return;
      }
      adjust(play, current, reset);
      refresh(play);
    }
    const stopped = play.turns?.step === step && play.turns?.paused;
    coin.addContextMenuItem(stopped ? 'Resume timer' : 'Pause timer', (color) => change(color, false));
    coin.addContextMenuItem('Reset timer', (color) => change(color, true));
  }

  return { restore, show, tick, controls };
}
