import { missing } from './draftControls';
import { modal, modalFrame, modalHeader, modalRule, xmlLabel } from './modal';
import type { ActiveDraft, SetupState } from './sessionCatalogue';
import type { SkinCandidate } from './skinLink';

export const panel = 'setupOptions';
const { ink, gold, muted, grey, selected, accent } = modal;
const hint = 'Everyone can edit. Confirm to apply changes.';

export type Choices = {
  seats: number;
  sheets: boolean;
  scope: boolean;
  skin?: SetupState['skin'];
  source?: number;
  custom?: boolean;
  candidate?: SkinCandidate;
  changeRules?: boolean;
  zoom?: boolean;
  busy?: boolean;
};

export function filterAvailable(state: SetupState) {
  return state.catalogue?.rulesets.some((rule) => rule.ready !== true);
}

type SkinChoice = 'classic' | 'custom' | NonNullable<Choices['skin']>;

export function skinChoices(state: SetupState, edit: Choices) {
  const choices: SkinChoice[] = ['classic'];
  const loaded = edit.candidate?.skin;
  for (const skin of state.skins ?? []) {
    if (skin.id !== loaded?.id) {
      choices.push(skin);
    }
  }
  if (state.skinFingerprint && state.skinFingerprint === state.preview?.model?.skinFingerprint) {
    choices.push('custom');
    if (loaded) {
      choices.push(loaded);
    }
  }
  return choices;
}

function skinName(state: SetupState, edit: Choices) {
  if (state.stage === 'welcome') {
    return 'Choose a ruleset first';
  }
  if (edit.custom) {
    return 'Custom';
  }
  return state.board ? (edit.skin?.name ?? 'Classic') : 'No map';
}

export function switchValue(on: boolean) {
  return on ? 'On' : 'Off';
}

function overlay(width: number, height: number, content: string) {
  return `<Panel id="${panel}" width="100%" height="100%" color="${modal.backdrop}" raycastTarget="true">
     ${modalFrame(width, height, content)}</Panel>`;
}

function mapPreview(edit: Choices, serial: number, texture?: string | false) {
  const size = edit.zoom ? 516 : 210;
  const x = edit.zoom ? 0 : 242;
  const y = edit.zoom ? 0 : 8;
  const bounds = `position="${x} ${y} 0" width="${size}" height="${size}" raycastTarget="false"`;
  // Stock skins supply relief shading. A custom skin supplies its own colours.
  const tint = edit.skin?.shading ? '#97653268' : '#FFFFFF';
  const label = edit.zoom ? 'Back to Options' : 'Click to enlarge';
  return `<Image id="setupMap" image="setupMapBase" ${bounds}/>
    ${texture ? `<Image id="setupMapTexture" image="setupMapFinish" ${bounds} color="${tint}"/>` : ''}
    <Button id="setupOption_zoom_${serial}" onClick="setupOption" position="${x} ${y - 10} 0" width="${size}" height="${size + 32}"
      colors="#FFFFFF00|#FFFFFF10|#FFF4DC26|#00000000"/>
    <Image image="setupMapMask" ${bounds} color="${modal.background}"/>
    <Text position="${x} ${y - size / 2 - 17} 0" width="${size}" height="28" fontSize="15" color="${muted}"
      raycastTarget="false">${label}</Text>`;
}

function message(edit: Choices, texture?: string | false) {
  if (edit.busy) {
    return 'Applying the new skin…';
  }
  if (edit.changeRules) {
    return 'Confirm to clear the draft and choose another ruleset.';
  }
  if (edit.skin && !texture) {
    return texture === false ? 'Loading skin…' : 'Skin unavailable. Showing Classic.';
  }
  if (edit.custom) {
    return 'Paste a Dune Zone skin link and click Load to preview it.';
  }
  return hint;
}

