import { missing } from './draftControls';
import { modal, modalFrame, modalHeader, modalRule, xmlLabel } from './modal';
import type { ActiveDraft, SetupState } from './sessionCatalogue';
import type { SkinCandidate } from './skinLink';

export const panel = 'setupOptions';
const { ink, gold, muted, neutral, selected, accent } = modal;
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

function acceptsCustomSkin({ skinFingerprint, preview }: SetupState) {
  return skinFingerprint && skinFingerprint === preview?.model?.skinFingerprint;
}

export function skinChoices(state: SetupState, edit: Choices) {
  const choices: SkinChoice[] = ['classic'];
  const loaded = edit.candidate?.skin;
  for (const skin of state.skins ?? []) {
    if (skin.id !== loaded?.id) {
      choices.push(skin);
    }
  }
  if (!acceptsCustomSkin(state)) {
    return choices;
  }
  choices.push('custom');
  if (loaded) {
    choices.push(loaded);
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

const switches = {
  on: { value: 'On', style: selected },
  off: { value: 'Off', style: neutral },
};

export function switchView(on: boolean) {
  return on ? switches.on : switches.off;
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
  /**
   * Stock skins supply relief shading.
   * A custom skin supplies its own colours.
   */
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

function optionRows(state: SetupState, edit: Choices) {
  const draft = state.stage === 'draft' ? (state as ActiveDraft) : undefined;
  const setup = !!draft || state.stage === 'welcome';
  const source = draft && missing(draft);
  const scope = !!filterAvailable(state);
  const board = setup || !!state.board;
  const skins = skinChoices(state, edit);
  /* Always reserve the link row when custom skins are available so the arrows stay under the pointer. */
  const optional = [board, setup, scope, !!source, skins.includes('custom')];
  const count = 1 + optional.filter((shown) => shown).length;
  return { draft, setup, source, scope, board, skins, count };
}

function panelSize(count: number, preview: SetupState['preview'], edit: Choices) {
  const width = preview ? 750 : 504;
  const height = edit.changeRules ? 184 : Math.max(166 + count * 52, preview ? 414 : 0);
  return { width, height, top: height / 2, left: (504 - width) / 2 };
}

type Box = [x: number, y: number, width: number];
type Label = { id?: string; color: string; size: number };
const plainLabel: Label = { color: ink, size: 18 };
const seatArrows = { prev: 'fewer', next: 'more', left: '−', right: '+' };
const skinArrows = { prev: 'skinPrev', next: 'skinNext', left: '‹', right: '›' };
const sourceArrows = { prev: 'sourcePrev', next: 'sourceNext', left: '‹', right: '›' };

export function renderOptions(state: SetupState, edit: Choices, serial: number, texture?: string | false) {
  const preview = state.preview;
  if (edit.zoom && preview?.model?.image) {
    const title = edit.skin && !texture ? 'Classic' : skinName(state, edit);
    return overlay(570, 626, modalHeader(516, 313, title) + mapPreview(edit, serial, texture));
  }
  const { draft, setup, source, scope, board, skins, count } = optionRows(state, edit);
  const { width, height, top, left } = panelSize(count, preview, edit);
  const title = { text: edit.changeRules ? 'Change ruleset?' : 'Options', id: 'setupTitle' };
  const note = { text: message(edit, texture), id: 'setupHint' };
  const xml = [modalHeader(width - 56, top, title, note)];

  function text(value: string, [x, y, width]: Box, { id, color, size }: Label = plainLabel) {
    xml.push(`<Text ${id ? 'id="' + id + '"' : ''} position="${x} ${y} 0" width="${width}" height="38"
    alignment="${id ? 'MiddleCenter' : 'MiddleLeft'}" fontSize="${size}" color="${color}" resizeTextForBestFit="true"
    resizeTextMinSize="12" resizeTextMaxSize="${size}" raycastTarget="false">${xmlLabel(value)}</Text>`);
  }

  function button(action: string, label: string, [x, y, width]: Box, style = neutral) {
    xml.push(`<Button id="setupOption_${action}_${serial}" onClick="setupOption" position="${x} ${y} 0" width="${width}" height="36"
    ${style.xml} fontSize="${width < 50 ? 24 : 17}">${label}</Button>`);
  }

  let y = (count - 1) * 26 - 8;
  function toggle(key: string, id: string, name: string, on: boolean) {
    text(name, [-105, y, 238]);
    const { value, style } = switchView(on);
    button(key, '', [165, y, 118], style);
    text(value, [165, y, 116], { id, color: style.textColor, size: 17 });
    y -= 52;
  }

  function selector(label: string, value: string, id: string, arrows?: typeof seatArrows) {
    text(label, [-121, y, 206]);
    if (arrows) {
      button(arrows.prev, arrows.left, [4, y, 38]);
      button(arrows.next, arrows.right, [205, y, 38]);
    }
    text(value, [105, y, arrows ? 151 : 239], { id, color: arrows ? gold : muted, size: 18 });
    y -= 52;
  }

  function skinSettings() {
    if (board) {
      selector('Map skin', skinName(state, edit), 'setupSkin', skins.length > 1 ? skinArrows : undefined);
    }
    if (edit.custom) {
      xml.push(`<InputField id="setupOption_link_${serial}" onValueChanged="setupSkinInput" onSubmit="submitSkinLink"
        position="-48 ${y} 0" width="352" height="36" characterLimit="256" fontSize="16"
        color="#FFFDF7" textColor="${modal.background}" placeholder="https://dune.zone/assets/skin/…"/>`);
      button('load', 'Load', [181, y, 86]);
      y -= 52;
    }
  }

  function sourceSelector() {
    if (!source || !draft) {
      return;
    }
    const retry = draft.failedExtra && edit.source === undefined;
    if (retry) {
      button('retry', 'Retry', [105, y, 145]);
    }
    const name =
      edit.source !== undefined ? draft.catalogue.rulesets[edit.source - 1]?.name : draft.supplement?.ruleset.name;
    selector(source, retry ? '' : (name ?? 'None'), 'setupSource', sourceArrows);
  }

  function showPreview() {
    if (preview?.model?.image) {
      xml.push(mapPreview(edit, serial, texture));
    } else if (preview) {
      text(preview.loading ? 'Loading map…' : 'Preview unavailable', [242, 0, 210], {
        id: 'setupMapStatus',
        color: muted,
        size: 16,
      });
    }
  }

  function settings() {
    xml.push(`<Panel position="${left} 0 0" width="448" height="${height}" raycastTarget="false">`);
    if (state.pending) {
      selector('Seats', 'Resume the saved game first', 'setupSeatCount');
    } else if (setup) {
      selector('Seats', String(edit.seats), 'setupSeatCount', seatArrows);
    }
    toggle('sheets', 'setupSheets', 'Show faction sheets', edit.sheets);
    if (scope) {
      toggle('scope', 'setupScope', 'Show all rulesets', edit.scope);
    }
    skinSettings();
    sourceSelector();
    xml.push('</Panel>');
    showPreview();
    if (draft) {
      button('rulesets', 'Change ruleset', [left - 135, 32 - top, 178]);
    }
  }

  if (!edit.changeRules) {
    settings();
  }
  xml.push(modalRule(width - 56, 66 - top));
  button('cancel', 'Cancel', [36 - left, 32 - top, 112]);
  button('confirm', 'Confirm', [165 - left, 32 - top, 118], accent);
  return overlay(width, height, xml.join(''));
}
