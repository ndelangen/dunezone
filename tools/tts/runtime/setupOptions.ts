import { seatColors } from '../seatColors';
import { missing } from './draftControls';
import { modal } from './modal';
import { filterAvailable, panel, renderOptions, skinChoices, switchValue } from './optionsView';
import type { Choices } from './optionsView';
import { createPlayOptions } from './playOptions';
import * as prompt from './prompt';
import { loadSkinPreview } from './sessionBoard';
import type { ActiveDraft, Get, SetupState } from './sessionCatalogue';
import type { SessionModules } from './sessionModules';
import type { Session } from './sessionSave';
import { loadSkinLink, selectSkinLink } from './skinLink';

type Actions = {
  turn: (this: void, key: string, step?: number) => void;
  resize: (this: void, count: number) => void;
  protect: (this: void, task: (this: void) => void) => void;
  get: Get;
};

type Dialog = {
  owner: Session['state'];
  initial: SetupState;
  edit: Choices;
  seats: number;
  loading?: boolean;
  image?: string;
  texture?: string | false;
  links: Partial<Record<PlayerColor, string>>;
  request?: { color: PlayerColor; link: string };
};

function notice(value: string) {
  UI.setValue('setupHint', value);
}

function sourceIndex(state: SetupState) {
  return state.failedExtra?.index ?? state.extraIndex ?? 0;
}

