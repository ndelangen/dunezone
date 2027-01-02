/*
 * An in-memory Tabletop Simulator for integration tests. It keeps the objects, hands, decks, tile
 * stacks, bags, a frame clock and web requests, and installs them as the globals the mod reads.
 * It follows the Lua fake the Python suites used (tools/tts/test.py) so ported tests keep their
 * meaning. Behaviour that only the compiled Lua shows belongs in the simulator's e2e scenarios.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

import { addCards, containerActions, newDeck } from './fakeContainers';

const urls = new Map<string, string>();

/** The published address of a file in public/, named by its hash, as the starter links it. */
export function staticUrl(path: string) {
  let url = urls.get(path);
  if (!url) {
    const file = new URL(`../../../public/${path.replace(/^\//, '')}`, import.meta.url);
    const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
    url = `https://dune.zone/published/files/${digest}${extname(path)}`;
    urls.set(path, url);
  }
  return url;
}

/* Saved TTS object data is untyped JSON; tests read and edit it freely. */
// oxlint-disable-next-line typescript/no-explicit-any
export type Data = Record<string, any>;
type Vec = number[] | { x?: number; y?: number; z?: number };
/* Inputs follow TTS even when the result is a partial fixture. */
type ObjectMethods = {
  [K in keyof GObject]?: GObject[K] extends (...args: infer A) => unknown
    ? (...args: A) => unknown
    : Partial<GObject[K]>;
};
type Coordinates = Pick<ReturnType<GObject['getPosition']>, 'x' | 'y' | 'z'>;
type Transforms = {
  [K in 'getPosition' | 'getRotation' | 'getScale']: () => Coordinates;
} & {
  [K in 'setPosition' | 'setRotation' | 'setScale']: (...args: Parameters<GObject[K]>) => void;
};
type Callback = ObjectContextMenuCallback<GObject>;

export const COLORS = 'White Red Orange Green Blue Purple Yellow Teal Brown Pink Navy Pine Mint Tan Sky Plum'.split(
  ' '
);

export function axes(v: Vec): [number, number, number] {
  if (Array.isArray(v)) {
    return [v[0]!, v[1]!, v[2]!];
  }
  return [v.x!, v.y!, v.z!];
}

/* Lua's math.random on a fixed seed, so a run always deals the same cards. */
function seeded(seed: number) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d_2b_79_f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  return (low?: number, high?: number) => {
    if (low === undefined) {
      return next();
    }
    const [from, to] = high === undefined ? [1, low] : [low, high];
    return from + Math.floor(next() * (to - from + 1));
  };
}

/* Objects stay as loose as the saved data they wrap, so a test can inspect any field. */
export type FakeObject = Data & { memo?: string } & Pick<GObject, 'getGUID' | 'getGMNotes' | 'isDestroyed' | 'getLock'>;

export type FakeTableOptions = {
  /* Answers /api/tts/v1/<key>.json requests with the response body. */
  fetch: (key: string) => unknown;
  fetchBooks?: (key: string) => unknown;
};

function objectType(name: string) {
  switch (name) {
    case 'Custom_Model_Infinite_Bag':
      return 'Infinite';
    case 'CardCustom':
      return 'Card';
    case 'Custom_Tile_Stack':
      return 'Tile';
    default:
      return name;
  }
}
function objectControls(o: FakeObject) {
  const d: Data = o.data;
  let buttons: Data[] = [];
  return {
    createInput: (input: Data) => {
      o.input = input;
    },
    editInput: (input: Data) => {
      o.input!.value = input.value;
    },
    createButton: (button: Data) => {
      button.index = buttons.length;
      buttons.push(button);
      o.button = buttons[0];
    },
    editButton: (changes: Data) => {
      const button = buttons[changes.index];
      if (!button) {
        throw new Error(`Missing button ${changes.index}`);
      }
      Object.assign(button, changes);
    },
    getButtons: () => buttons,
    clearButtons: () => {
      buttons = [];
      o.button = undefined;
    },
    TextTool: {
      setValue: (value: string) => {
        d.Text.Text = value;
        return true;
      },
      setFontSize: (size: number) => {
        d.Text.fontSize = size;
        return true;
      },
    },
    UI: {
      setXml: (xml: string) => {
        o.xml = xml;
        return true;
      },
    },
    highlightOn: () => {
      o.highlighted = true;
    },
    highlightOff: () => {
      o.highlighted = false;
    },
    clearContextMenu: () => {
      o.menu = {};
    },
    addContextMenuItem: (name: string, callback: Callback) => {
      o.menu[name] = callback;
      return true;
    },
  } satisfies ObjectMethods;
}

