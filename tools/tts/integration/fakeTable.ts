/*
 * An in-memory Tabletop Simulator for integration tests. It keeps the objects, hands, decks, tile
 * stacks, bags, a frame clock and web requests, and installs them as the globals the mod reads.
 * It follows the Lua fake the Python suites used (tools/tts/test.py) so ported tests keep their
 * meaning. Behaviour that only the compiled Lua shows belongs in the simulator's e2e scenarios.
 */

/* Saved TTS object data is untyped JSON; tests read and edit it freely. */
// oxlint-disable-next-line typescript/no-explicit-any
export type Data = Record<string, any>;
type Vec = number[] | { x?: number; y?: number; z?: number };
type Callback = (...args: never[]) => unknown;

export const COLORS = 'White Red Orange Green Blue Purple Yellow Teal Brown Pink Navy Pine Mint Tan Sky Plum'.split(
  ' '
);

export function axes(v: Vec): [number, number, number] {
  if (Array.isArray(v)) {
    return [v[0]!, v[1]!, v[2]!];
  }
  return [v.x!, v.y!, v.z!];
}

function copy<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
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
export type FakeObject = Data;
export type FakeTable = ReturnType<typeof createFakeTable>;

export type FakeTableOptions = {
  /* Answers /api/tts/v1/<key>.json requests with the response body. */
  fetch: (key: string) => unknown;
  fetchBooks?: (key: string) => unknown;
};

