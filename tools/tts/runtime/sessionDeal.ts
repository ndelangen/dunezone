import * as motion from './motion';
import { setup } from './phaseTrack';
import type { PhasePlay } from './phaseTrack';
import type { FetchBooks, Library } from './rulebooksEditions';
import type { SessionModules } from './sessionModules';
import { createSessionPieces, fixture } from './sessionPieces';
import type { PiecePlay } from './sessionPieces';

type Kit = SessionModules['kit'];
type Stations = SessionModules['stations'];
type Callback = (this: void) => void;

export type DealPlay = PiecePlay &
  PhasePlay &
  Parameters<SessionModules['battle']['start']>[0] &
  Parameters<SessionModules['opening']['start']>[0] &
  Parameters<SessionModules['prediction']['start']>[0] &
  Parameters<SessionModules['revival']['phase']>[0] &
  Parameters<Kit['inlay']['start']>[0] &
  Parameters<Kit['storm']['refresh']>[0] &
  Parameters<Stations['tanks']['start']>[0] & {
    library?: Library;
    openSheetsOnDeal?: Parameters<Kit['shield']['openSheets']>[1];
  };

/*
 * Each large deck or case gets its own frame.
 * TTS saves a model as soon as it spawns, so only pieces that have yet to spawn can stay in the queue.
 */
export function dealFrame(queue: GObjectData[], loading: number, place: (this: void, data: GObjectData) => boolean) {
  const budget = Math.min(4, 16 - loading);
  for (let i = 0; i < budget; i++) {
    const data = queue[0];
    if (!data) {
      break;
    }
    const heavy = (data.ContainedObjects?.length ?? 0) >= 10;
    if (heavy && i > 0) {
      break;
    }
    if (!place(data)) {
      return false;
    }
    queue.shift();
    if (heavy) {
      break;
    }
  }
  return true;
}