function objectPosition(o: FakeObject) {
  const d: Data = o.data;
  const t: Data = d.Transform;
  return {
    getPosition: () => ({ x: t.posX, y: t.posY, z: t.posZ }),
    getRotation: () => ({ x: t.rotX ?? 0, y: t.rotY ?? 0, z: t.rotZ ?? 0 }),
    positionToWorld: (v: Vec) => {
      const [vx, vy, vz] = axes(v);
      const a = ((t.rotY ?? 0) * Math.PI) / 180;
      const side = t.rotZ === 180 ? -1 : 1;
      const x = side * vx * (t.scaleX ?? 1);
      const z = vz * (t.scaleZ ?? 1);
      return [
        t.posX + x * Math.cos(a) + z * Math.sin(a),
        t.posY + side * vy * (t.scaleY ?? 1),
        t.posZ - x * Math.sin(a) + z * Math.cos(a),
      ];
    },
    setPosition: (v: Vec) => {
      [t.posX, t.posY, t.posZ] = axes(v);
    },
    setRotation: (v: Vec) => {
      const [x, y, z] = axes(v);
      t.rotX = x;
      t.rotY = y;
      t.rotZ = z;
      o.is_face_down = z === 180;
    },
    getScale: () => ({ x: t.scaleX ?? 1, y: t.scaleY ?? 1, z: t.scaleZ ?? 1 }),
    getBoundsNormalized: () => {
      if (d.GMNotes === 'dz:inlay:rim') {
        return { center: { y: 0 }, size: { y: 1.34 } };
      }
      if (o.type === 'Custom_PDF') {
        return { size: { x: 4 * t.scaleX, y: 0.2, z: 4 * t.scaleZ } };
      }
      if (d.CustomMesh && d.CustomMesh.MeshURL === staticUrl('/obj/battle/choice.obj')) {
        const scale = o.getScale();
        return { size: { x: 2.544 * scale.x, y: 0.08 * scale.y, z: 0.768 * scale.z } };
      }
      if (d.CustomMesh && d.CustomMesh.MeshURL === staticUrl('/obj/cases/spice.obj')) {
        const scale = o.getScale();
        return { size: { x: 2 * scale.x, y: scale.y, z: 2 * scale.z } };
      }
      if (o.type === 'backgammon_piece_white') {
        const scale = o.getScale();
        return { size: { x: 0.915 * scale.x, y: 0.2305 * scale.y, z: 0.919 * scale.z } };
      }
      return { size: { x: 2, y: 0.25, z: 2 } };
    },
    setScale: (v: Vec) => {
      [t.scaleX, t.scaleY, t.scaleZ] = axes(v);
    },
  } satisfies Transforms & ObjectMethods;
}

function objectTags(o: FakeObject) {
  const d: Data = o.data;
  return {
    setGMNotes: (value: string) => {
      d.GMNotes = value;
    },
    getTags: () => [...((d.Tags ?? []) as string[])],
    getSnapPoints: () => o.snapPoints ?? [],
    setSnapPoints: (points: unknown[]) => {
      o.snapPoints = points;
    },
    hasTag: (tag: string) => o.getTags().includes(tag),
    addTag: (tag: string) => {
      d.Tags ??= [];
      if (!o.hasTag(tag)) {
        d.Tags.push(tag);
      }
    },
    removeTag: (tag: string) => {
      const i = o.getTags().indexOf(tag);
      if (i >= 0) {
        d.Tags.splice(i, 1);
      }
    },
    getName: () => (d.Nickname ?? '') as string,
    setName: (name: string) => {
      d.Nickname = name;
    },
    setDescription: (text: string) => {
      d.Description = text;
    },
    setVectorLines: (lines: unknown[]) => {
      o.lines = lines;
    },
    getVectorLines: () => o.lines,
    getAttachments: () => o.attachments,
    getZones: () => o.zones,
    setInvisibleTo: (colors: unknown) => {
      o.hidden = colors;
    },
    attachInvisibleHider: (key: string, enabled: boolean, colors: unknown) => {
      o.hiders ??= {};
      if (enabled) {
        o.hiders[key] = colors;
      } else {
        delete o.hiders[key];
      }
    },
    setColorTint: (color: unknown) => {
      d.ColorDiffuse = color;
    },
    getColorTint: () => d.ColorDiffuse,
  } satisfies ObjectMethods;
}

