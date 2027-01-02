import { seatColors } from '../seatColors';
import { missing } from './draftControls';
import { filterAvailable, panel, renderOptions, skinChoices, switchView } from './optionsView';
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

function canEdit(state: Session['state']) {
  if (state.busy || state.restoring) {
    return false;
  }
  if (state.play) {
    return !state.play.queue;
  }
  return !!state.catalogue && (state.stage === 'welcome' || state.stage === 'draft');
}

function selectedTexture({ initial, edit }: Dialog) {
  return edit.skin && initial.preview?.ready.get(edit.skin);
}

function previewChanged(view: Dialog) {
  const { preview } = view.initial;
  if (view.loading !== preview?.loading || view.image !== preview?.model?.image) {
    return true;
  }
  return view.texture !== selectedTexture(view);
}

function selectedSkinIndex(skins: ReturnType<typeof skinChoices>, { skin, custom }: Choices) {
  if (!skin) {
    return skins.indexOf(custom ? 'custom' : 'classic');
  }
  return skins.findIndex((item) => typeof item !== 'string' && item.id === skin.id);
}

function setSeats(edit: Choices, count: number) {
  edit.seats = count;
  UI.setValue('setupSeatCount', String(count));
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
    view.texture = selectedTexture(view);
    const assets: CustomAsset[] = [];
    if (view.image && !edit.changeRules) {
      assets.push({ name: 'setupMapBase', url: view.image });
      if (view.texture) {
        assets.push({ name: 'setupMapFinish', url: view.texture });
      }
      assets.push({ name: 'setupMapMask', url: kit.files.url('/obj/table/map-mask.png') });
    }
    /* A redraw retires callbacks from guests who still see the previous layout. */
    serial++;
    prompt.mount(renderOptions(initial, edit, serial, view.texture), entering && [panel], assets);
  }

  function open() {
    const { state } = session;
    if (!canEdit(state) || live.busy()) {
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

  function syncSeats(view: Dialog) {
    if (view.edit.zoom || view.initial.pending) {
      return;
    }
    if (view.seats !== session.seats.length) {
      view.seats = session.seats.length;
      setSeats(view.edit, view.seats);
    }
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
    syncSeats(view);
    if (!previewChanged(view)) {
      return;
    }
    /* The board and the ruleset can come from different cache generations. */
    const model = view.initial.preview?.model;
    if (model && view.initial.skinFingerprint !== model.skinFingerprint) {
      view.edit.skin = undefined;
      view.edit.candidate = undefined;
      view.edit.custom = false;
    }
    draw(view);
  }

  function load(view: Dialog, color: PlayerColor) {
    if (!view.edit.custom || view.request) {
      return;
    }
    const { board, skinFingerprint } = view.initial;
    if (!board) {
      return;
    }
    const request = { color, link: view.links[color] ?? '', boardSlug: board.slug, skinFingerprint };
    view.request = request;
    notice('Loading skin…');
    loadSkinLink(actions.get, kit.pieces, request, (result) => {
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
    const index = selectedSkinIndex(skins, edit);
    const step = key === 'skinPrev' ? -1 : 1;
    const next = skins[(index + step + skins.length) % skins.length];
    view.request = undefined;
    view.links = {};
    edit.custom = next === 'custom';
    edit.skin = typeof next === 'string' ? undefined : next;
    loadSkinPreview(kit.pieces, preview, edit.skin);
    draw(view);
  }

  function prepareSetup({ initial, edit, seats }: Dialog) {
    if (!initial.pending && edit.seats !== seats) {
      const [kept, needed] = kit.seating.compact(session.seats, edit.seats);
      if (!kept) {
        notice(`Keep at least ${needed} seats for players and cards.`);
        return false;
      }
    }
    if (edit.candidate) {
      if (!selectSkinLink(initial, edit.candidate)) {
        notice('This skin does not match the current board.');
        return false;
      }
      kit.files.include(edit.candidate.files);
    }
    return true;
  }

  function confirmSetup(view: Dialog) {
    if (!prepareSetup(view)) {
      return;
    }
    const { initial, edit, seats } = view;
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

  function skinReady(view: Dialog) {
    const { edit, initial } = view;
    if (view.request || edit.custom) {
      notice('Load a skin to preview it first.');
      return false;
    }
    if (!edit.skin || edit.skin === initial.skin) {
      return true;
    }
    if (view.texture) {
      return true;
    }
    notice(view.texture === false ? 'Waiting for the skin…' : 'Choose an available skin.');
    return false;
  }

  function confirm(view: Dialog) {
    if (!skinReady(view)) {
      return;
    }
    const { edit, initial, owner } = view;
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

  function toggle({ initial, edit }: Dialog, key: 'sheets' | 'scope', id: string) {
    if (key === 'scope' && !filterAvailable(initial)) {
      return;
    }
    const on = !edit[key];
    edit[key] = on;
    const label = key === 'scope' ? 'setupScope' : 'setupSheets';
    const { value, style } = switchView(on);
    UI.setValue(label, value);
    UI.setAttribute(label, 'color', style.textColor);
    UI.setAttribute(id, 'colors', style.colors);
  }

  function editSetup(view: Dialog, key: string) {
    if (key === 'more' || key === 'fewer') {
      if (view.initial.pending || view.owner.play) {
        return;
      }
      const count = view.edit.seats + (key === 'more' ? 1 : -1);
      setSeats(view.edit, Math.max(2, Math.min(seatColors.length, count)));
    } else if (view.initial.stage === 'draft') {
      editDraft(view, key);
    }
  }

  function editDraft(view: Dialog, key: string) {
    const { initial, edit } = view;
    if (key === 'rulesets') {
      view.request = undefined;
      edit.custom = false;
      edit.candidate = undefined;
      edit.skin = initial.skin;
      edit.source = undefined;
      edit.changeRules = true;
      draw(view);
      return;
    }
    const state = initial as ActiveDraft;
    if (!missing(state)) {
      return;
    }
    let source = edit.source ?? sourceIndex(state);
    if (key === 'sourcePrev') {
      source--;
    } else if (key === 'sourceNext') {
      source++;
    } else if (key !== 'retry' || !state.failedExtra) {
      return;
    }
    const length = state.catalogue.rulesets.length + 1;
    edit.source = (source + length) % length;
    draw(view);
  }

  function editOption(view: Dialog, key: string, id: string, color: PlayerColor) {
    if (key === 'confirm') {
      confirm(view);
    } else if (key === 'load') {
      load(view, color);
    } else if (key === 'zoom' && view.image) {
      view.edit.zoom = !view.edit.zoom;
      draw(view);
    } else if (key === 'skinPrev' || key === 'skinNext') {
      chooseSkin(view, key);
    } else if (key === 'sheets' || key === 'scope') {
      toggle(view, key, id);
    } else {
      editSetup(view, key);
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

  function editLink(player: Player, value: string, id: string) {
    const view = opened;
    if (!view?.edit.custom || id !== 'setupOption_link_' + serial) {
      return undefined;
    }
    if (!allowed(player, id)) {
      return undefined;
    }
    if (view.request?.color === player.color && view.request.link !== value) {
      view.request = undefined;
      notice('Click Load to preview this link.');
    }
    view.links[player.color] = value;
    return view;
  }

  function input(player: Player, value: string, id: string) {
    editLink(player, value, id);
  }

  function submit(player: Player, value: string, id: string) {
    const view = editLink(player, value, id);
    if (view) {
      load(view, player.color);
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
    if (session.state.busy || UI.loading) {
      return;
    }
    const held = view.initial.stage === 'draft' ? draft.held() : welcome.held();
    if (!held) {
      actions.protect(() => editOption(view, key, id, player.color));
    }
  }

  return { open, close, choose, tick, input, submit, reset };
}
