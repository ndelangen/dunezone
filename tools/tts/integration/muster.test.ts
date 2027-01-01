/* Ported from test-muster.py: turning a faction crest during setup finds the reserves and starting territories. */
import { afterEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createTestSession } from './session';
import type { TestSession } from './session';

const NAMES = ['Basin', 'Imperial Basin', 'Wind Pass', 'Wind Pass North', 'Tueks Sietch', 'Café', 'Caf', 'Arrakeen'];
const SECOND = 'Start with 10 troops in Arrakeen.';

let s: TestSession;
let play: Data;
let crest: FakeObject;

afterEach(() => {
  s.uninstall();
});

function piece(kind: string, tag: string, x: number, z: number) {
  const o = s.spawnObjectData({
    data: { Name: kind, GMNotes: tag, Transform: { posX: x, posY: 1, posZ: z, rotY: 180, rotZ: 0 } },
  }) as FakeObject;
  o.highlightOn = (_color: unknown, duration: number) => {
    o.flashed = true;
    o.duration = duration;
  };
  return o;
}

function table(instructions: string) {
  s = createTestSession(undefined, { host: false });
  s.start();
  const running = s.session();
  running.session.seats = ['White', 'Red'] as typeof running.session.seats;
  s.game.Player.Red.seated = true;
  const labels = NAMES.map((name, i) => {
    piece('Custom_Model', `dz:terrain:${i + 1}`, i + 1, 3);
    return { name };
  });
  const kits = [instructions, SECOND].map((text, index) => {
    const seat = index + 1;
    for (let i = 1; i <= 2; i += 1) {
      const bag = piece('Custom_Model_Bag', `dz:reserve:${seat}:${i}`, 3 * i, 46 * seat - 69);
      const tag = `dz:troop:${seat}:${i}`;
      bag.data.ContainedObjects = [{ Name: 'Custom_Tile', GMNotes: tag }];
      piece('Custom_Tile', tag, 3 * i - 1.4, 46 * seat - 69);
    }
    return {
      seat,
      variant: { name: `Faction ${seat}` },
      definition: {
        token: `/published/faction-tokens/${seat}/token.jpg`,
        data: { themeColor: '#AA4400', rules: { startText: text } },
      },
    };
  });
  const { Order: order } = s.modules();
  play = {
    count: 2,
    order: order.prepare(kits),
    labels,
    opening: { steps: [{ kind: 'forces', ready: true }], index: 1, ordered: true },
  };
  running.session.state.play = play as typeof running.session.state.play;
  order.phase(playState(play));
  crest = s.find('dz:order:1');
}

const refreshOrder = () => s.modules().Order.phase(s.session().session.state.play!);

function paintBasin(saved?: string) {
  const { state } = s.session().session;
  if (saved) {
    state.play = JSON.parse(saved);
  }
  s.modules().Terrain.paint(tableObject(s.find('dz:terrain:1')), state.play!);
}

function expectHighlights(seat?: number, names: string[] = []) {
  const expected = names.map((name) => `dz:terrain:${NAMES.indexOf(name) + 1}`);
  if (seat) {
    expected.push(`dz:reserve:${seat}:1`, `dz:reserve:${seat}:2`);
  }
  const flashes = s.objects().filter((o) => o.flashed);
  const sorted = (tags: string[]) => [...tags].sort((a, b) => a.localeCompare(b));
  expect(sorted(flashes.map((o) => o.getGMNotes() as string))).toEqual(sorted(expected));
  for (const o of flashes) {
    expect(o.duration ?? 0).toBeGreaterThan(0);
  }
}

function troops() {
  return Object.fromEntries(
    s
      .objects()
      .filter((o) => ['dz:reserve:', 'dz:troop:'].some((prefix) => (o.getGMNotes() as string).startsWith(prefix)))
      .map((o) => [o.getGUID(), [o.getGMNotes(), { ...o.getPosition() }, o.getQuantity()]])
  );
}

const done = () => Object.values(play.turns?.done ?? {});
const lines = (o: FakeObject) => JSON.parse(JSON.stringify(o.getVectorLines() ?? [])) as unknown[];

