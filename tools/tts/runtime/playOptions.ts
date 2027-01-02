import type { Choices } from './optionsView';
import type { SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import type { Play } from './sessionSave';
import { createTerrainSkin } from './terrainSkin';
import type { SkinPlay } from './terrainSkin';

export type PlayOptions = SkinPlay & {
  mapOptions?: Pick<SetupState, 'board' | 'skins' | 'skinFingerprint'> & { front?: string };
};

export function createPlayOptions(kit: SessionModules['kit'], current: (this: void) => Play | undefined) {
  const terrain = createTerrainSkin(kit, current);

  function view(play: Play): SetupState {
    const allOpen = play.order?.every(({ seat }) => kit.sheets.reading('shield:' + seat));
    const map = play.mapOptions;
    /* Earlier saves keep the chosen skin even when they lack the tiles needed to change it. */
    const state: SetupState = { showFactionSheets: !!allOpen, skin: play.skin };
    if (map?.board && (play.territories?.length ?? 0) > 0) {
      state.board = map.board;
      state.skins = map.skins;
      state.skinFingerprint = map.skinFingerprint;
      state.preview = {
        source: map.board,
        model: { image: kit.pieces.boardPreview(map.front), skinFingerprint: map.skinFingerprint },
        ready: new LuaMap(),
      };
      if (state.skin) {
        state.preview.ready.set(state.skin, kit.pieces.skin(state.skin));
      }
    }
    return state;
  }

  function setSheets(play: Play, show: boolean) {
    if (!play.order) {
      return;
    }
    if (show) {
      kit.shield.openSheets(play, play.order);
      return;
    }
    for (const { seat } of play.order) {
      kit.sheets.close('shield:' + seat);
    }
  }

  function apply(play: Play, initial: SetupState, edit: Choices, done: (this: void, ok: boolean) => void) {
    function finish(ok: boolean) {
      if (!ok || current() !== play) {
        done(false);
        return;
      }
      if (play.mapOptions && edit.candidate) {
        const { skin } = edit.candidate;
        kit.files.include(edit.candidate.files);
        play.mapOptions.skins = [...(play.mapOptions.skins ?? []).filter((entry) => entry.id !== skin.id), skin];
      }
      if (initial.showFactionSheets !== edit.sheets) {
        setSheets(play, edit.sheets);
      }
      done(true);
    }
    if (edit.skin === play.skin) {
      finish(true);
    } else {
      terrain.apply(play, edit.skin, finish, edit.candidate?.files);
    }
  }

  return { view, apply, restore: terrain.restore, busy: terrain.busy };
}
