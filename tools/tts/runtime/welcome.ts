import { run, wrap } from './animation';
import { site } from './files';
import { hasHolder } from './hands';
import { stripMarkup } from './label';
import { home } from './motion';
import { coverLabel } from './rulebooksTitle';
import { transform } from './tableGeometry';
import type { createTableKit } from './tableKit';
import { vector } from './vector';
import { catalogueLayout, coverUrl } from './welcomeLayout';
import type { Ruleset, WelcomeState } from './welcomeLayout';
import { createWelcomeTransition } from './welcomeTransition';

type Services = Pick<ReturnType<typeof createTableKit>, 'pieces' | 'table' | 'files' | 'flat' | 'lettering'>;
type Book = { rule: Ruleset; index: number; label: GObject; arriving?: boolean };
type Coin = { title: string; step: number };
type Entry = { object: GObject; x: number; y: number; z: number } & (Book | Coin);
type Choice = number | 'retry' | undefined;
export type Preview = { rule: Ruleset; direction: number };

const permission = 'If TTS asks, the host must allow web requests\nto dune.zone so the table can load the rulesets.';
const browse = 'Turn to show all rulebooks   ·   Flip to play';
const parchment = '#DACDAF';
const prefix = 'dz:welcome:';

function put(data: GObjectData, tag = 'desk') {
  const fixed = tag === 'desk';
  data.GMNotes = prefix + tag;
  data.Hands = false;
  data.Sticky = false;
  data.Grid = false;
  data.Snap = false;
  data.Locked = fixed || data.Locked === true;
  data.DragSelectable = false;
  data.Tooltip = !fixed;
  const object = spawnObjectData({ data });
  if (fixed) {
    object.interactable = false;
  }
  return object;
}