test('a turn finds the longest name at each location without moving troops', () => {
  const text = 'Place 2 in IMPERIAL BASIN, 3 at Wind Pass North and 5 in reserves.';
  table(text);
  expect((crest.data.Description as string).startsWith(text)).toBe(true);
  const before = troops();
  s.turn(crest, -15);
  expectHighlights(1, ['Imperial Basin', 'Wind Pass North']);
  expect(troops()).toEqual(before);
  expect(done()).toHaveLength(0);
  expect(crest.is_face_down).toBe(false);
});

test('curly apostrophes and accents match', () => {
  table('Start in Tuek’s Sietch and Café.');
  s.turn(crest, 15);
  expectHighlights(1, ['Tueks Sietch', 'Café']);
});

test('unmatched text only points to the reserves', () => {
  table('Outside Arrakeenshire and Subbasin, choose an unoccupied territory.');
  s.turn(crest, 15);
  expectHighlights(1);
});

test('a single troop without a case only lights up at home', () => {
  table('Place one troop in Basin.');
  s.find('dz:reserve:1:1').destruct();
  const troop = s.find('dz:troop:1:1');
  const p = troop.getPosition();
  play.tanks = [{ seat: 1, troops: [{ home: [p.x, p.y, p.z] }] }];
  s.turn(crest, 15);
  expect(troop.flashed).toBe(true);
  troop.flashed = false;
  troop.setPosition([1, 1, 3]);
  s.turn(crest, -15);
  expect(troop.flashed).toBe(false);
});

test('a renewed border clears on expiry or reload', () => {
  table('Start in Basin.');
  const face = {
    boundaries: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
      ],
    ],
    width: 0.02,
    decals: [],
  };
  play.details = [face];
  paintBasin();
  const basin = s.find('dz:terrain:1');
  const original = lines(basin);
  s.rotate(crest, 15, false, 'White', 120);
  const guide = lines(basin);
  expect(guide.length).toBeGreaterThan(original.length);
  /* Check one second after the first timer and one before the second. */
  s.rotate(crest, -15, false, 'White', basin.duration * 60 - 60);
  expect(lines(basin)).toEqual(guide);
  s.flush();
  expect(lines(basin)).toEqual(original);

  s.rotate(crest, 15, false, 'White', 20);
  expect(lines(basin)).toEqual(guide);
  const saved = s.save();
  s.discardCallbacks();
  s.start();
  paintBasin(saved);
  expect(lines(basin)).toEqual(original);
});

test("turning a tablemate's crest shows their starting positions", () => {
  table('Start in Basin.');
  const red = s.find('dz:order:2');
  expect((red.data.Description as string).startsWith(SECOND)).toBe(true);
  s.turn(red, -15, 'White');
  expectHighlights(2, ['Arrakeen']);
  expect(done()).toHaveLength(0);
});

test('a guest can ready another seat and undo after a drop', () => {
  table('Place 4 in Basin.');
  const red = s.find('dz:order:2');
  s.rotate(crest, 0, true, 'Red');
  expect(done()).toEqual([1]);
  expect(crest.is_face_down).toBe(true);
  expect(red.is_face_down).toBe(false);
  const home = { ...crest.getPosition() };
  s.dropOn(crest, red, 'Red');
  expect({ ...crest.getPosition() }).toEqual(home);
  expect(crest.is_face_down).toBe(true);
  s.rotate(crest, 0, true, 'Red');
  expect(crest.is_face_down).toBe(false);
  expect(done()).toHaveLength(0);
  expectHighlights();
});

test('a flip still marks ready and undoes it', () => {
  table('Place 4 in Basin.');
  s.flip(crest);
  expect(done()).toEqual([1]);
  expect(crest.is_face_down).toBe(true);
  s.flip(crest);
  expect(done()).toHaveLength(0);
  expectHighlights();
});

test.each([{ kind: 'instruction', before: 'forces' }, { kind: 'returns' }, undefined])(
  'a turn has no effect during other ready steps (%j)',
  (step) => {
    const text = 'Place 5 in Basin.';
    table(text);
    if (step) {
      play.opening.steps[0] = { ...step, ready: true };
    } else {
      play.opening = undefined;
      play.phases = [{ id: 'mentat-pause' }];
    }
    refreshOrder();
    const mark = s.find('dz:order:1');
    expect(mark.data.Description).not.toContain(text);
    s.turn(mark, 15);
    expectHighlights();
    expect(done()).toHaveLength(0);
  }
);
