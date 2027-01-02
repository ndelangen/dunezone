import type { ActiveDraft, Get, Sample, SetupSession, SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import { selectSkinLink, validSavedLink } from './skinLink';
import type { SavedSkinLink } from './skinLink';
import type { Skin } from './terrain';

export function boardChoice(state: SetupState, skinId?: string, custom = state.customSkin) {
  const source = state.rules?.board ?? state.supplement?.board;
  state.board = source?.asset;
  state.skinFingerprint = source?.skinFingerprint;
  state.skins = source?.skins ?? [];
  state.skin = undefined;
  state.customSkin = undefined;
  if (validSavedLink(custom) && custom.skin.id === skinId) {
    const saved: SavedSkinLink = { skin: custom.skin, slug: custom.slug, skinFingerprint: custom.skinFingerprint };
    if (!source && state.failedExtra?.restore) {
      state.customSkin = saved;
      return;
    }
    if (selectSkinLink(state, saved)) {
      return;
    }
  }
  state.skin = state.skins.find((skin) => skin.id === skinId);
}

/*
 * A redraw can leave the ruleset and board in different cache generations.
 * Older publications omit both fingerprints.
 */
export function checkSkins(state: SetupState, map: { skinFingerprint?: string }) {
  if (state.skinFingerprint === map.skinFingerprint) {
    return;
  }
  if (state.skin) {
    printToAll('The skin may not fit this board. Using Classic.');
  }
  state.skins = [];
  state.skin = undefined;
  state.customSkin = undefined;
}

/**
 * Each request updates only its originating sample.
 * Dropping a failed entry allows a later retry.
 */
export function loadSkinPreview(pieces: Pick<SessionModules['kit']['pieces'], 'skin'>, sample: Sample, skin?: Skin) {
  if (!skin || sample.ready.has(skin)) {
    return;
  }
  const url = pieces.skin(skin);
  sample.ready.set(skin, false);
  WebRequest.head(url, (request) => {
    if (!request.is_error && request.response_code === 200) {
      sample.ready.set(skin, url);
    } else {
      sample.ready.delete(skin);
    }
  });
}

/*
 * A preview never blocks the deal.
 * Begin checks the board and skin again.
 */
export function createBoardPreview({ kit }: SessionModules, session: SetupSession, get: Get) {
  function loadModel(state: ActiveDraft, sample: Sample) {
    if (sample.model) {
      checkSkins(state, sample.model);
      return;
    }
    if (sample.loading) {
      return;
    }
    const board = sample.source;
    sample.loading = true;
    get<{ id: string; front?: string; skinFingerprint?: string }>('boards/' + board.slug, (data) => {
      sample.loading = undefined;
      if (state !== session.state || state.stage !== 'draft' || state.preview !== sample) {
        return;
      }
      if (!data || data.id !== board.id) {
        return;
      }
      checkSkins(state, data);
      sample.model = { skinFingerprint: data.skinFingerprint, image: kit.pieces.boardPreview(data.front) };
    });
  }

  return function preview() {
    const state = session.state as ActiveDraft;
    const board = state.board;
    if (!board) {
      state.preview = undefined;
      return;
    }
    const sample: Sample = state.preview?.source === board ? state.preview : { source: board, ready: new LuaMap() };
    state.preview = sample;
    loadModel(state, sample);
    loadSkinPreview(kit.pieces, sample, state.skin);
  };
}