/** All seats see one pending selection. Only Confirm writes to the table and save. */
export function createSetupOptions(modules: SessionModules, session: Session, actions: Actions) {
  const { kit, setupProgress, rulebooks, welcome, draft } = modules;
  const live = createPlayOptions(kit, () => session.state.play);
  let opened: Dialog | undefined;
  let serial = 0;

  function close() {
    opened = undefined;
    if (prompt.owns(panel)) {
      prompt.clear();
    }
  }

  function reset() {
    close();
    live.restore();
  }

  function draw(view: Dialog, entering = false) {
    const { initial, edit } = view;
    const preview = initial.preview;
    view.image = preview?.model?.image;
    view.loading = preview?.loading;
    view.texture = edit.skin && preview?.ready.get(edit.skin);
    const assets: CustomAsset[] = [];
    if (view.image && !edit.changeRules) {
      assets.push({ name: 'setupMapBase', url: view.image });
      if (view.texture) {
        assets.push({ name: 'setupMapFinish', url: view.texture });
      }
      assets.push({ name: 'setupMapMask', url: kit.files.url('/obj/table/map-mask.png') });
    }
    // A redraw retires callbacks from guests who still see the previous layout.
    serial++;
    prompt.mount(renderOptions(initial, edit, serial, view.texture), entering && [panel], assets);
  }

  function open() {
    const { state } = session;
    if (state.busy || state.restoring || state.play?.queue || live.busy()) {
      return;
    }
    if (!state.play && (!state.catalogue || (state.stage !== 'welcome' && state.stage !== 'draft'))) {
      return;
    }
    if (!prompt.available() && !prompt.owns('setupProgress')) {
      return;
    }
    if (state.stage === 'welcome') {
      rulebooks.closePreview();
    }
    setupProgress.clear();
    const initial = state.play ? live.view(state.play) : state;
    const seats = session.seats.length;
    opened = {
      owner: state,
      initial,
      seats,
      links: {},
      edit: { seats, sheets: !!initial.showFactionSheets, scope: !!initial.allRulesets, skin: initial.skin },
    };
    draw(opened, true);
  }

  function active(view: Dialog) {
    return opened === view && view.owner === session.state && prompt.owns(panel);
  }

  function tick() {
    const view = opened;
    if (!view) {
      return;
    }
    if (!active(view)) {
      close();
      return;
    }
    if (UI.loading || view.edit.busy) {
      return;
    }
    const { initial, edit } = view;
    const preview = initial.preview;
    if (!edit.zoom && !initial.pending && view.seats !== session.seats.length) {
      view.seats = session.seats.length;
      edit.seats = view.seats;
      UI.setValue('setupSeatCount', String(edit.seats));
    }
    if (
      view.loading !== preview?.loading ||
      view.image !== preview?.model?.image ||
      view.texture !== (edit.skin && preview?.ready.get(edit.skin))
    ) {
      // The board and the ruleset can come from different cache generations.
      if (preview?.model && initial.skinFingerprint !== preview.model.skinFingerprint) {
        edit.skin = undefined;
        edit.candidate = undefined;
        edit.custom = false;
      }
      draw(view);
    }
  }

  function load(view: Dialog, color: PlayerColor) {
    const { board, skinFingerprint } = view.initial;
    if (!view.edit.custom || !board || view.request) {
      return;
    }
    const request = { color, link: view.links[color] ?? '' };
    view.request = request;
    notice('Loading skin…');
    loadSkinLink(actions.get, kit.pieces, board.slug, skinFingerprint, request.link, (result) => {
      if (!active(view) || request !== view.request) {
        return;
      }
      view.request = undefined;
      if (typeof result === 'string') {
        notice(result);
        return;
      }
      view.edit.candidate = result;
      view.edit.skin = result.skin;
      view.edit.custom = false;
      view.links = {};
      view.initial.preview?.ready.set(result.skin, result.url);
      draw(view);
    });
  }

  function chooseSkin(view: Dialog, key: string) {
    const { initial, edit } = view;
    const skins = skinChoices(initial, edit);
    const preview = initial.preview;
    if (!preview || skins.length === 1) {
      return;
    }
    const active = edit.custom ? 'custom' : 'classic';
    const index = skins.findIndex((item) =>
      typeof item === 'string' ? !edit.skin && item === active : item.id === edit.skin?.id
    );
    const step = key === 'skinPrev' ? -1 : 1;
    const next = skins[(index + step + skins.length) % skins.length];
    view.request = undefined;
    view.links = {};
    edit.custom = next === 'custom';
    edit.skin = typeof next === 'string' ? undefined : next;
    loadSkinPreview(kit.pieces, preview, edit.skin);
    draw(view);
  }

  function confirmSetup(view: Dialog) {
    const { initial, edit, seats } = view;
    if (!initial.pending && edit.seats !== seats) {
      const [kept, needed] = kit.seating.compact(session.seats, edit.seats);
      if (!kept) {
        notice(`Keep at least ${needed} seats for players and cards.`);
        return;
      }
    }
    if (edit.candidate && !selectSkinLink(initial, edit.candidate)) {
      notice('This skin does not match the current board.');
      return;
    }
    if (edit.candidate) {
      kit.files.include(edit.candidate.files);
    }
    close();
    initial.showFactionSheets = edit.sheets;
    const filterChanged = !!initial.allRulesets !== edit.scope;
    initial.allRulesets = edit.scope || undefined;
    if (initial.stage === 'draft') {
      initial.skin = edit.skin;
    }
    if (edit.seats !== seats) {
      actions.resize(edit.seats);
    }
    if (edit.changeRules) {
      actions.turn('rule');
    } else if (edit.source !== undefined) {
      actions.turn('supply', edit.source - sourceIndex(initial));
    } else if (filterChanged && initial.stage === 'welcome') {
      initial.page = 1;
      rulebooks.start('welcome');
      welcome.create(initial);
    }
  }

  function confirm(view: Dialog) {
    const { edit, initial, owner } = view;
    if (view.request || edit.custom) {
      notice('Load a skin to preview it first.');
      return;
    }
    if (edit.skin && edit.skin !== initial.skin && !view.texture) {
      notice(view.texture === false ? 'Waiting for the skin…' : 'Choose an available skin.');
      return;
    }
    if (edit.candidate?.skin !== edit.skin) {
      edit.candidate = undefined;
    }
    if (!owner.play) {
      confirmSetup(view);
      return;
    }
    edit.busy = true;
    notice('Applying changes…');
    live.apply(owner.play, initial, edit, (ok) => {
      if (!active(view)) {
        return;
      }
      edit.busy = false;
      if (ok) {
        close();
      } else {
        notice('The map is still moving or loading. Try again.');
      }
    });
  }

  function editOption(view: Dialog, key: string, id: string, color: PlayerColor) {
    const { initial, edit } = view;
    if (key === 'zoom' && view.image) {
      edit.zoom = !edit.zoom;
      draw(view);
    } else if (key === 'confirm') {
      confirm(view);
    } else if (key === 'sheets' || (key === 'scope' && filterAvailable(initial))) {
      const on = !edit[key];
      edit[key] = on;
      UI.setValue(key === 'scope' ? 'setupScope' : 'setupSheets', switchValue(on));
      UI.setAttribute(id, 'colors', on ? modal.selected : modal.grey);
    } else if ((key === 'more' || key === 'fewer') && !initial.pending && !view.owner.play) {
      edit.seats = Math.max(2, Math.min(seatColors.length, edit.seats + (key === 'more' ? 1 : -1)));
      UI.setValue('setupSeatCount', String(edit.seats));
    } else if (key === 'load') {
      load(view, color);
    } else if (key === 'skinPrev' || key === 'skinNext') {
      chooseSkin(view, key);
    } else if (initial.stage === 'draft') {
      editDraft(view, key);
    }
  }

  function editDraft(view: Dialog, key: string) {
    const { initial, edit } = view;
    const state = initial as ActiveDraft;
    if (key === 'rulesets') {
      view.request = undefined;
      edit.custom = false;
      edit.candidate = undefined;
      edit.skin = initial.skin;
      edit.source = undefined;
      edit.changeRules = true;
      draw(view);
    } else if (
      missing(state) &&
      (key === 'sourcePrev' || key === 'sourceNext' || (key === 'retry' && state.failedExtra))
    ) {
      const length = state.catalogue.rulesets.length + 1;
      const step = key === 'retry' ? 0 : key === 'sourcePrev' ? -1 : 1;
      edit.source = ((edit.source ?? sourceIndex(state)) + step + length) % length;
      draw(view);
    }
  }

  function allowed(player: Player, id: string) {
    return (
      opened &&
      active(opened) &&
      !opened.edit.busy &&
      (player.host || player.seated) &&
      id.startsWith('setupOption_') &&
      id.endsWith('_' + serial)
    );
  }

  function input(player: Player, value: string, id: string) {
    if (allowed(player, id) && opened?.edit.custom && id === 'setupOption_link_' + serial) {
      if (opened.request?.color === player.color && opened.request.link !== value) {
        opened.request = undefined;
        notice('Click Load to preview this link.');
      }
      opened.links[player.color] = value;
    }
  }

  function submit(player: Player, value: string, id: string) {
    input(player, value, id);
    if (allowed(player, id) && opened && id === 'setupOption_link_' + serial) {
      load(opened, player.color);
    }
  }

  function choose(player: Player, id: string) {
    const view = opened;
    if (!view || !allowed(player, id)) {
      return;
    }
    const key = id.slice('setupOption_'.length, -String(serial).length - 1);
    if (key === 'cancel') {
      close();
      return;
    }
    if (session.state.busy || UI.loading || (view.initial.stage === 'draft' ? draft.held() : welcome.held())) {
      return;
    }
    actions.protect(() => editOption(view, key, id, player.color));
  }

  return { open, close, choose, tick, input, submit, reset };
}
