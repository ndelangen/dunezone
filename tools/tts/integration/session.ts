/*
 * Runs a whole Dune Zone session from the TypeScript source on the fake table. A load creates a
 * fresh session, as TTS does when it runs the save's script again, and then calls onLoad.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';

import { host, starterOptions } from '../build';
import { forget as forgetFlights } from '../runtime/motion';
import { forget as forgetPanels } from '../runtime/prompt';
import { createSession } from '../runtime/session';
import { smokeCatalogue } from '../scenarios/catalogue';
import { createFakeTable } from './fakeTable';
import type { Data, FakeObject, FakeTableOptions } from './fakeTable';

/* Event calls accept table doubles wherever TTS supplies a game object. */
type Callbacks = ReturnType<typeof createSession>['callbacks'];
type FixtureArgument<T> = T extends GObject ? T | FakeObject : T extends GObject[] ? (GObject | FakeObject)[] : T;
type FixtureArgs<T extends unknown[]> = { [K in keyof T]: FixtureArgument<T[K]> };
type TableHandlers = {
  [K in keyof Callbacks]: (...args: FixtureArgs<Parameters<Callbacks[K]>>) => ReturnType<Callbacks[K]>;
};

let options: ReturnType<typeof starterOptions> | undefined;

/* Building the options hashes every table file, so each test file does it once. */
export function sessionOptions() {
  options ??= starterOptions();
  return options;
}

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

/** A fresh copy of the fixture catalogue. A test can change any nested response. */
export function responses(seats: 2 | 6 = 2): Data {
  return JSON.parse(JSON.stringify(smokeCatalogue(seats))) as Data;
}

export type TestSession = ReturnType<typeof createTestSession>;

/*
 * The modules a probe reaches by name, as the Python suites bound them in compiled_table.py. Read
 * them again after a reload: each session builds its own.
 */
function bindings(running: ReturnType<typeof createSession>) {
  const modules = running.modules;
  const { kit, stations, bids } = modules;
  return {
    Tabletop: kit.table,
    Pieces: kit.pieces,
    Ring: kit.ring,
    Seating: kit.seating,
    Inlay: kit.inlay,
    Vats: kit.vats,
    Discoveries: kit.discoveries,
    Sheets: kit.sheets,
    Terrain: kit.terrain,
    Lettering: kit.lettering,
    Storm: kit.storm,
    SpiceSpot: kit.spots,
    Forces: kit.forces,
    SharedCase: kit.sharedCase,
    Payments: stations.payments,
    Alliance: stations.alliance,
    Plan: stations.plan,
    Leaders: stations.equipment.leaders,
    Kit: stations.equipment.kit,
    Wheel: stations.wheel,
    Tanks: stations.tanks,
    BidJournal: bids.journal,
    BidCounts: bids.counts,
    BidModerator: bids.moderator,
    Layout: modules.placement.layout,
    Prompt: modules.prompt,
    SetupProgress: modules.setupProgress,
    Extras: modules.extras,
    Decks: modules.decks,
    MoveClock: modules.moveClock,
    Order: modules.order,
    Result: modules.result,
    Phase: modules.phase,
    Revival: modules.revival,
    Beacon: modules.beacon,
    Strike: modules.battle.rail.strike,
    Prediction: modules.prediction,
    PredictionView: modules.prediction.view,
    FirstStorm: modules.firstStorm,
    Returns: modules.returns,
    Opening: modules.opening,
    OpeningCards: modules.openingCards,
    OpeningRail: modules.openingRail,
  };
}

export type TestSessionOptions = Partial<FakeTableOptions> & {
  /* The starter's host object. Probe suites that drive modules directly start on an empty table. */
  host?: boolean;
};

export function createTestSession(
  fixtures: Data = responses(),
  { host: withHost = true, ...extra }: TestSessionOptions = {}
) {
  const table = createFakeTable({
    fetch: (key) => {
      if (!(key in fixtures)) {
        throw new Error(`No fixture answers ${key}`);
      }
      return fixtures[key];
    },
    ...extra,
  });
  table.install();
  if (withHost) {
    table.spawnObjectData({ data: JSON.parse(JSON.stringify(host)) as Data });
  }
  const g = globalThis as unknown as Data & TableHandlers;
  const unicode = (unit: string) => unit.codePointAt(0) ?? 0;

  let current: ReturnType<typeof createSession> | undefined;
  /* A test can replace Lua's math.random, as the Python probes did, for the sessions that follow. */
  let random: (low?: number, high?: number) => number = table.random;

  /* Let a reload schedule fresh waits before the new handlers replace the old ones. */
  function start(between?: () => void) {
    if (current) {
      table.discardCallbacks();
      between?.();
    }
    table.globals.clearContextMenu();
    /* The modules stay loaded between sessions, so drop what a fresh script would not know. */
    forgetFlights();
    forgetPanels();
    current = createSession({
      /* The mod decodes fresh options on every load, so a session cannot change the next one's. */
      ...(JSON.parse(JSON.stringify(sessionOptions())) as ReturnType<typeof sessionOptions>),
      unicode,
      math: { random: (low?: number, high?: number) => random(low, high) },
    } as Parameters<typeof createSession>[0]);
    table.rememberHandlers(Object.keys(current.callbacks));
    return current;
  }

  /* Loads a save. On a reload the old script's pending waits and requests never come back, as in TTS. */
  function load(saved = '') {
    start();
    g.onLoad(saved);
    table.flush();
    return current!;
  }

  return {
    ...table,
    fixtures,
    /* The handlers and TTS globals, as a test reaches them. */
    game: g,
    start,
    load,
    /* The running session: its state, seats and modules. */
    session: () => {
      if (!current) {
        throw new Error('Load the table first.');
      }
      return current;
    },
    /* The running session's modules by their probe names. */
    modules: () => bindings(current!),
    /* Replaces math.random for the running session and any reload, until the table is uninstalled. */
    useRandom(next: (low?: number, high?: number) => number) {
      random = next;
    },
    save: () => g.onSave() as string,
    state: () => JSON.parse(g.onSave() as string) as Data,
  };
}