export function createWelcome({ pieces, table, files, flat, lettering }: Services, defaults: readonly string[]) {
  const { tint, model } = pieces;
  let entries: Partial<Record<string, Entry>> = {};
  let status: GObject | undefined;
  let active: WelcomeState | undefined;
  let sign: GObject | undefined;
  let heading: GObject | undefined;
  type Control = { piece: GObject; caption: GObject; x: number; z: number };
  let panel: Control[] = [];
  let expanded = false;
  const transition = createWelcomeTransition(table.onlyFor);
  let gathering: number | undefined;
  let bannerZ = 6.9;
  let pages = 1;

  function text(title: string, size: number, x: number, y: number, z: number, ink = parchment) {
    return {
      Name: '3DText',
      Transform: { ...transform(x, y, z, 0, 1, 1, 1), rotX: 90 },
      Text: { Text: title, fontSize: size, colorstate: tint(ink) },
    } satisfies GObjectData;
  }

  function cloth() {
    const scale = 11.5 / 308.4;
    sign = put({
      Name: 'Custom_Model',
      Transform: transform(-5.75, 0.52, bannerZ + 0.24 - 33.95 * scale, 180, scale, 0.007, scale),
      ColorDiffuse: tint(parchment),
      CustomMesh: {
        MeshURL: model('/obj/books/logo.obj'),
        MaterialIndex: 3,
        TypeIndex: 4,
        Convex: false,
        CastShadows: false,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
    });
    const { heading: header, instruction } = lettering;
    heading = put(text('Choose a ruleset', header.size, 0, 0.53, bannerZ - 2.07, header.ink));
    status = put(text('', instruction.size, 0, 0.54, -bannerZ - 0.58, instruction.ink));
  }

  function message(value: string) {
    if (status && !status.isDestroyed()) {
      status.TextTool?.setValue(value);
    }
  }

  function reading(title?: string) {
    if (!active || active.busy) {
      return;
    }
    for (const piece of [sign, heading]) {
      if (piece && !piece.isDestroyed()) {
        if (title !== undefined) {
          table.onlyFor(piece);
        } else {
          piece.setInvisibleTo([]);
        }
      }
    }
    message(title === undefined ? browse : stripMarkup(title, '') + '   ·   Turn to close   ·   Flip to play');
  }

  function square(part: 'base' | 'cover', image: string, pose: GObjectData['Transform']): GObjectData {
    return {
      Name: 'Custom_Model',
      Transform: pose,
      ColorDiffuse: tint('#FFFFFF'),
      HideWhenFaceDown: false,
      Tooltip: false,
      Hands: false,
      CustomMesh: {
        MeshURL: model('/obj/ruleset/' + part + '.obj'),
        DiffuseURL: image,
        ColliderURL: model('/obj/ruleset/collider.obj'),
        Convex: true,
        MaterialIndex: 3,
        TypeIndex: 0,
        CastShadows: true,
        CustomShader: { SpecularIntensity: 0, SpecularSharpness: 2, FresnelStrength: 0 },
      },
    };
  }

  function ruleset(rule: Ruleset, index: number, x: number, z: number, delay?: number) {
    const y = 0.635;
    const data = square('base', files.url('/obj/table/rail.png'), transform(x, y, z, 0, 1, 1, 1));
    data.ChildObjects = [square('cover', coverUrl(files, defaults, rule, index), transform(0, 0, 0, 0, 1, 1, 1))];
    data.Nickname = rule.name;
    data.Description =
      'Turn to show all rulebooks. Turn again to close them. Flip to play.\n' + site + '/rulesets/' + rule.slug;
    let caption: GObjectData | undefined = lettering.caption(rule.name, 6.7, 0.008, x, z - 3.62);
    if (!caption) {
      const { title, size } = coverLabel(rule.name);
      caption = text(title, size, x, 0.54, z - 3.62);
    }
    const label = put(caption);
    const arriving = delay !== undefined && Time?.time !== undefined;
    if (arriving) {
      data.Locked = true;
      data.Transform.posY = -3;
    }
    const tag = 'book:' + index;
    const object = put(data, tag);
    const item: Entry = { object, x, y, z, rule, index, label, arriving };
    entries[prefix + tag] = item;
    if (!arriving) {
      return;
    }
    object.interactable = false;
    run(
      delay,
      0.48,
      (t) => {
        if (!item.arriving || entries[prefix + tag] !== item || object.isDestroyed()) {
          return false;
        }
        object.setPosition(vector(x, y + (1 - t) * 2.1, z + (1 - t) * 1.25));
        object.setRotation(vector(-18 * (1 - t), 0, 0));
        return undefined;
      },
      () => {
        item.arriving = false;
        object.setLock(false);
        object.interactable = !active?.busy;
      }
    );
  }

  function landed(): LuaMultiReturn<[boolean, number, number]> {
    let ready = 0;
    let total = 0;
    for (const item of Object.values(entries)) {
      if (item && 'index' in item && !item.object.isDestroyed()) {
        total++;
        if (!item.arriving) {
          ready++;
        }
      }
    }
    return $multi(ready === total, ready, total);
  }

  function coin(title: string, x: number, z: number, step: number) {
    const tag = 'coin:' + step;
    const object = put(
      {
        Name: 'backgammon_piece_white',
        Nickname: title,
        ColorDiffuse: tint('#BD9D62'),
        Transform: transform(x, 0.96, z, 0, 2.2, 1.45, 2.2),
      },
      tag
    );
    entries[prefix + tag] = { object, step, title, x, z, y: 0.96 };
    const symbol = step === 0 ? '/vector/icon/turn.svg' : '/vector/generic/arrowhead-triangle.svg';
    pieces.relief(object, symbol, 1.27, 0.165, tint('#261811'), step * 90);
  }

  function enableChoices(enabled: boolean) {
    for (const item of Object.values(entries)) {
      if (item && !item.object.isDestroyed()) {
        item.object.interactable = enabled;
      }
    }
    for (const { piece } of panel) {
      if (!piece.isDestroyed()) {
        piece.interactable = enabled;
      }
    }
  }

  function gather(index: number) {
    gathering = index;
    for (const { piece, caption } of panel) {
      transition.conceal(piece);
      transition.conceal(caption);
    }
    for (const item of Object.values(entries)) {
      if (item && 'index' in item) {
        item.arriving = false;
        transition.conceal(item.label);
        transition.gather(item.object, item.index === index);
      } else if (item) {
        transition.conceal(item.object);
      }
    }
  }

  function resetBooks() {
    gathering = undefined;
    for (const item of Object.values(entries)) {
      if (item && 'index' in item && !item.object.isDestroyed() && !hasHolder(item.object.held_by_color)) {
        item.object.setScale(vector(1, 1, 1));
        item.object.setPosition(vector(item.x, item.y, item.z));
        item.object.setRotation(vector(0, 0, 0));
        item.object.setLock(false);
      }
    }
    transition.clear(true);
    if (active && panel.some(({ piece, caption }) => piece.isDestroyed() || caption.isDestroyed())) {
      options(active);
    }
  }

  function loading(label?: string, index?: number) {
    if (index !== undefined && !gathering && entries[prefix + 'book:' + index]) {
      gather(index);
    } else if (label === undefined && gathering) {
      resetBooks();
    }
    if (heading && !heading.isDestroyed()) {
      heading.TextTool?.setValue(label ?? (active?.catalogue ? 'Choose a ruleset' : 'Rulesets unavailable'));
    }
    const enabled = label === undefined;
    if (enabled && active && !active.catalogue && !entries[prefix + 'coin:0']) {
      coin('Flip to reload the catalogue', 0, -1.7, 0);
    }
    enableChoices(enabled);
  }

  function downloading() {
    loading('Loading rulesets');
    message('');
  }

  function sheetCaption(state: WelcomeState) {
    return 'Show faction sheets   ' + (state.showFactionSheets ? 'On' : 'Off');
  }

  function options(state: WelcomeState) {
    const previous = panel;
    panel = [];
    for (const { piece, caption } of previous) {
      if (!piece.isDestroyed()) {
        piece.destruct();
      }
      if (!caption.isDestroyed()) {
        caption.destruct();
      }
    }
    const z = -bannerZ - 2.5;
    function control(key: string, label: string, x: number, width: number) {
      const piece = put(flat.shape(x, z, width));
      piece.setGMNotes(prefix + key);
      const caption = put(flat.caption(label, x, z));
      panel.push({ piece, caption, x, z });
      flat.enable(piece);
    }
    if (!expanded) {
      control('options', 'Options', 0, 5);
      return;
    }
    const filter = state.catalogue?.rulesets.some((rule) => rule.ready !== true);
    control('sheets', sheetCaption(state), filter ? -6.35 : -2.05, 9.8);
    if (filter) {
      control('scope', 'Show all rulesets   ' + (state.allRulesets ? 'On' : 'Off'), 3.2, 8.5);
    }
    control('options', 'Done', filter ? 9.55 : 4.95, 3.4);
  }

  function held(except?: Entry) {
    return Object.values(entries).some(
      (entry) => entry && entry !== except && !entry.object.isDestroyed() && hasHolder(entry.object.held_by_color)
    );
  }

  function toggle(state: WelcomeState, object: GObject, color: PlayerColor) {
    if (!panel.some(({ piece }) => piece === object) || state !== active || state.busy || !table.participating(color)) {
      return undefined;
    }
    if (held()) {
      message('Set down the tokens first.');
      return undefined;
    }
    const key = object.getGMNotes();
    if (key === prefix + 'options') {
      expanded = !expanded;
      options(state);
      return false;
    }
    if (key === prefix + 'sheets') {
      state.showFactionSheets = !state.showFactionSheets;
      const { caption } = panel[0];
      if (!caption.isDestroyed()) {
        caption.TextTool?.setValue(sheetCaption(state));
      }
      return false;
    }
    state.page = 1;
    state.allRulesets = state.allRulesets ? undefined : true;
    return true;
  }

  function clear() {
    transition.clear();
    gathering = undefined;
    panel = [];
    expanded = false;
    entries = {};
    status = undefined;
    active = undefined;
    for (const object of getObjects()) {
      if ((object.getGMNotes() ?? '').startsWith(prefix)) {
        object.destruct();
      }
    }
  }

  function create(state: WelcomeState, keepOptions = false) {
    clear();
    expanded = keepOptions;
    active = state;
    const layout = catalogueLayout(state);
    const { covers, page } = layout;
    pages = layout.pages;
    bannerZ = layout.bannerZ;
    // Keep the saved page while the catalogue is loading.
    if (state.catalogue) {
      state.page = page;
    }
    cloth();
    if (state.catalogue) {
      options(state);
    }
    if (covers.length === 0) {
      if (state.busy) {
        loading('Connecting to dune.zone');
        message(permission);
        return;
      }
      coin('Flip to reload the catalogue', 0, -1.7, 0);
      message('No rulesets ready. Flip the coin to check again.');
      return;
    }
    for (const cover of covers) {
      ruleset(cover.rule, cover.index, cover.x, cover.z, cover.delay);
    }
    if (pages > 1) {
      coin('Previous rulesets', -13.6, -12.34, -1);
      coin('More rulesets', 13.6, -12.34, 1);
      message(browse + '     ·     ' + page + ' of ' + pages);
    } else {
      message(browse);
    }
  }

  function returnHome(object: GObject, item: Entry) {
    home(object, [item.x, item.y, item.z], [0, 0, 0], () => {
      if (active && !object.isDestroyed()) {
        object.interactable = !active.busy;
      }
    });
  }

  function choose(state: WelcomeState, item: Entry, color: PlayerColor, direction: number): Choice {
    if (state.busy || !table.participating(color)) {
      return undefined;
    }
    if (held(item)) {
      message('Set down the tokens first.');
      return undefined;
    }
    if ('index' in item) {
      return item.index;
    }
    if (item.step === 0) {
      return 'retry';
    }
    state.page = (((state.page ?? 1) - 1 + item.step * direction + pages) % pages) + 1;
    create(state);
    return undefined;
  }

  function locate(object: GObject) {
    const key = object.getGMNotes();
    const item = entries[key];
    if (item && item.object.getGUID() === object.getGUID()) {
      return { item, key };
    }
    return undefined;
  }

  function restore(item: Entry) {
    if (!('index' in item)) {
      coin(item.title, item.x, item.z, item.step);
      return;
    }
    if (!item.label.isDestroyed()) {
      item.label.destruct();
    }
    ruleset(item.rule, item.index, item.x, item.z);
  }

  function destroy(state: WelcomeState, object: GObject) {
    if (active !== state) {
      return undefined;
    }
    const previous = entries;
    const currentPanel = panel;
    if (panel.some(({ piece, caption }) => piece === object || caption === object)) {
      return Wait.frames(() => {
        if (active === state && currentPanel === panel && !gathering) {
          options(state);
        }
      }, 1);
    }
    const found = locate(object);
    if (!found) {
      return undefined;
    }
    const { item, key } = found;
    delete entries[key];
    Wait.frames(() => {
      if (active !== state || entries !== previous) {
        return;
      }
      restore(item);
      const replacement = entries[key];
      if (replacement && gathering !== undefined) {
        replacement.object.interactable = false;
        if ('index' in replacement) {
          transition.conceal(replacement.label);
          transition.gather(replacement.object, replacement.index === gathering);
        } else {
          transition.conceal(replacement.object);
        }
      }
    }, 1);
    return undefined;
  }

  function rotate(
    state: WelcomeState,
    object: GObject,
    spin: number,
    flip: number,
    color: PlayerColor,
    oldSpin: number,
    oldFlip: number
  ): LuaMultiReturn<[] | ['read', Preview] | [Choice]> {
    const found = locate(object);
    if (!found) {
      return $multi();
    }
    const { item, key } = found;
    Wait.frames(() => {
      if (!gathering && entries[key] === item && !object.isDestroyed() && !hasHolder(object.held_by_color)) {
        returnHome(object, item);
      }
    }, 16);
    const direction = flip === oldFlip && wrap(spin - oldSpin) > 180 ? -1 : 1;
    if (flip === oldFlip && 'index' in item) {
      if (spin !== oldSpin && !state.busy && table.participating(color)) {
        return $multi('read', { rule: item.rule, direction });
      }
      return $multi();
    }
    return $multi(choose(state, item, color, direction));
  }

  function drop(state: WelcomeState, color: PlayerColor, object: GObject) {
    if (gathering !== undefined) {
      const item = locate(object)?.item;
      if (item && 'index' in item && item.index === gathering) {
        transition.gather(object, true);
      }
      return undefined;
    }
    const button = panel.find(({ piece }) => piece === object);
    if (button) {
      home(object, [button.x, flat.y, button.z], [0, 0, 0]);
      return undefined;
    }
    const item = locate(object)?.item;
    if (item) {
      const p = object.getPosition();
      returnHome(object, item);
      if ('index' in item && Math.abs(p.x) < 15.1 && Math.abs(p.z - bannerZ) < 3.38) {
        return choose(state, item, color, 1);
      }
    }
    return undefined;
  }

  return {
    tick: transition.tick,
    permission,
    bannerZ: () => bannerZ,
    message,
    reading,
    landed,
    loading,
    downloading,
    toggle,
    clear,
    create,
    held,
    destroy,
    rotate,
    drop,
  };
}
