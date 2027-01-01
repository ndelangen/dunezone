import { arrange } from './tankLayout';
import { held, identity, inside, middle, revival, roster, selectTroop, tracking } from './tankPieces';
import type { Play, Services, Session, Vats } from './tankPieces';
import { createReserves } from './tankReserves';
import { createRevival } from './tankRevival';
import { createTracking } from './tankTracking';

type Stage = Parameters<Vats['rise']>[0];
type Hooks = {
  onChanged?: (this: void, play: Play) => void;
  onManual?: (this: void, play: Play, seat: number) => void;
  onReveal?: (this: void, play: Play, stage: Stage) => void;
};

export function createTanks(services: Services) {
  const { vats, leaders, pieces } = services;
  const gold = pieces.tint('#D4A366');
  const hooks: Hooks = {};
  const session: Session = { bays: {}, sources: {}, outside: {}, fromTanks: {}, flipping: {} };
  let queued = false;
  const reserves = createReserves(services, gold);
  const claims = createTracking(services, session, { layout, manual: (play, seat) => hooks.onManual?.(play, seat) });
  const { occupants } = claims;
  const { troopSeat, cycle, free } = createRevival(services, session, reserves, gold, { layout, occupants });

  function hidden(play: Play) {
    return session.deferred === play;
  }

  function arrangeGroups(
    play: Play,
    edge: number | undefined,
    bays: Session['bays'],
    settled: Parameters<typeof arrange>[4]
  ) {
    for (const group of Object.values(occupants(play, edge, tracking(session, play)))) {
      const bay = bays[group.row.seat];
      if (!group.moving && !bay?.busy) {
        if (revival(session, play) && bay) {
          selectTroop(bay.row, group, 0);
        }
        if (!play.manualTanks) {
          arrange(services, play, group, bay, settled);
        }
      }
    }
  }

  function layout(play: Play, edge?: number, retries = 0) {
    if (hidden(play) || queued || (play.manualTanks && !revival(session, play))) {
      return;
    }
    const sizes = (play.tankSizes ??= {});
    const { bays } = session;
    function settled(merged?: boolean) {
      if (session.bays !== bays) {
        return;
      }
      /* Physics can keep nudging a tile off a blocked spot.
         Retry twice, then wait for a change. */
      if (merged) {
        layout(play);
      } else if (retries < 2) {
        layout(play, undefined, retries + 1);
      }
    }
    queued = true;
    Wait.frames(() => {
      if (session.bays !== bays) {
        return;
      }
      queued = false;
      for (const id of Object.keys(sizes)) {
        if (!getObjectFromGUID(id)) {
          sizes[id] = undefined;
        }
      }
      arrangeGroups(play, edge, bays, settled);
      if (tracking(session, play)) {
        hooks.onChanged?.(play);
      }
    }, 2);
  }

  function phase(play: Play) {
    const step = revival(session, play) ? (play.phaseStep ?? 0) : undefined;
    if (step === session.trackedStep) {
      return;
    }
    session.trackedStep = step;
    session.sources = {};
    session.outside = {};
    if (step !== undefined) {
      occupants(play, undefined, true);
      layout(play);
    }
  }

  function toggleSort(play: Play) {
    play.manualTanks = !play.manualTanks;
    layout(play);
  }

  function start(play: Play, covered = false, stage?: Stage) {
    session.deferred = covered ? play : undefined;
    session.bays = {};
    session.fromTanks = {};
    session.flipping = {};
    queued = false;
    session.sources = {};
    session.outside = {};
    session.trackedStep = undefined;
    const rows = play.tanks;
    if (!rows || rows.length === 0) {
      return;
    }
    const prefix = 'dz:tanks:';
    const existing: Partial<Record<string, GObject>> & { rim?: GObject; label?: GObject } = {};
    for (const piece of getObjects()) {
      const tag = piece.getGMNotes() ?? '';
      if (tag.startsWith(prefix) && tag.length > prefix.length) {
        existing[tag.slice(prefix.length)] = piece;
      }
    }
    const revealStage = covered ? { covered: true as const } : stage;
    const oldEdge = vats.start(existing, revealStage);
    rows.forEach((row, i) => {
      if (!covered) {
        session.bays[row.seat] = { row, ranks: leaders.ranks(play, row) };
      }
      vats.symbol(play, row, middle(vats, i, rows.length), rows.length, existing[String(row.seat)], revealStage);
    });
    if (!covered) {
      layout(play, typeof oldEdge === 'number' ? oldEdge : undefined);
      phase(play);
    }
  }

  function reveal(play: Play, done?: (this: void) => void) {
    if (!hidden(play)) {
      done?.();
      return;
    }
    const stage: Stage = [];
    start(play, false, stage);
    hooks.onReveal?.(play, stage);
    vats.rise(stage, done ?? (() => {}));
  }

  function drop(piece: GObject, play: Play, color: PlayerColor) {
    if (!play.tanks) {
      return undefined;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined) {
      return undefined;
    }
    const id = piece.getGUID();
    const casualty = session.fromTanks[id];
    session.fromTanks[id] = undefined;
    if (inside(vats, piece)) {
      layout(play);
    } else if (!casualty && kind !== 'leader') {
      return reserves.returnTroops(piece, play, color, seat, kind);
    }
    return undefined;
  }

  function rotate(
    piece: GObject,
    _spin: number,
    flip: number,
    _color: PlayerColor,
    _oldSpin: number,
    oldFlip: number,
    play: Play
  ) {
    if (hidden(play) || flip === oldFlip || !play.tanks || play.manualTanks) {
      return undefined;
    }
    const [seat, kind] = identity(piece);
    if (seat === undefined || kind === 'leader' || !inside(vats, piece)) {
      return undefined;
    }
    /* TTS reports the target before the tile turns.
       Keep other drops from merging with the old face. */
    const id = piece.getGUID();
    let checks = 30;
    function settled() {
      if (session.flipping[id] !== settled) {
        return;
      }
      if (
        checks > 0 &&
        !piece.isDestroyed() &&
        !held(piece) &&
        (piece.resting === false || piece.is_face_down !== (flip === 180))
      ) {
        checks--;
        Wait.frames(settled, 2);
        return;
      }
      session.flipping[id] = undefined;
      layout(play);
    }
    session.flipping[id] = settled;
    return Wait.frames(settled, 2);
  }

  return Object.assign(hooks, {
    roster,
    identity,
    hidden,
    start,
    reveal,
    phase,
    toggleSort,
    casualties: claims.casualties,
    enter: claims.enter,
    leave: claims.leave,
    release: claims.release,
    change: claims.change,
    pick: claims.pick,
    atHome: reserves.atHome,
    orient: reserves.orient,
    number: reserves.number,
    drop,
    rotate,
    troopSeat,
    cycle,
    free,
  });
}