export function createFakeTable({ fetch, fetchBooks }: FakeTableOptions) {
  const world = new Map<string, FakeObject>();
  let serial = 0;
  let frames: { at: number; run: () => void }[] = [];
  let now = 0;
  let retried = false;
  const views: number[] = [];
  const ui = { xml: undefined as string | undefined, assets: undefined as unknown };
  const globalMenu: Record<string, GlobalContextMenuCallback> = {};
  const messages = { public: [] as string[], private: [] as { message: string; color: string }[] };

  const g = globalThis as unknown as Data;

  function nextGUID() {
    do {
      serial += 1;
    } while (world.has(String(serial)));
    return String(serial);
  }

  function wait(run: () => void, delay = 1) {
    const at = now + delay;
    let i = frames.length;
    while (i > 0 && frames[i - 1]!.at > at) {
      i -= 1;
    }
    frames.splice(i, 0, { at, run });
  }

  /* Runs every callback due within the duration, or all of them. */
  function flush(duration?: number) {
    const stop = duration === undefined ? undefined : now + duration;
    while (frames[0] && (stop === undefined || frames[0].at <= stop)) {
      const event = frames.shift()!;
      now = event.at;
      event.run();
    }
    if (stop !== undefined) {
      now = stop;
    }
  }

  /* Pieces the table makes itself go through the global, as in TTS, so a test's wrapper sees them. */
  const respawn = (p: { data: Data; callback_function?: (o: FakeObject) => void }): FakeObject =>
    (g.spawnObjectData as typeof spawnObjectData)(p);

  function objectStates(o: FakeObject) {
    const d: Data = o.data;
    const t: Data = d.Transform;
    return {
      getCustomObject: () => {
        const tile = d.CustomImage?.CustomTile;
        return tile ? { thickness: tile.Thickness } : undefined;
      },
      setCustomObject: (tile: CustomObject) => {
        if (!('thickness' in tile)) {
          throw new Error('Only tile thickness changes are supported on the test table.');
        }
        d.CustomImage.CustomTile.Thickness = tile.thickness;
      },
      reload: () => {
        o.reloads += 1;
        return o;
      },
      getStateId: () => {
        if (!d.States || Object.keys(d.States).length === 0) {
          return -1;
        }
        /* The active state is the one missing from the saved alternatives. */
        let index = 1;
        while (d.States[index]) {
          index += 1;
        }
        return index;
      },
      getStates: () =>
        Object.entries((d.States ?? {}) as Record<string, Data>)
          .map(([key, state]) => ({
            id: Number(key),
            guid: state.GUID,
            name: state.Nickname ?? '',
            nickname: state.Nickname ?? '',
            description: state.Description ?? '',
            lua_script: state.LuaScript ?? '',
            lua_script_state: state.LuaScriptState ?? '',
          }))
          .sort((a, b) => a.id - b.id),
      setState: (index: number): FakeObject | undefined => {
        const states = d.States;
        const current = o.getStateId();
        if (current === -1 || o.isDestroyed()) {
          return undefined;
        }
        const target = states[index];
        if (!target) {
          return undefined;
        }
        o.destruct();
        delete states[index];
        d.States = undefined;
        states[current] = d;
        target.States = states;
        target.Transform ??= {};
        Object.assign(target.Transform, { posX: t.posX, posY: t.posY, posZ: t.posZ });
        const replacement = respawn({ data: target });
        g.onObjectStateChange?.(replacement, o.getGUID());
        return replacement;
      },
    } satisfies ObjectMethods;
  }

  function spawnObjectData(p: { data: Data; callback_function?: (o: FakeObject) => void }): FakeObject {
    const d = p.data;
    const id: string = d.States && d.GUID ? d.GUID : nextGUID();
    d.Transform ??= {};
    const t: Data = d.Transform;
    const type = objectType(d.Name);

    const o: FakeObject = {
      data: d,
      attachments: [] as Data[],
      lines: (d.AttachedVectorLines ?? []) as unknown[],
      zones: [] as unknown[],
      is_face_down: t.rotZ === 180,
      type,
      deposits: type === 'Infinite' ? 0 : undefined,
      interactable: true,
      reloads: 0,
      shuffles: 0,
      snapPoints: undefined as unknown[] | undefined,
      hidden: undefined as unknown,
      hiders: undefined as Record<string, unknown> | undefined,
      input: undefined as Data | undefined,
      button: undefined as Data | undefined,
      xml: undefined as string | undefined,
      highlighted: false,
      remainder: undefined as FakeObject | undefined,
      cards: undefined as FakeObject[] | undefined,
      menu: {} as Record<string, Callback>,
      getGUID: () => id,
      getData: () => d,
      getGMNotes: () => (d.GMNotes ?? '') as string,
      getLock: () => d.Locked === true,
      setLock: (value: boolean) => {
        d.Locked = value;
      },
      addAttachment: (part: FakeObject) => {
        const url = part.data.CustomMesh?.MeshURL ?? part.data.CustomImage.ImageURL;
        o.attachments.push({ gm_notes: part.getGMNotes(), url, index: o.attachments.length });
        world.delete(part.getGUID());
      },
      removeAttachment: (index: number) => {
        o.attachments.splice(index, 1);
        return { destruct: () => undefined };
      },
      shuffle: undefined as (() => void) | undefined,
      isDestroyed: () => world.get(id) !== o,
      destruct: () => {
        if (o.isDestroyed()) {
          return;
        }
        g.onObjectDestroy?.(o);
        world.delete(id);
      },
      setAngularVelocity: () => undefined,
      setVelocity: () => undefined,
    };
    Object.assign(
      o,
      objectStates(o),
      objectControls(o),
      objectPosition(o),
      objectTags(o),
      containerActions(o, nextGUID, respawn, (key) => world.delete(key))
    );
    /* The smooth operations keep their original binding when a test replaces setPosition. */
    o.setPositionSmooth = o.setPosition;
    o.setRotationSmooth = o.setRotation;
    if (o.type === 'Deck') {
      o.shuffle = () => {
        o.shuffles += 1;
      };
    }
    world.set(id, o);
    if (d.States) {
      d.GUID = id;
      for (const state of Object.values(d.States as Record<string, Data>)) {
        state.GUID ??= nextGUID();
      }
    }
    if (p.callback_function) {
      const done = p.callback_function;
      wait(() => done(o));
    }
    return o;
  }

  function find(name: string) {
    for (const o of world.values()) {
      if (o.data.Nickname === name || o.getGMNotes() === name) {
        return o;
      }
    }
    throw new Error(`Missing object ${name}`);
  }

  function rotate(o: FakeObject, spin: number, flipped: boolean, color: string, duration?: number) {
    /* Real TTS sends no rotate events for Q, E or F over a locked object. */
    if (o.getLock()) {
      flush(duration);
      return;
    }
    const old = o.getRotation();
    const yaw = old.y + spin;
    const face = flipped ? 180 - old.z : old.z;
    if (g.tryObjectRotate(o, yaw, face, color, old.y, old.z)) {
      o.setRotation([0, yaw, face]);
      g.onObjectRotate(o, yaw, face, color, old.y, old.z);
    }
    flush(duration);
  }

  const players: Data = { Action: { PickUp: 8, FlipOver: 5 } };
  for (const color of COLORS) {
    players[color] = {
      host: color === 'White',
      seated: color === 'White',
      color,
      setHandTransform: () => undefined,
    };
  }
  players.getPlayers = () => [players.White, players.Red];
  players.White.lookAt = (view: { distance: number }) => views.push(view.distance);
  players.Red.lookAt = () => {
    throw new Error('Guest camera moved');
  };

  const webRequest = {
    get: (url: string, callback: (response: Data) => void) => {
      if (url.startsWith('https://dune.zone/published/files/resolve?')) {
        return callback({ response_code: 404 });
      }
      const key =
        /^https:\/\/dune\.zone\/api\/tts\/v1\/(.+)\.json\?files=1(?:&paths=csv)?$/.exec(url)?.[1] ??
        /^https:\/\/dune\.zone\/api\/tts\/v1\/(rulebooks\/.+)\.json$/.exec(url)?.[1];
      if (!key) {
        throw new Error(`Unexpected request ${url}`);
      }
      wait(() => {
        if (key.startsWith('rulebooks/')) {
          const books = fetchBooks ? fetchBooks(key) : { books: [] };
          return callback({ response_code: 200, text: JSON.stringify(books) });
        }
        callback({ response_code: 200, text: JSON.stringify(fetch(key)) });
        return undefined;
      });
      return undefined;
    },
    head: (url: string, callback: (response: Data) => void) => {
      const absent = url.includes('/y/skin.png') && !retried;
      if (absent) {
        retried = true;
      }
      wait(() => callback({ response_code: absent ? 404 : 200 }), 3);
    },
  };

  const globals: Data = {
    /* An unset Lua global reads as nil; define these so a check for them doesn't throw. */
    addHotkey: undefined,
    Global: undefined,
    Time: undefined,
    /* The tts-types const enums the runtime reads, which TypeScriptToLua inlines when it compiles. */
    Alignment: { Automatic: 1, Left: 2, Center: 3, Right: 4, Justified: 5 },
    TabAction: { None: 1 },
    Validation: { None: 1 },
    /* TypeScriptToLua's language extensions, as they behave once compiled. */
    $multi: (...values: unknown[]) => values,
    LuaMap: Map,
    log: (message: unknown) => {
      throw new Error(`log: ${String(message)}`);
    },
    print: () => undefined,
    printToAll: (message: string) => {
      messages.public.push(message);
    },
    printToColor: (message: string, color: string) => {
      messages.private.push({ message, color });
    },
    broadcastToColor: (message: string, color: string) => {
      messages.private.push({ message, color });
    },
    Turns: { enable: false, type: 1, order: [] },
    addContextMenuItem: (
      label: string,
      callback: GlobalContextMenuCallback,
      _keepOpen?: boolean,
      requireTable?: boolean
    ) => {
      if (!requireTable) {
        globalMenu[label] = callback;
      }
      return true;
    },
    clearContextMenu: () => {
      for (const key of Object.keys(globalMenu)) {
        delete globalMenu[key];
      }
    },
    Player: players,
    UI: {
      setXml: (xml: string, assets?: unknown) => {
        ui.xml = xml;
        if (assets) {
          ui.assets = assets;
        }
      },
      setValue: () => undefined,
      setAttribute: () => undefined,
    },
    stringColorToRGB: () => ({ r: 1, g: 1, b: 1 }),
    Wait: {
      condition: (run: () => void, ready: () => boolean) => {
        if (!ready()) {
          throw new Error('Wait.condition expected a ready table.');
        }
        run();
      },
      frames: wait,
      time: (run: () => void, seconds: number) => wait(run, seconds * 60),
    },
    WebRequest: webRequest,
    getObjectFromGUID: (id: string) => world.get(id),
    getObjects: () => [...world.values()],
    Hands: { getHands: () => [...world.values()].filter((o) => o.data.Name === 'HandTrigger') },
    spawnObjectData,
    spawnObject: (p: { type: string; callback_function?: (o: FakeObject) => void }) =>
      respawn({ data: { Name: p.type }, callback_function: p.callback_function }),
    group: (piles: FakeObject[]) => {
      if (piles.length < 2) {
        return piles;
      }
      const data = newDeck(piles[0]!);
      for (const piece of piles) {
        addCards(data, piece);
      }
      return [respawn({ data })];
    },
  };

  /* The mod reads TTS's JSON.encode and JSON.decode; the JavaScript JSON object has neither. */
  const json = JSON as unknown as Data;
  const previous = Object.getOwnPropertyDescriptors(g);
  const originalJSON = Object.getOwnPropertyDescriptors(json);
  function restore(target: Data, properties: PropertyDescriptorMap, key: string) {
    const original = properties[key];
    if (original) {
      Object.defineProperty(target, key, original);
    } else {
      delete target[key];
    }
  }
  const handlers = new Set<string>();
  const install = () => {
    json.encode = (value: unknown) => JSON.stringify(value);
    json.decode = (text: string) => JSON.parse(text);
    Object.assign(g, globals);
  };

  return {
    world,
    views,
    ui,
    globalMenu,
    messages,
    globals,
    random: seeded(42),
    install,
    /* Restores the globals the table replaced and forgets the handlers a session installed. */
    uninstall: () => {
      frames = [];
      for (const key of [...Object.keys(globals), ...handlers]) {
        restore(g, previous, key);
      }
      restore(json, originalJSON, 'encode');
      restore(json, originalJSON, 'decode');
    },
    rememberHandlers: (names: string[]) => names.forEach((name) => handlers.add(name)),
    now: () => now,
    discardCallbacks: () => {
      frames = [];
    },
    flush,
    wait,
    spawnObjectData,
    find,
    objects: () => [...world.values()],
    rotate,
    flip: (o: FakeObject, duration?: number) => rotate(o, 0, true, 'White', duration),
    turn: (o: FakeObject, degrees: number, color = 'White') => rotate(o, degrees, false, color),
    press: (o: FakeObject, color = 'White', ...others: FakeObject[]) =>
      g.onPlayerAction(players[color], players.Action.PickUp, [o, ...others]) as boolean,
    dropOn: (piece: FakeObject, target: FakeObject, color = 'White', duration?: number) => {
      const p = target.getPosition();
      piece.setPosition([p.x, p.y + 1, p.z]);
      g.onObjectDrop(color, piece);
      flush(duration);
    },
  };
}