export function createFakeTable({ fetch, fetchBooks }: FakeTableOptions) {
  const world = new Map<string, FakeObject>();
  let serial = 0;
  let frames: { at: number; run: () => void }[] = [];
  let now = 0;
  let retried = false;
  const views: number[] = [];
  const ui = { xml: undefined as string | undefined, assets: undefined as unknown };
  const globalMenu: Record<string, Callback> = {};
  const messages = { public: [] as string[], private: [] as { message: string; color: string }[] };

  const g = globalThis as unknown as Data;

  function nextGUID() {
    do {
      serial += 1;
    } while (world.has(String(serial)));
    return String(serial);
  }

  function pose(piece: FakeObject) {
    return { ...piece.data.Transform };
  }

  function addCards(deck: Data, piece: FakeObject, first?: boolean) {
    if (!(piece.type === 'Card' || piece.type === 'Deck') || piece.isDestroyed()) {
      throw new Error('Only a live card or deck can join a deck.');
    }
    const data = piece.data;
    deck.CustomDeck ??= {};
    if (!deck.DeckIDs) {
      deck.DeckIDs = deck.ContainedObjects.map((card: Data) => card.CardID ?? 0);
    }
    Object.assign(deck.CustomDeck, data.CustomDeck ?? {});
    const cards: Data[] = data.ContainedObjects ?? [data];
    cards.forEach((card, i) => {
      const at = first ? i : deck.ContainedObjects.length;
      deck.ContainedObjects.splice(at, 0, card);
      deck.DeckIDs.splice(at, 0, card.CardID ?? 0);
    });
    piece.destruct();
  }

  function newDeck(base: FakeObject): Data {
    return { Name: 'Deck', Transform: pose(base), ContainedObjects: [], DeckIDs: [], CustomDeck: {} };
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

  function spawnObjectData(p: { data: Data; callback_function?: (o: FakeObject) => void }): FakeObject {
    const d = p.data;
    const id: string = d.States && d.GUID ? d.GUID : nextGUID();
    d.Transform ??= {};
    const t: Data = d.Transform;
    const infinite = d.Name === 'Custom_Model_Infinite_Bag';
    let buttons: Data[] = [];
    const o = {
      data: d,
      attachments: [] as Data[],
      lines: (d.AttachedVectorLines ?? []) as unknown[],
      zones: [] as unknown[],
      is_face_down: t.rotZ === 180,
      type: (infinite
        ? 'Infinite'
        : d.Name === 'CardCustom'
          ? 'Card'
          : d.Name === 'Custom_Tile_Stack'
            ? 'Tile'
            : d.Name) as string,
      deposits: infinite ? 0 : undefined,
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
      getCustomObject: () => {
        const tile = d.CustomImage?.CustomTile;
        return tile ? { thickness: tile.Thickness } : undefined;
      },
      setCustomObject: (tile: { thickness: number }) => {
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
        g.onObjectStateChange?.(replacement, id);
        return replacement;
      },
      getGMNotes: () => (d.GMNotes ?? '') as string,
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
      getPosition: () => ({ x: t.posX, y: t.posY, z: t.posZ }),
      getRotation: () => ({ y: t.rotY ?? 0, z: t.rotZ ?? 0 }),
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
        const [, y, z] = axes(v);
        t.rotY = y;
        t.rotZ = z;
        o.is_face_down = z === 180;
      },
      /* Bound at spawn, as the Lua fake did: replacing setPosition later leaves these alone. */
      setPositionSmooth: undefined as unknown as (v: Vec) => void,
      setRotationSmooth: undefined as unknown as (v: Vec) => void,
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
      getLock: () => d.Locked === true,
      setLock: (value: boolean) => {
        d.Locked = value;
      },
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
      getName: () => (d.Nickname ?? '') as string,
      setName: (name: string) => {
        d.Nickname = name;
      },
      setDescription: (text: string) => {
        d.Description = text;
      },
      getScale: () => ({ x: t.scaleX ?? 1, y: t.scaleY ?? 1, z: t.scaleZ ?? 1 }),
      getBoundsNormalized: () => {
        if (d.GMNotes === 'dz:inlay:rim') {
          return { center: { y: 0 }, size: { y: 1.34 } };
        }
        if (o.type === 'Custom_PDF') {
          return { size: { x: 4 * t.scaleX, y: 0.2, z: 4 * t.scaleZ } };
        }
        if (o.type === 'backgammon_piece_white') {
          const scale = o.getScale();
          return { size: { x: 0.915 * scale.x, y: 0.2305 * scale.y, z: 0.919 * scale.z } };
        }
        return { size: { x: 2, y: 0.25, z: 2 } };
      },
      setVectorLines: (lines: unknown[]) => {
        o.lines = lines;
      },
      getVectorLines: () => o.lines,
      getAttachments: () => o.attachments,
      getZones: () => o.zones,
      getQuantity: () => {
        if (infinite) {
          return 99;
        }
        if (d.Name === 'Custom_Tile_Stack') {
          return d.Number as number;
        }
        return d.ContainedObjects ? (d.ContainedObjects.length as number) : -1;
      },
      getObjects: () => {
        if (o.type === 'Hand' || o.type === 'HandTrigger') {
          return o.cards ?? [];
        }
        if (infinite) {
          return undefined;
        }
        return (d.ContainedObjects as Data[]).map((member, index) => {
          member.GUID ??= nextGUID();
          return { guid: member.GUID, index, gm_notes: member.GMNotes };
        });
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
      TextTool: {
        setValue: (value: string) => {
          d.Text.Text = value;
        },
        setFontSize: (size: number) => {
          d.Text.fontSize = size;
        },
      },
      UI: {
        setXml: (xml: string) => {
          o.xml = xml;
        },
      },
      highlightOn: () => {
        o.highlighted = true;
      },
      highlightOff: () => {
        o.highlighted = false;
      },
      shuffle: undefined as (() => void) | undefined,
      takeObject: (params: Data = {}): FakeObject => {
        const place = (piece: FakeObject) => {
          if (params.position) {
            piece.setPosition(params.position);
          }
          if (params.rotation) {
            piece.setRotation(params.rotation);
          }
          return piece;
        };
        if (d.Name === 'Custom_Tile_Stack') {
          if (!(d.Number > 1)) {
            throw new Error('A tile stack holds at least two tiles.');
          }
          const data: Data = { ...d, Tags: d.Tags ? [...d.Tags] : undefined };
          data.Name = 'Custom_Tile';
          data.Number = undefined;
          data.Transform = { ...t };
          d.Number -= 1;
          if (d.Number === 1) {
            d.Name = 'Custom_Tile';
            d.Number = undefined;
          }
          return place(respawn({ data, callback_function: params.callback_function }));
        }
        if (infinite && (params.index !== undefined || params.guid !== undefined)) {
          throw new Error('An infinite bag only hands out its template.');
        }
        const members = d.ContainedObjects as Data[];
        const i = members.findIndex(
          (member, index) =>
            (params.guid === undefined || member.GUID === params.guid) &&
            (params.index === undefined || params.index === index)
        );
        if (i < 0) {
          throw new Error(`Missing piece in ${d.Nickname}`);
        }
        const data = infinite ? copy(members[i]!) : members.splice(i, 1)[0]!;
        if (o.type === 'Deck') {
          d.DeckIDs?.splice(i, 1);
          if (members.length === 1) {
            const last = members.pop()!;
            last.Transform = pose(o);
            o.remainder = respawn({ data: last });
            o.destruct();
          }
        }
        return place(respawn({ data, callback_function: params.callback_function }));
      },
      putObject: (piece: FakeObject): FakeObject | undefined => {
        if (o.type === 'Card' || o.type === 'Deck') {
          /* In a face-down deck the card slipped underneath has the last index. */
          const above = (piece.getPosition().y ?? 0) > (o.getPosition().y ?? 0);
          const first = above === o.is_face_down;
          if (o.type === 'Card') {
            const data = newDeck(o);
            addCards(data, o);
            addCards(data, piece, first);
            return respawn({ data });
          }
          addCards(d, piece, first);
          return o;
        }
        if (d.Name === 'Custom_Tile' || d.Name === 'Custom_Tile_Stack') {
          if (d.GMNotes !== piece.getGMNotes() || piece.isDestroyed()) {
            throw new Error('Only a matching live tile can join a stack.');
          }
          const tags = o.getTags();
          if (tags.length !== piece.getTags().length || !tags.every((tag) => piece.hasTag(tag))) {
            return undefined;
          }
          d.Number = Math.max(1, o.getQuantity()) + Math.max(1, piece.getQuantity());
          o.type = 'Tile';
          d.Name = 'Custom_Tile_Stack';
          world.delete(piece.getGUID());
          return o;
        }
        if (infinite) {
          if (piece.isDestroyed()) {
            throw new Error('A destroyed piece cannot enter a bag.');
          }
          o.deposits! += 1;
          piece.destruct();
          return o;
        }
        piece.data.GUID = piece.getGUID();
        d.ContainedObjects.push(piece.data);
        world.delete(piece.getGUID());
        return o;
      },
      isDestroyed: () => world.get(id) !== o,
      destruct: () => {
        if (o.isDestroyed()) {
          return;
        }
        g.onObjectDestroy?.(o);
        world.delete(id);
      },
      setScale: (v: Vec) => {
        [t.scaleX, t.scaleY, t.scaleZ] = axes(v);
      },
      setColorTint: (color: unknown) => {
        d.ColorDiffuse = color;
      },
      getColorTint: () => d.ColorDiffuse,
      clearContextMenu: () => {
        o.menu = {};
      },
      addContextMenuItem: (name: string, callback: Callback) => {
        o.menu[name] = callback;
      },
      setAngularVelocity: () => undefined,
      setVelocity: () => undefined,
    };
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
        /^https:\/\/dune\.zone\/api\/tts\/v1\/(.+)\.json\?files=1$/.exec(url)?.[1] ??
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
    addContextMenuItem: (label: string, callback: Callback, _keepOpen?: boolean, requireTable?: boolean) => {
      if (!requireTable) {
        globalMenu[label] = callback;
      }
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
  const previous = new Map<string, unknown>(Object.keys(globals).map((key) => [key, g[key]]));
  const handlers = new Set<string>();
  const shift = Array.prototype.shift;
  /*
   * The mod's shift compiles to table.remove(items, 1), which MoonSharp rejects on an empty table.
   * Mirror that for runtime code only, so the tests' own arrays behave as usual.
   */
  function strictShift(this: unknown[]) {
    if (this.length === 0 && new Error().stack?.includes('/tools/tts/runtime/')) {
      throw new Error('table.remove past the end of an empty table, which TTS rejects');
    }
    return shift.call(this);
  }
  const install = () => {
    json.encode = (value: unknown) => JSON.stringify(value);
    json.decode = (text: string) => JSON.parse(text);
    Object.assign(g, globals);
    Array.prototype.shift = strictShift;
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
      for (const [key, value] of previous) {
        g[key] = value;
      }
      for (const key of handlers) {
        delete g[key];
      }
      delete json.encode;
      delete json.decode;
      Array.prototype.shift = shift;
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
