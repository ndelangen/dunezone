import { seatColors } from '../seatColors';
import { boardChoice, checkSkins, createBoardPreview } from './sessionBoard';
import { indexFor, restorePicks } from './sessionCatalogue';
import type {
  ActiveDraft,
  Catalogue,
  Get,
  Rules,
  SavedSetup,
  SetupSession,
  SetupState,
  Source,
} from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import type { Draw } from './swappingBoard';
import type { SwapState } from './swappingOffers';
import { vector } from './vector';

export type { SavedSetup, SetupState } from './sessionCatalogue';

type Actions = {
  fail: (this: void, text: string) => void;
  protect: (this: void, callback: (this: void) => void) => void;
  message: (this: void, text: string) => void;
  build: (this: void) => void;
  get: Get;
};

const borrowRetry = 'Source unavailable. Flip to retry or turn to choose another.';

/*
 * Only rotating controls call cycle.
 * Flipping a failed source sends step zero to retry.
 */
function cycle(current: number, step: number | undefined, count: number) {
  return (current + step! + count) % count;
}

export function createSessionSetup(modules: SessionModules, session: SetupSession, actions: Actions) {
  const { welcome, draft, swapping, rulebooks, setupProgress, kit } = modules;
  const { table, seating } = kit;
  const { fail, protect, message, get, build } = actions;
  const preview = createBoardPreview(modules, session, get);

  function frameSetup(stage: NonNullable<SetupState['stage']>, gathering?: boolean) {
    rulebooks.start(stage, session.state.library, undefined, get);
    if (!Player.getPlayers) {
      return;
    }
    /* Leave room for sheets and rulebooks on either side of the draft. */
    const setupDistance = stage === 'draft' ? 46 : 29;
    const distance = stage === 'swap' ? 2.12 * table.radius(session.seats.length) + 10 : setupDistance;
    const z = stage === 'swap' ? -5 : 0;
    function frame() {
      if (session.state.stage !== stage) {
        return;
      }
      for (const player of Player.getPlayers()) {
        if (player.host && player.seated) {
          player.lookAt({ position: vector(0, 0.81, z), pitch: stage === 'draft' ? 76 : 70, yaw: 0, distance });
        }
      }
    }
    if (gathering && Time?.time !== undefined) {
      Wait.time(frame, 2.08);
    } else {
      Wait.frames(frame, 12);
    }
  }

  function setSeats(count: number, playing?: boolean | string, previous?: readonly string[]) {
    session.seats = seating.resize(count, previous ?? session.seats);
    table.setup(session.seats, !!playing);
    if (playing) {
      table.privacy(session.seats);
    }
  }

  function resize(count: number) {
    if (count < 2 || count > seatColors.length) {
      fail(`Choose between 2 and ${seatColors.length} seats.`);
      return;
    }
    const [kept, needed] = seating.compact(session.seats, count);
    if (!kept) {
      fail(`${needed} seats have players or cards. Choose at least ${needed}.`);
      return;
    }
    setSeats(count, false, kept);
    draft.show(session.state as ActiveDraft);
  }

  function restoreSwap(state: SetupState, saved?: SavedSetup) {
    if (saved?.stage !== 'swap' || !state.board || (saved.extra && !state.supplement)) {
      return false;
    }
    const result = restorePicks(state.rules!.factions, state.lookup!, session.seats, saved.picks ?? []);
    if (!result) {
      return false;
    }
    state.stage = 'swap';
    state.picks = result.picks;
    state.offers = saved.offers;
    swapping.create(state as SwapState, true, result.guests);
    return true;
  }

  /* Keep the pending save intact so a save on the retry screen preserves the trade. */
  function retrySave() {
    session.state.catalogue = undefined;
    welcome.create(session.state);
    fail('Flip the coin to retry this save.');
  }

  function placeFactions(state: ActiveDraft, saved?: SavedSetup) {
    draft.show(state, undefined, 1);
    state.busy = false;
    setupProgress.stage('Laying out factions', undefined, undefined, () => $multi(draft.landed()));
    frameSetup('draft');
    preview();
    session.state.pending = undefined;
    if (session.state.failedExtra) {
      message(borrowRetry);
    } else if (saved?.extra && !session.state.supplement) {
      message('The extra ruleset is unavailable. Turn the top right symbol to choose another.');
    } else if (saved?.stage === 'swap') {
      message(
        session.state.board
          ? 'A faction changed. Check the pool and deal again.'
          : 'The board is unavailable. Flip Rulesets to choose another.'
      );
    }
  }

  /*
   * Keep headings, controls and crests on separate frames.
   * Ignore a superseded draft.
   */
  function placeDraft(state: ActiveDraft, saved?: SavedSetup) {
    function nextFrame(place: (this: void) => void) {
      Wait.frames(() => {
        if (session.state === state) {
          protect(place);
        }
      }, 1);
    }
    state.stage = 'draft';
    state.busy = true;
    draft.prepareTable(state);
    nextFrame(() => {
      draft.controls(state);
      nextFrame(() => placeFactions(state, saved));
    });
  }

  function prepareRules(
    state: SetupState,
    rule: Catalogue['rulesets'][number],
    index: number,
    data: Rules,
    saved?: SavedSetup
  ) {
    const prepared = Object.assign(state, { rules: data });
    state.borrowDecks = rule.ready === false || (saved && saved.extra !== undefined);
    state.library = { slug: rule.slug, name: rule.name, cover: rule.cover, index, books: rule.books };
    state.supplement = undefined;
    state.extraIndex = 0;
    draft.prepare(prepared, saved);
    if (!saved?.extra) {
      return false;
    }
    const extra = indexFor(state.catalogue!.rulesets, saved.extra);
    if (extra !== undefined) {
      rules(extra, true, saved);
      return true;
    }
    if (saved.stage === 'swap') {
      retrySave();
      return true;
    }
    return false;
  }

  function showBoard(state: SetupState, selected?: string, supplement?: boolean, saved?: SavedSetup) {
    boardChoice(state, selected);
    /*
     * A saved Classic board has no skin ID.
     * Only a new table gets the first skin.
     */
    if (!saved && !supplement && state.skins?.[0]) {
      state.skin = state.skins[0];
      state.skinIndex = 1;
    }
    state.busy = false;
    if (supplement && !saved) {
      setupProgress.clear();
      draft.show(state as ActiveDraft);
      preview();
      return;
    }
    welcome.clear();
    if (saved) {
      setupProgress.clear();
    }
    if (restoreSwap(state, saved)) {
      session.state.pending = undefined;
      frameSetup('swap');
      return;
    }
    placeDraft(session.state as ActiveDraft, saved);
  }

  function rules(index: number, supplement?: boolean, saved?: SavedSetup): void {
    const opening = session.state;
    const rule = opening.catalogue!.rulesets[index - 1];
    if (!supplement && !saved && rule.ready !== true && !opening.allRulesets) {
      message('Open Options and turn on Show all rulesets to borrow pieces.');
      return;
    }
    if (!supplement && !saved && opening.pending?.rule === rule.slug) {
      saved = opening.pending;
    }
    /* The previous board's preview may finish while a supplement loads. */
    const failed = opening.failedExtra;
    const retry = supplement && failed?.index === index ? failed.restore : undefined;
    let selected = saved?.skin ?? (supplement ? opening.skin?.id : undefined);
    if (retry && !opening.rules?.board) {
      selected = retry.skin;
    }
    if (opening.stage === 'welcome') {
      rulebooks.closePreview();
    }
    opening.busy = true;
    setupProgress.stage(supplement ? 'Loading borrowed pieces' : 'Loading factions');
    if (opening.stage === 'welcome') {
      welcome.loading('Preparing the draft', saved || supplement ? undefined : index);
    }
    message('Loading ' + rule.name);
    const primaryMode = saved ? undefined : 'draft';
    get<Rules | Source>(
      'rulesets/' + rule.id,
      (data) => {
        const state = session.state;
        /*
         * A trade must retry the save to keep the assigned seats.
         * A draft can change sources.
         */
        if (!data) {
          if (!supplement || saved?.stage === 'swap') {
            if (saved) {
              retrySave();
            } else {
              fail('Ruleset unavailable. Flip to retry.');
            }
            return;
          }
          const restore = saved ? { extra: saved.extra, skin: saved.skin } : retry;
          state.failedExtra = { index, restore };
          if (!saved) {
            fail(borrowRetry);
            return;
          }
        } else if (supplement) {
          state.supplement = data;
          state.extraIndex = index;
          state.failedExtra = undefined;
        } else if (!('factions' in data)) {
          if (saved) {
            retrySave();
          } else {
            fail('Ruleset unavailable. Flip to retry.');
          }
          return;
        } else if (prepareRules(state, rule, index, data, saved)) {
          return;
        }
        showBoard(state, selected, supplement, saved);
      },
      supplement ? 'supplement' : primaryMode
    );
    return undefined;
  }

  function refresh(
    saved?: SavedSetup,
    settings: Pick<SetupState, 'showFactionSheets' | 'allRulesets'> | undefined = saved
  ) {
    const opening: SetupState = {
      stage: 'welcome',
      busy: true,
      pending: saved,
      page: saved?.page ?? 1,
      showFactionSheets: settings?.showFactionSheets ?? !saved,
      allRulesets: settings?.allRulesets || undefined,
    };
    session.state = opening;
    welcome.create(opening);
    frameSetup('welcome');
    function received(data: Catalogue | undefined, code: number) {
      if (session.state !== opening) {
        return;
      }
      if (!data?.rulesets?.[0]) {
        fail(
          code === 0
            ? 'Could not reach dune.zone. Flip the coin to retry.\nIf prompted, the host must allow web requests.'
            : 'Flip the coin to reload the catalogue.'
        );
        return;
      }
      opening.catalogue = data;
      opening.busy = false;
      const index = saved?.rule === undefined ? undefined : indexFor(data.rulesets, saved.rule);
      if (index !== undefined) {
        rules(index, false, saved);
        return;
      }
      welcome.create(opening);
      setupProgress.stage('Setting out rulesets', undefined, undefined, welcome.landed);
      if (saved?.rule !== undefined) {
        message('That ruleset is unavailable. Choose a ruleset.');
      } else {
        opening.pending = undefined;
      }
    }
    /* Render the permission instructions before TTS can open the web request dialog. */
    const observe = setupProgress.connect(welcome.downloading);
    Wait.frames(() => {
      if (session.state !== opening) {
        return;
      }
      if (UI.loading) {
        printToAll(welcome.permission.replaceAll('\n', ' '));
      }
      get('catalogue', received, undefined, observe);
    }, 2);
  }

  function turnSwap(state: SetupState, key: string | number) {
    if (key === 'start') {
      build();
      return;
    }
    if (key === 'redraft') {
      swapping.clear();
      state.stage = 'draft';
      state.offers = undefined;
      state.picks = undefined;
      draft.create(state as ActiveDraft);
      preview();
      frameSetup('draft');
    }
  }

  function startSwap(active: ActiveDraft) {
    if (!active.board) {
      fail('Turn the top right symbol to borrow a map.');
      return;
    }
    const draw = draft.deal(active);
    if (!draw) {
      return;
    }
    active.stage = 'swap';
    frameSetup('swap', true);
    /* Swapping calls claim only after it has set the crest notes and tint. */
    swapping.create(active as SwapState, false, undefined, draw as Draw);
    draft.clear(draw);
  }

  function turnSupply(active: ActiveDraft, step?: number) {
    const current = active.failedExtra?.index ?? active.extraIndex;
    const index = cycle(current, step, active.catalogue.rulesets.length + 1);
    if (index > 0) {
      rules(index, true);
      return;
    }
    active.supplement = undefined;
    active.extraIndex = 0;
    active.failedExtra = undefined;
    boardChoice(active, active.skin?.id);
    preview();
    draft.show(active);
  }

  function turn(key?: string | number, step?: number) {
    const state = session.state;
    if (key === undefined || state.busy) {
      return;
    }
    if (state.stage === 'welcome') {
      if (key === 'retry') {
        refresh(state.pending, state);
      } else {
        rules(key as number);
      }
      return;
    }
    if (state.stage === 'swap') {
      turnSwap(state, key);
      return;
    }
    const active = state as ActiveDraft;
    if (key === 'start') {
      startSwap(active);
      return;
    }
    if (key === 'rule') {
      setupProgress.clear();
      draft.clear();
      session.state = {
        stage: 'welcome',
        catalogue: active.catalogue,
        page: 1,
        allRulesets: active.allRulesets,
        showFactionSheets: active.showFactionSheets,
      };
      frameSetup('welcome');
      welcome.create(session.state);
      return;
    }
    if (key === 'supply') {
      turnSupply(active, step);
      return;
    }
    if (key === 'count') {
      resize(2 + cycle(session.seats.length - 2, step, seatColors.length - 1));
      return;
    }
    if (key === 'skin') {
      if (active.skins.length === 0) {
        draft.message('This ruleset offers only the classic board.');
        return;
      }
      active.skinIndex = cycle(active.skinIndex, step, active.skins.length + 1);
      active.skin = active.skins[active.skinIndex - 1];
      preview();
      return;
    }
    active.page = cycle(active.page - 1, step, active.pages.length) + 1;
    draft.show(active, undefined, step);
  }

  return { setSeats, resize, turn, rules, indexFor, checkSkins, refresh };
}
