import type { ActiveDraft, Get, Sample, SetupSession, SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';

export function boardChoice(state: SetupState, skinId?: string) {
  const source = state.rules?.board ?? state.supplement?.board;
  state.board = source?.asset;
  state.skinFingerprint = source?.skinFingerprint;
  state.skins = source?.skins ?? [];
  state.skin = undefined;
  state.skinIndex = 0;
  for (let i = 0; i < state.skins.length; i++) {
    const skin = state.skins[i];
    if (skin.id === skinId) {
      state.skin = skin;
      state.skinIndex = i + 1;
    }
  }
}

// A redraw can leave the ruleset and board in different cache generations.
// Older publications omit both fingerprints.
export function checkSkins(state: SetupState, map: { skinFingerprint?: string }) {
  if (state.skinFingerprint === map.skinFingerprint) {
    return;
  }
  if (state.skin) {
    printToAll('The skin may not fit this board. Using Classic.');
  }
  state.skins = [];
  state.skin = undefined;
  state.skinIndex = 0;
}

// A preview never blocks the deal. Begin checks the board and skin again.
export function createBoardPreview({ draft, kit }: SessionModules, session: SetupSession, get: Get) {
  return function preview() {
    const state = session.state as ActiveDraft;
    const board = state.board;
    if (!board) {
      state.preview = undefined;
      return draft.skin(state);
    }
    const sample: Sample = state.preview?.source === board ? state.preview : { source: board, ready: new LuaMap() };
    state.preview = sample;
    if (sample.model) {
      checkSkins(state, sample.model);
    } else if (!sample.loading) {
      sample.loading = true;
      get<NonNullable<Sample['model']>>('boards/' + board.slug, (data) => {
        sample.loading = undefined;
        if (
          state !== session.state ||
          state.stage !== 'draft' ||
          state.preview !== sample ||
          !data ||
          data.id !== board.id
        ) {
          return;
        }
        checkSkins(state, data);
        sample.model = data;
        draft.skin(state);
      });
    }
    const skin = state.skin;
    if (skin && !sample.ready.has(skin)) {
      // False means pending. Removing a failed request allows a retry on reselection.
      sample.ready.set(skin, false);
      WebRequest.head(kit.pieces.skin(skin), (request) => {
        if (session.state !== state || state.preview !== sample) {
          return;
        }
        if (!request.is_error && request.response_code === 200) {
          sample.ready.set(skin, true);
        } else {
          sample.ready.delete(skin);
        }
        draft.skin(state);
      });
    }
    draft.skin(state);
  };
}