export function createSessionDeal(
  modules: SessionModules,
  session: { state: { play?: DealPlay; restoring?: boolean }; seats: PlayerSeatColor[] },
  get: FetchBooks
) {
  const { decks, setupProgress, opening, phase, order, revival, result, crestMenu, rulebooks, prediction, battle } =
    modules;
  const { table, inlay, ring, sharedCase, shield, lettering, discoveries, terrain, storm } = modules.kit;
  const {
    plan,
    wheel,
    payments,
    alliance,
    tanks,
    equipment: { leaders },
  } = modules.stations;
  const { layout, snaps } = modules.placement;
  const { scenery, placePiece } = createSessionPieces(modules, session);

  function prepareMap(play: DealPlay) {
    opening.order(play);
    if (layout.beforeForces(play)) {
      layout.cover(play);
    }
    for (const piece of getObjects()) {
      if (fixture(piece.getGMNotes())) {
        motion.unstow(piece, true);
      }
      scenery(piece);
    }
    inlay.start(play);
    rulebooks.start('play', play.library, play, get);
    if (!play.queue) {
      ring.start(play);
    }
    decks.start(play);
    sharedCase.dock(!decks.placed());
  }

  function startStations(play: DealPlay) {
    phase.start(play);
    plan.start(play);
    wheel.start(play);
    payments.start(play);
    alliance.start(play);
    layout.stations(play);
    tanks.start(play, !decks.placed());
    order.phase(play);
    revival.phase(play);
    result.phase(play);
    layout.reveal(play);
  }

  function seatMenus(play: DealPlay) {
    /* Bind the three seat menus together. A legacy shield may reload, so bind it last. */
    const objects = getObjects();
    crestMenu.start(play, objects);
    const items = layout.itemCases(objects);
    shield.start(
      play,
      (seat, view, toggleView, own, toggleOwn) => {
        const item = items[seat];
        if (!item || item.isDestroyed()) {
          return;
        }
        item.clearContextMenu();
        item.addContextMenuItem('Open bidder', (color) => {
          if (session.state.play === play) {
            decks.openBidder(play, color);
          }
        });
        item.addContextMenuItem('Toggle rulebooks', (color) => {
          rulebooks.toggle(color, get);
        });
        item.addContextMenuItem('Toggle table guide', rulebooks.toggleGuide);
        item.addContextMenuItem('Toggle territory names for me', (color) => {
          if (session.state.play === play && table.participating(color)) {
            lettering.toggleNames(play, color);
          }
        });
        if (own) {
          item.addContextMenuItem(own, toggleOwn);
        }
        item.addContextMenuItem(view, toggleView);
      },
      objects
    );
  }

  function finishDeal(play: DealPlay, resuming?: boolean) {
    setupProgress.clear();
    if (!layout.beforeForces(play)) {
      terrain.finish(play);
    }
    if (play.queue) {
      if (layout.beforeForces(play)) {
        layout.cover(play);
      }
      ring.start(play);
      /* A queued case can still carry an older table's position. */
      sharedCase.dock(!decks.placed());
      play.queue = undefined;
      /* A save during station arrival already shows turn one.
       * Release its phase coin now that the queue is empty. */
      if (!setup(play)) {
        phase.refresh(play);
      }
    }
    play.assembling = undefined;
    discoveries.start(play, decks.placed());
    layout.stations(play);
    layout.reveal(play);
    storm.refresh(play);
    seatMenus(play);
    if (play.openSheetsOnDeal) {
      const pending = play.openSheetsOnDeal;
      delete play.openSheetsOnDeal;
      shield.openSheets(play, pending);
    }
    leaders.start(play);
    snaps.start(play);
    if (resuming) {
      for (const piece of getObjects()) {
        if (!leaders.drop(piece, play, true)) {
          tanks.orient(piece, play);
        }
      }
    }
    prediction.start(play, resuming);
    opening.start(play, resuming);
    battle.start(play, resuming);
    session.state.restoring = undefined;
  }

  function resumePieces() {
    /*
     * A reload loses the callbacks.
     * Include models still downloading in the same budget.
     */
    const restored: GObject[] = [];
    for (const piece of getObjects()) {
      const owner = table.dealOwner(piece.getGMNotes());
      if (owner) {
        table.shieldDeal(piece, owner, true);
      }
      motion.resumeSpawn(piece);
      const tag = piece.getGMNotes() ?? '';
      if (tag.startsWith('dz:') && (piece.spawning || piece.loading_custom)) {
        restored.push(piece);
      }
    }
    return restored;
  }

  function deal(play: DealPlay, resuming?: boolean, nextStep?: Callback) {
    const queue: GObjectData[] = play.queue ?? [];
    const pending = new LuaMap<GObjectData, GObject>();
    const place = (data: GObjectData) => placePiece(data, play, pending);
    const restored = resuming && play.queue ? resumePieces() : [];
    const total = queue.length + restored.length;
    let previous = 0;
    let idle = 0;

    function countLoading(): LuaMultiReturn<[number, GObject | undefined]> {
      for (let i = restored.length - 1; i >= 0; i--) {
        const piece = restored[i];
        if (piece.isDestroyed() || !(piece.spawning || piece.loading_custom)) {
          restored.splice(i, 1);
        }
      }
      let loading = restored.length;
      let waiting = restored[0];
      for (const [data, piece] of pending) {
        if (piece.isDestroyed()) {
          pending.delete(data);
        } else {
          waiting ??= piece;
          loading++;
        }
      }
      return $multi(loading, waiting);
    }

    function settle() {
      if (total > 0) {
        setupProgress.stage('Setting out pieces', total, total);
      }
      /* Spread the name plates across the existing settling time. */
      const settleFrames = 15;
      if (layout.beforeForces(play)) {
        layout.preload(play, settleFrames);
      }
      return Wait.frames(() => {
        if (session.state.play !== play) {
          return;
        }
        if (nextStep) {
          play.queue = undefined;
          play.assembling = undefined;
          nextStep();
          return;
        }
        finishDeal(play, resuming);
      }, settleFrames);
    }

    function step() {
      if (session.state.play !== play) {
        return undefined;
      }
      const [loading, waiting] = countLoading();
      if (queue.length === 0 && loading === 0) {
        return settle();
      }
      const remaining = queue.length + loading;
      if (remaining !== previous) {
        setupProgress.stage('Setting out pieces', total - remaining, total);
      }
      idle = remaining === previous ? idle + 1 : 0;
      previous = remaining;
      if (idle === 1800 && waiting) {
        const name = waiting.getName() ?? '';
        const label = name === '' ? 'piece ' + waiting.getGUID() : name;
        printToAll('Still loading ' + label + '. If setup stalls, save this table and reload it.');
      }
      if (!dealFrame(queue, loading, place)) {
        setupProgress.clear();
        printToAll('Setup paused. Reload this save to continue dealing.');
        return undefined;
      }
      Wait.frames(step, 1);
      return undefined;
    }
    step();
  }

  /* Opening transitions share the loader but keep existing menus and player state. */
  function loadStep(play: DealPlay, done: Callback) {
    if (!play.later) {
      done();
      return;
    }
    const [batch, placing] = layout.batch(play, play.later);
    if (batch.length === 0) {
      done();
      return;
    }
    play.queue = batch;
    play.assembling = placing || undefined;
    if (placing) {
      layout.cover(play);
    }
    phase.setupTitle(play);
    deal(play, false, done);
  }
  return { scenery, prepareMap, startStations, deal, loadStep };
}
