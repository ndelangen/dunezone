import { letters, usesOnly } from '../../../src/shared/ascii';
import type { Draft } from './draftTable';
import { site } from './files';
import type { EventActions, EventSession, EventState } from './sessionEvents';
import type { SessionModules } from './sessionModules';
import type { SwapState } from './swappingOffers';

const controls: Partial<Record<string, string>> = {
  'dz:welcome:options': 'options',
  'dz:draft:options': 'options',
  'dz:draft:scope': 'scope',
  'dz:draft:start': 'start',
  'dz:draft:random': 'random',
  'dz:swap:start': 'start',
  'dz:swap:redraft': 'redraft',
};

function drafting(state: EventState): state is EventState & Draft {
  return state.stage === 'draft';
}

export function swapping(state: EventState): state is EventState & SwapState {
  return state.stage === 'swap';
}

const find = '!find';
const spaces = ' \t\r\n\v\f';

/*
 * An empty search resets the draft.
 * Only the original command's ASCII whitespace separates words.
 */
export function searchTerm(text: string) {
  let start = find.length;
  let end = text.length;
  if (!text.startsWith(find) || (start < end && !spaces.includes(text[start]))) {
    return undefined;
  }
  while (start < end && spaces.includes(text[start])) {
    start++;
  }
  while (end > start && spaces.includes(text[end - 1])) {
    end--;
  }
  return text.slice(start, end);
}

/*
 * Chat may select a known catalogue record.
 * Its text never becomes a network destination.
 */
export function catalogueSlug(text: string, collection: 'factions' | 'rulesets') {
  const prefix = site + '/' + collection + '/';
  if (text.startsWith(prefix)) {
    const slug = text.slice(prefix.length, text.endsWith('/') ? -1 : text.length);
    if (usesOnly(slug, letters + '0123456789-')) {
      return slug;
    }
  }
  return undefined;
}

export type SetupEvents = ReturnType<typeof createSetupEvents>;
export function createSetupEvents(modules: SessionModules, session: EventSession, actions: EventActions) {
  const { welcome, draft, swapping: swap, rulebooks, kit, crestMenu } = modules;
  const { protect, turn, resize, message, get, rules, indexFor } = actions;
  const stages = { welcome, draft, swap };

  function press(object: GObject, key: string, color: PlayerColor) {
    const { state } = session;
    if (state.busy || object.isDestroyed() || !object.interactable || object.getLock()) {
      return;
    }
    kit.flat.flash(object);
    if (swapping(state)) {
      const next = swap.press(state, object);
      if (next) {
        turn(next);
      }
    } else if (drafting(state)) {
      if (!draft.isControl(object, key) || !kit.table.participating(color)) {
        return;
      }
      if (draft.held()) {
        draft.message('Set all crests down first.');
        return;
      }
      if (key === 'options') {
        actions.options.open();
        return;
      }
      if (key === 'random') {
        draft.draw(state);
        return;
      }
      if (key === 'scope') {
        draft.toggleScope(state);
        return;
      }
      turn(key);
    } else if (state.stage === 'welcome' && welcome.isOptions(object) && kit.table.participating(color)) {
      if (welcome.held()) {
        welcome.message('Set down the tokens first.');
        return;
      }
      actions.options.open();
    }
  }

  function control(object: GObject, color: PlayerColor, activate: boolean) {
    const key = controls[object.getGMNotes()];
    if (key) {
      if (activate) {
        protect(() => press(object, key, color));
      }
      return true;
    }
    return undefined;
  }

  function number(object: GObject, color: PlayerColor, count: number) {
    const { state } = session;
    if (state.stage === 'draft' && draft.isControl(object, 'options')) {
      if (!state.busy && kit.table.participating(color) && !draft.held()) {
        protect(() => resize(count));
      }
      return true;
    }
    return undefined;
  }

  function drop(color: PlayerColor, object: GObject) {
    const { state } = session;
    if (drafting(state)) {
      draft.drop(state, color, object);
    } else if (swapping(state)) {
      swap.drop(state, color, object);
    } else if (state.stage === 'welcome') {
      const key = welcome.drop(state, color, object);
      if (key !== undefined) {
        protect(() => turn(key));
      }
    }
  }

  function rotate(object: GObject, spin: number, flip: number, color: PlayerColor, oldSpin: number, oldFlip: number) {
    const { state } = session;
    if (drafting(state)) {
      const [key, step] = draft.rotate(state, object, spin, flip, color, oldSpin, oldFlip);
      if (key) {
        protect(() => turn(key, step));
      }
      return;
    }
    if (swapping(state)) {
      const key = swap.rotate(state, object, spin, flip, color, oldSpin, oldFlip);
      if (key === 'ready') {
        swap.whenReady(state, () => protect(() => turn('start')));
        return;
      }
      if (key) {
        protect(() => turn(key, undefined));
      }
      return;
    }
    if (state.stage === 'welcome') {
      const [key, step] = welcome.rotate(state, object, spin, flip, color, oldSpin, oldFlip);
      if (key === 'read') {
        rulebooks.preview(object, step, color, get);
        return;
      }
      if (key !== undefined) {
        protect(() => turn(key, undefined));
      }
    }
  }

  function searchFactions(object: GObject, color: PlayerColor, value: string, editing: boolean) {
    const { state } = session;
    if (!drafting(state) || !draft.isControl(object, 'search')) {
      return undefined;
    }
    if (!kit.table.participating(color) || state.busy || draft.held()) {
      return object.editInput({ index: 0, value: state.search });
    }
    protect(() => draft.search(state, value, editing));
    return undefined;
  }

  function draftChat(state: EventState & Draft, text: string, sender: Player): false | undefined {
    const term = searchTerm(text);
    if (term !== undefined) {
      protect(() => draft.search(state, term));
      return false;
    }
    const slug = catalogueSlug(text, 'factions');
    if (slug !== undefined && !draft.add(state, slug)) {
      printToColor('That variant is unavailable.', sender.color);
    }
    return undefined;
  }

  function onChat(text: string, sender: Player) {
    if (crestMenu.chat(text, sender)) {
      return false;
    }
    const { state } = session;
    if (state.play || state.busy || stages[state.stage!].held() || !(sender.host || sender.seated)) {
      return undefined;
    }
    if (drafting(state)) {
      return draftChat(state, text, sender);
    }
    if (state.stage !== 'welcome' || !state.catalogue) {
      return undefined;
    }
    const slug = catalogueSlug(text, 'rulesets');
    if (slug === undefined) {
      return undefined;
    }
    const index = indexFor(state.catalogue.rulesets, slug);
    if (index !== undefined) {
      rules(index);
    } else {
      message('That ruleset is unavailable.');
    }
    return undefined;
  }

  function onObjectStateChange(object: GObject, previous: string) {
    if (drafting(session.state)) {
      draft.stateChanged(session.state, object, previous);
    }
  }

  function destroy(object: GObject) {
    const { state } = session;
    if (drafting(state)) {
      draft.destroy(state, object);
    } else if (swapping(state)) {
      swap.destroy(state, object);
    } else if (state.stage === 'welcome') {
      welcome.destroy(state, object);
    }
  }

  return { control, number, drop, rotate, searchFactions, onChat, onObjectStateChange, destroy };
}
