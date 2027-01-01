/*
 * Runs a whole Dune Zone session from the TypeScript source on the fake table. A load creates a
 * fresh session, as TTS does when it runs the save's script again, and then calls onLoad.
 */
import { host, starterOptions } from '../build';
import { createSession } from '../runtime/session';
import { smokeCatalogue } from '../scenarios/catalogue';
import { createFakeTable } from './fakeTable';
import type { Data, FakeTableOptions } from './fakeTable';

let options: ReturnType<typeof starterOptions> | undefined;

/* Building the options hashes every table file, so each test file does it once. */
function sessionOptions() {
  options ??= starterOptions();
  return options;
}

/** A fresh copy of the fixture catalogue. A test can change any nested response. */
export function responses(seats: 2 | 6 = 2): Data {
  return JSON.parse(JSON.stringify(smokeCatalogue(seats))) as Data;
}

export type TestSession = ReturnType<typeof createTestSession>;

export function createTestSession(fixtures: Data = responses(), extra: Partial<FakeTableOptions> = {}) {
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
  table.spawnObjectData({ data: JSON.parse(JSON.stringify(host)) as Data });
  const g = globalThis as unknown as Data;
  const unicode = (unit: string) => unit.codePointAt(0) ?? 0;

  let current: ReturnType<typeof createSession> | undefined;

  /* Runs the script again, as a reload does. The caller then decides when onLoad runs. */
  function start() {
    table.globals.clearContextMenu();
    const before = new Set(Object.keys(g));
    current = createSession({ ...sessionOptions(), unicode, math: { random: table.random } } as Parameters<
      typeof createSession
    >[0]);
    table.rememberHandlers(Object.keys(g).filter((key) => !before.has(key)));
    return current;
  }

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
    save: () => g.onSave() as string,
    state: () => JSON.parse(g.onSave() as string) as Data,
  };
}
