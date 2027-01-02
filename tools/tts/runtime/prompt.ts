type Panels = Partial<Record<string, 'pending' | 'visible'>>;
let current: Panels = {};

export function available() {
  return Object.keys(current).length === 0;
}

export function owns(id: string) {
  return current[id] !== undefined;
}

function privateSetupPanel(id: string) {
  return id === 'predictionPad' || id.startsWith('stormPad_');
}

/* Private setup prompts can replace each other, but must wait for Options or a loading screen to close. */
export function setupAvailable() {
  return Object.keys(current).every((id) => privateSetupPanel(id));
}

function bidPanel(id: string) {
  return id === 'bidPayment' || id.startsWith('bidOptions_') || id.startsWith('bidJournal_');
}

/* Another phase can replace the global XML while a bid panel is fading. */
function mounted(id: string) {
  if (!bidPanel(id)) {
    return true;
  }
  const xml = UI.getXml?.();
  return xml === undefined || xml.includes(`id="${id}"`);
}

function entrance(id: string) {
  return bidPanel(id)
    ? 'active="false" showAnimation="FadeIn" animationDuration="0.16"'
    : 'active="false" showAnimation="Grow" animationDuration="0.22"';
}

function animate(xml: string, entering: string[], panels: Panels) {
  const marker = '<Panel id="';
  const parts = xml.split(marker);
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    const end = part.indexOf('"');
    if (end > 0) {
      const id = part.slice(0, end);
      const pending = entering.includes(id);
      panels[id] = pending ? 'pending' : 'visible';
      const start = pending ? entrance(id) : 'animationDuration="0.11"';
      parts[i] = `${id}" hideAnimation="FadeOut" ${start}${part.slice(end + 1)}`;
    }
  }
  return parts.join(marker);
}

function show(panels: Panels, ids: string[]) {
  if (panels !== current) {
    return;
  }
  for (const id of ids) {
    if (panels[id] === 'pending' && mounted(id)) {
      panels[id] = 'visible';
      UI.show(id);
    }
  }
}

/* TTS loads the XML asynchronously. Each redraw gets its own table so an
 * earlier show or hide can never act on the replacement panels. */
export function mount(xml: string, ids?: string[] | false, assets?: CustomAsset[] | false) {
  const entering = ids && UI.show !== undefined ? ids.filter((id) => !bidPanel(id) || current[id] !== 'visible') : [];
  const panels: Panels = {};
  current = panels;
  const content = animate(xml, entering, panels);
  if (assets) {
    UI.setXml(content, assets);
  } else {
    UI.setXml(content);
  }
  if (entering.length > 0) {
    Wait.frames(() => {
      Wait.condition(
        () => show(panels, entering),
        () => panels !== current || !UI.loading
      );
    }, 1);
  }
}

/* A reload in TTS runs the script again and forgets its panels. Tests keep the module loaded. */
export function forget() {
  current = {};
}

export function clear() {
  current = {};
  UI.setXml('', []);
}

/* TTS can save the global XML without the callbacks and private drafts that made it usable. */
export function reset() {
  forget();
  const xml = UI.getXml?.();
  if (!xml) {
    return;
  }
  const parts = xml.split(' id="');
  for (let i = 1; i < parts.length; i++) {
    const id = parts[i].slice(0, parts[i].indexOf('"'));
    if (id === 'setupOptions' || id === 'setupProgress' || privateSetupPanel(id) || bidPanel(id)) {
      clear();
      return;
    }
  }
}

function fadeOut(id: string, last: boolean) {
  const panels = current;
  delete panels[id];
  UI.setAttribute(id, 'animationDuration', bidPanel(id) ? '0.09' : '0.11');
  UI.hide(id);
  if (last) {
    Wait.time(() => {
      if (panels === current && mounted(id)) {
        clear();
      }
    }, 0.15);
  }
}

export function dismiss(id: string, last: boolean) {
  if (!owns(id)) {
    return false;
  }
  if (!mounted(id)) {
    delete current[id];
    return false;
  }
  if (UI.hide === undefined || UI.loading) {
    if (last) {
      clear();
    }
    return last;
  }
  fadeOut(id, last);
  return true;
}
