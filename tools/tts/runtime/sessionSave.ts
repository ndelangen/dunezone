import * as motion from './motion';
import type { PlayOptions } from './playOptions';
import * as prompt from './prompt';
import type { SavedSetup, SetupState } from './sessionCatalogue';
import type { createSessionDeal, DealPlay } from './sessionDeal';
import type { EventPlay } from './sessionEvents';
import type { SessionModules } from './sessionModules';
import type { createSessionSetup } from './sessionSetup';
import { swapping } from './sessionSetupEvents';
import { savedSkinLink } from './skinLink';

export type Play = DealPlay & EventPlay & PlayOptions & { map: string; later?: GObjectData[] };
export type Session = {
  state: SetupState & { play?: Play; restoring?: boolean };
  seats: PlayerSeatColor[];
};

type Saved = (
  | (SavedSetup & { map?: undefined; queue?: GObjectData[]; later?: GObjectData[] })
  | (Play & {
      seats?: PlayerSeatColor[];
      moving?: NonNullable<Parameters<typeof motion.restore>[0]>;
    })
) & {
  files?: Record<string, string>;
  sheetId?: number;
};

export function createSessionSave(
  modules: SessionModules,
  session: Session,
  setup: ReturnType<typeof createSessionSetup>,
  deal: ReturnType<typeof createSessionDeal>
) {
  const {
    battle,
    moveClock,
    swapping: swap,
    kit,
    decks,
    draft,
    placement: { layout },
  } = modules;
  const { table, files, seating, pieces, sharedCase, sheets, discoveries } = kit;

  function restorePlay(play: Extract<Saved, { map: string }>) {
    motion.restore(play.moving);
    sharedCase.restore(play.queue);
    delete play.moving;
    /*
     * The registry now owns this field.
     * Lua skips nil values when it merges the snapshot.
     */
    delete play.files;
    /* TTS may run onUpdate during the restore, before the board and its stations exist. */
    session.state = { play, restoring: true };
    if (!table.stationsOpen(play)) {
      layout.stations(play);
    }
    if (layout.beforeForces(play)) {
      layout.cover(play);
    }
    modules.phase.resume(play);
    discoveries.start(play, decks.stage(play) === 'all');
    sheets.restore();
    layout.restoreBase(play, () => {
      deal.prepareMap(play);
      deal.startStations(play);
      deal.deal(play, true);
    });
  }

  function clearSetup() {
    draft.clear();
    swap.clear();
    /* A save can catch a map after its spawn but before the callback that starts play. */
    for (const object of getObjects()) {
      if (object.getGMNotes() === 'dz:map') {
        object.destruct();
      }
    }
  }

  function onLoad(saved: string) {
    prompt.reset();
    setup.options.reset();
    /*
     * Saved meshes regain native colliders.
     * Retire the old callout before restoring any motion.
     */
    battle.rail.restore();
    moveClock.restore();
    swap.bind();
    table.turnsMenu();
    let data: Saved | undefined;
    if (saved !== undefined && saved !== '') {
      try {
        data = JSON.decode<Saved>(saved);
      } catch {
        return;
      }
      if (!data || typeof data !== 'object') {
        return;
      }
    }
    files.dynamic = typeof data?.files === 'object' && data.files !== null ? data.files : {};
    if (data) {
      setup.setSeats(data.count ?? 6, data.map, data.seats ?? []);
      pieces.clearUnattached();
      pieces.resumeSheets(data.queue, data.later, data.sheetId);
    } else {
      const initial = seating.fresh();
      setup.setSeats(initial.length, false, initial);
    }
    if (data?.map !== undefined) {
      restorePlay(data);
      return;
    }
    if (data) {
      clearSetup();
    }
    setup.refresh(data);
  }

  function savedPicks() {
    const { state, seats } = session;
    const picks: NonNullable<SavedSetup['picks']> = [];
    /* Keep seat numbers stable across empty seats during a trade. */
    for (let i = 0; i < seats.length; i++) {
      const item = state.picks?.[i];
      if (item) {
        picks.push({ seat: i + 1, id: item.id, ready: item.ready, guest: swap.guest(i + 1) });
      }
    }
    return picks;
  }

  function onSave() {
    const { state, seats } = session;
    if (state.play) {
      return JSON.encode({
        ...state.play,
        openSheetsOnDeal: state.play.openSheetsOnDeal ?? sheets.pendingSeats(),
        seats,
        sheetId: pieces.sheetId(),
        files: Object.keys(files.dynamic).length > 0 ? files.dynamic : undefined,
        moving: motion.save(),
      });
    }
    if (state.pending) {
      const saved = { ...state.pending };
      /* Assign after copying so turning off the filter also clears the key in Lua. */
      saved.allRulesets = state.allRulesets;
      if (state.showFactionSheets !== (saved.showFactionSheets ?? false)) {
        saved.showFactionSheets = state.showFactionSheets;
      }
      return JSON.encode(saved);
    }
    if (swapping(state)) {
      swap.check(state);
    }
    const picks = savedPicks();
    const restore = state.failedExtra?.restore;
    const skin = state.board ? state.skin?.id : restore?.skin;
    const snapshot: SavedSetup = {
      count: seats.length,
      seats,
      draft: draft.save(state),
      search: state.search,
      allFactions: state.allFactions,
      stage: state.stage,
      offers: state.offers,
      picks,
      page: state.page,
      browsePage: state.browsePage,
      showFactionSheets: state.showFactionSheets,
      allRulesets: state.allRulesets,
      skin,
      ...savedSkinLink(state.customSkin, skin, files.dynamic),
      rule: state.rules?.ruleset.slug,
      extra: state.supplement?.ruleset.slug ?? restore?.extra,
    };
    return JSON.encode(snapshot);
  }

  return { onLoad, onSave } satisfies Required<Pick<TTSGlobalEvents, 'onLoad' | 'onSave'>>;
}