export function renderOptions(state: SetupState, edit: Choices, serial: number, texture?: string | false) {
  const draft = state.stage === 'draft' ? (state as ActiveDraft) : undefined;
  const setup = draft || state.stage === 'welcome';
  const source = draft && missing(draft);
  const preview = state.preview;
  const board = setup || state.board;
  const note = message(edit, texture);
  if (edit.zoom && preview?.model?.image) {
    const title = edit.skin && !texture ? 'Classic' : skinName(state, edit);
    return overlay(570, 626, modalHeader(516, 313, title) + mapPreview(edit, serial, texture));
  }
  const skins = skinChoices(state, edit);
  /* Keep the arrows under the pointer when the link field appears. */
  const rows =
    1 +
    (board ? 1 : 0) +
    (setup ? 1 : 0) +
    (filterAvailable(state) ? 1 : 0) +
    (source ? 1 : 0) +
    (skins.includes('custom') ? 1 : 0);
  const width = preview ? 750 : 504;
  const height = edit.changeRules ? 184 : Math.max(166 + rows * 52, preview ? 414 : 0);
  const top = height / 2;
  const xml = [
    modalHeader(width - 56, top, edit.changeRules ? 'Change ruleset?' : 'Options', note, 'setupTitle', 'setupHint'),
  ];
  const left = (504 - width) / 2;
  function text(value: string, x: number, y: number, width: number, color = ink, size = 18, id?: string) {
    xml.push(`<Text ${id ? 'id="' + id + '"' : ''} position="${x} ${y} 0" width="${width}" height="38"
    alignment="${id ? 'MiddleCenter' : 'MiddleLeft'}" fontSize="${size}" color="${color}" resizeTextForBestFit="true"
    resizeTextMinSize="12" resizeTextMaxSize="${size}" raycastTarget="false">${xmlLabel(value)}</Text>`);
  }

  function button(action: string, label: string, x: number, y: number, width: number, colors = grey) {
    xml.push(`<Button id="setupOption_${action}_${serial}" onClick="setupOption" position="${x} ${y} 0" width="${width}" height="36"
    colors="${colors}" textColor="${colors === accent ? modal.background : ink}" fontSize="${width < 50 ? 24 : 17}">${label}</Button>`);
  }

  let y = (rows - 1) * 26 - 8;
  function toggle(key: string, id: string, name: string, on: boolean) {
    text(name, -105, y, 238);
    button(key, '', 165, y, 118, on ? selected : grey);
    text(switchValue(on), 165, y, 116, ink, 17, id);
    y -= 52;
  }

  function selector(label: string, value: string, id: string, prev?: string, next?: string) {
    text(label, -121, y, 206);
    const active = prev && next;
    if (active) {
      button(prev, prev === 'fewer' ? '−' : '‹', 4, y, 38);
      button(next, next === 'more' ? '+' : '›', 205, y, 38);
    }
    text(value, 105, y, active ? 151 : 239, active ? gold : muted, 18, id);
    y -= 52;
  }

  function settings() {
    xml.push(`<Panel position="${left} 0 0" width="448" height="${height}" raycastTarget="false">`);
    if (state.pending) {
      selector('Seats', 'Resume the saved game first', 'setupSeatCount');
    } else if (setup) {
      selector('Seats', String(edit.seats), 'setupSeatCount', 'fewer', 'more');
    }
    toggle('sheets', 'setupSheets', 'Show faction sheets', edit.sheets);
    if (filterAvailable(state)) {
      toggle('scope', 'setupScope', 'Show all rulesets', edit.scope);
    }
    if (board) {
      if (skins.length > 1) {
        selector('Map skin', skinName(state, edit), 'setupSkin', 'skinPrev', 'skinNext');
      } else {
        selector('Map skin', skinName(state, edit), 'setupSkin');
      }
    }
    if (edit.custom) {
      xml.push(`<InputField id="setupOption_link_${serial}" onValueChanged="setupSkinInput" onSubmit="submitSkinLink"
        position="-48 ${y} 0" width="352" height="36" characterLimit="256" fontSize="16"
        color="#FFFDF7" textColor="${modal.background}" placeholder="https://dune.zone/assets/skin/…"/>`);
      button('load', 'Load', 181, y, 86);
      y -= 52;
    }
    if (source && draft) {
      const retry = draft.failedExtra && edit.source === undefined;
      if (retry) {
        button('retry', 'Retry', 105, y, 145);
      }
      const name =
        edit.source !== undefined ? draft.catalogue.rulesets[edit.source - 1]?.name : draft.supplement?.ruleset.name;
      selector(source, retry ? '' : (name ?? 'None'), 'setupSource', 'sourcePrev', 'sourceNext');
    }
    xml.push('</Panel>');
    if (preview) {
      if (preview.model?.image) {
        xml.push(mapPreview(edit, serial, texture));
      } else {
        text(preview.loading ? 'Loading map…' : 'Preview unavailable', 242, 0, 210, muted, 16, 'setupMapStatus');
      }
    }
    if (draft) {
      button('rulesets', 'Change ruleset', left - 135, 32 - top, 178);
    }
  }

  if (!edit.changeRules) {
    settings();
  }
  xml.push(modalRule(width - 56, 66 - top));
  button('cancel', 'Cancel', 36 - left, 32 - top, 112);
  button('confirm', 'Confirm', 165 - left, 32 - top, 118, accent);
  return overlay(width, height, xml.join(''));
}
