/* Ported from test-setup.py: the opening deal with late TTS callbacks. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { inventory, PLANNERS, positionXyz, SEATS, setupData } from './setupFixtures';
import { COIN_KEY, createSetupTable, FIRST_SHIELD, LANDING_COVER } from './setupTable';
import type { SetupTable } from './setupTable';

let t: SetupTable;

beforeEach(() => {
  t = createSetupTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const byText = (a: string, b: string) => a.localeCompare(b);

/* Wraps spawnObjectData, as a test's Lua prelude did, so each new piece can be changed. */
function onSpawn(change: (piece: FakeObject, params: Data) => void) {
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: Data) => {
    const piece = spawn(params) as FakeObject;
    change(piece, params);
    return piece;
  };
}

test('the callbacks finish out of order', () => {
  t.expectDeal();
  const completed = [...t.state.finished];
  expect(completed, 'The test did not reorder any callbacks').not.toEqual([...completed].sort((a, b) => a - b));
});

function waitForWheels() {
  for (let i = 0; i < 600; i += 1) {
    t.s.flush(1);
    const waiting = [...t.state.pending.values()].filter((piece) =>
      (piece.getGMNotes() as string).startsWith('dz:wheel:')
    );
    if (waiting.length > 0) {
      return waiting;
    }
  }
  throw new Error('No wheel awaiting its spawn callback');
}

test('a reload during the planner arrival releases the temporary cover', () => {
  t.startPlannerDeal();
  const waiting = waitForWheels();
  for (const wheel of waiting) {
    expect(wheel.getPosition().y).toBeLessThan(0);
    expect(Object.values(wheel.hiders![LANDING_COVER] as object)).toContain('Grey');
  }
  const saved = t.s.save();
  t.interrupt();
  t.load(saved);
  t.s.flush(2000);
  expect(t.state.started.filter((key) => PLANNERS.has(key)).sort(byText)).toEqual([...PLANNERS].sort(byText));
  for (const wheel of waiting) {
    expect(wheel.isDestroyed()).toBe(false);
    expect(wheel.getPosition().y).toBeGreaterThan(0);
    expect(wheel.getLock()).toBe(true);
    expect(wheel.interactable).toBe(true);
    expect(wheel.hiders![LANDING_COVER]).toBeUndefined();
  }
});

test('private models load below the table and land under owner cover', () => {
  t.enableClock();
  onSpawn((object, params) => {
    const tag = (params.data.GMNotes as string | undefined) ?? '';
    if (!/^dz:(wheel|dial|leader):/.test(tag)) {
      return;
    }
    object.initialY = params.data.Transform.posY;
    let movingUntil = 0;
    object.isSmoothMoving = () => t.g.Time.time < movingUntil;
    const position = object.setPosition;
    object.setPosition = (p: Data) => {
      const y = Array.isArray(p) ? p[1] : p.y;
      if (y > 0 && object.firstLanding === undefined) {
        object.firstLanding = object.hiders?.[LANDING_COVER] ?? false;
        movingUntil = t.g.Time.time + 0.2;
        t.g.Wait.frames(() => {
          object.inFlight = object.hiders?.[LANDING_COVER];
        }, 8);
      }
      position(p);
    };
  });
  t.startPlannerDeal();
  t.s.flush(2000);
  expect([...new Set(t.state.started)].sort(byText)).toEqual([...inventory(), ...PLANNERS].sort(byText));
  expect(t.state.started).toHaveLength(inventory().size + PLANNERS.size);
  expect(t.state.pending.size).toBe(0);
  SEATS.forEach((color, index) => {
    const i = index + 1;
    for (const tag of [`wheel:${color}:advanced`, `dial:${color}:0`, `dial:${color}:1`, `leader:${i}`]) {
      const piece = find('dz:' + tag);
      expect(piece.initialY, tag).toBeLessThan(0);
      for (const hidden of [piece.firstLanding, piece.inFlight]) {
        const colors = Object.values(hidden as object);
        expect(
          SEATS.filter((seat) => !colors.includes(seat)),
          tag
        ).toEqual([color]);
        expect(colors, tag).toContain('Grey');
      }
      expect(piece.hiders![LANDING_COVER], tag).toBeUndefined();
      expect(Boolean(piece.getLock()), tag).toBe(tag.startsWith('wheel:'));
    }
  });
});

test('the shields stay offscreen when the texture starts loading after the spawn', () => {
  const condition = (done: () => void, ready: () => boolean) => {
    if (ready()) {
      done();
      return;
    }
    t.g.Wait.frames(() => condition(done, ready), 1);
  };
  t.g.Wait.condition = condition;
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: Data) => {
    if (params.data.GMNotes === FIRST_SHIELD) {
      const callback = params.callback_function;
      params.callback_function = (piece: FakeObject) => {
        callback(piece);
        t.g.Wait.frames(() => {
          piece.loading_custom = true;
        }, 1);
      };
    }
    return spawn(params);
  };
  t.s.flush(300);
  const shield = find(FIRST_SHIELD);
  expect(shield.loading_custom).toBe(true);
  t.expectParked(shield);
  expect(Math.abs(shield.getPosition().x)).toBeGreaterThan(35);
  shield.loading_custom = false;
  t.expectDeal();
  expect(shield.getPosition().y).toBeGreaterThan(0);
  expect(Object.keys(shield.hidden ?? {})).toHaveLength(0);
});

test('the crests wait offscreen and land in their sockets after the rim loads', () => {
  t.enableClock();
  onSpawn((object, params) => {
    const tag = (params.data.GMNotes as string | undefined) ?? '';
    if (tag === 'dz:inlay:rim') {
      object.loading_custom = true;
    }
    if (/^dz:faction:\d+$/.test(tag)) {
      object.initialY = params.data.Transform.posY;
    }
  });
  t.s.flush(300);
  const starts = new Map<number, [string, number, number]>();
  for (const i of [1, 2]) {
    const crest = find(`dz:faction:${i}`);
    expect(crest.initialY).toBeLessThan(0);
    expect(crest.getPosition().y).toBeLessThan(0);
    expect(crest.getLock()).toBe(true);
    expect(crest.interactable).toBeFalsy();
    for (const seat of SEATS) {
      expect(Object.values(crest.hidden ?? {})).toContain(seat);
    }
    expect(Math.abs(crest.getPosition().x)).toBeGreaterThan(35);
    const target = JSON.parse((crest.memo as string).slice('dz:stowed:'.length)) as number[];
    starts.set(i, [crest.getGUID() as string, target[3]!, target[4]!]);
  }
  find('dz:inlay:rim').loading_custom = false;
  t.expectDeal();
  for (const [i, [guid, x, z]] of starts) {
    const crest = find(`dz:faction:${i}`);
    expect(crest.getGUID()).toBe(guid);
    expect(crest.getPosition().x).toBeCloseTo(x, 7);
    expect(crest.getPosition().z).toBeCloseTo(z, 7);
    expect(crest.getPosition().y).toBeGreaterThan(0);
    expect(crest.getLock()).toBeFalsy();
    expect(crest.interactable).toBe(true);
    expect(Object.values(crest.hidden ?? {})).toHaveLength(0);
  }
});

test('a reload restores the in-flight positions and locks', () => {
  t.g.Time = { time: 1 };
  onSpawn((piece) => {
    piece.isSmoothMoving = () => true;
  });
  let saved = '';
  let moving: [FakeObject, Data][] = [];
  for (let i = 0; i < 500 && moving.length === 0; i += 1) {
    t.s.flush(1);
    saved = t.s.save();
    const moves = (JSON.parse(saved).moving ?? {}) as Record<string, Data>;
    if (Object.values(moves).some((move) => !move.locked)) {
      moving = Object.entries(moves).map(([guid, move]) => [t.g.getObjectFromGUID(guid) as FakeObject, move]);
    }
  }
  expect(moving.length, 'No in-flight piece found').toBeGreaterThan(0);
  for (const [piece] of moving) {
    expect(piece.getLock()).toBe(true);
    expect(piece.interactable).toBeFalsy();
  }
  t.interrupt();
  t.g.Time = undefined;
  t.load(saved);
  for (const [piece, move] of moving) {
    expect(Boolean(piece.getLock())).toBe(move.locked);
    expect(piece.interactable).toBe(move.interactive);
    expect(positionXyz(piece)).toEqual(move.position);
  }
  t.expectDeal();
  expect(t.s.state()).not.toHaveProperty('moving');
});

test.each([true, false])('a save omits the phase step until the track starts (phases %s)', (hasPhases) => {
  if (!hasPhases) {
    t.s.uninstall();
    const fixtures = setupData();
    fixtures.catalogue.phases = [];
    t = createSetupTable(fixtures);
  }
  let saved: Data | undefined;
  for (let i = 0; i < 500; i += 1) {
    t.s.flush(1);
    const state = t.s.state();
    if ('map' in state) {
      saved = state;
      break;
    }
  }
  expect(saved, 'The board never appeared in the save').toBeDefined();
  expect(saved).not.toHaveProperty('phaseStep');
  t.s.flush(1);
  const started = t.s.state();
  expect(started.auction).not.toHaveProperty('lotStep');
  expect(started.auction).not.toHaveProperty('number');
  if (hasPhases) {
    expect(started.phaseStep).toBe(0);
  } else {
    expect(started).not.toHaveProperty('phaseStep');
  }
});

test('a reload during the deal', () => {
  const halfway = Math.floor(inventory().size / 2);
  let found = false;
  for (let i = 0; i < 1000; i += 1) {
    t.s.flush(1);
    if (t.state.started.length < halfway) {
      continue;
    }
    if (t.state.pending.size > 0 && t.state.finished[0]) {
      found = true;
      break;
    }
  }
  expect(found, 'No in-flight piece midway through the deal').toBe(true);
  const saved = t.s.save();
  expect(JSON.parse(saved).queue.length, 'The deal must still have unspawned pieces').toBeGreaterThan(0);
  expect(t.state.started).not.toContain(COIN_KEY);
  t.interrupt();
  t.load(saved);
  t.expectDeal();
});

test('a reload while a staged piece still has no GUID', () => {
  onSpawn((piece) => {
    const guid = piece.getGUID;
    piece.getGUID = () => (piece.spawning ? '' : guid());
  });
  let held: FakeObject[] = [];
  for (let i = 0; i < 500 && held.length === 0; i += 1) {
    t.s.flush(1);
    held = [...t.state.pending.values()].filter((p) =>
      ((p.memo as string | undefined) ?? '').startsWith('dz:landing:')
    );
  }
  expect(held.length, 'No staged model awaiting a GUID').toBeGreaterThan(0);
  const piece = held[0]!;
  expect(piece.getGUID()).toBe('');
  expect(piece.getLock()).toBe(true);
  const position = JSON.parse((piece.memo as string).slice('dz:landing:'.length)) as number[];
  const saved = t.s.save();
  t.interrupt();
  t.load(saved);
  expect(piece.getGUID()).not.toBe('');
  expect(piece.memo).toBe('');
  expect(Boolean(piece.getLock())).toBe((piece.getGMNotes() as string).startsWith('dz:wheel:'));
  expect(piece.interactable).toBe(true);
  expect(positionXyz(piece)).toEqual(position.slice(0, 3));
  t.expectDeal();
});

test('a reload after the last spawn', () => {
  t.state.stalled = 'shield:1';
  t.s.flush(300);
  const saved = t.s.save();
  expect(JSON.parse(saved).queue, 'Every piece should already be on the table').toHaveLength(0);
  const first = find(FIRST_SHIELD);
  const second = find('dz:items:1');
  expect(first.spawning).toBe(true);
  t.s.discardCallbacks();
  /* A faction's extras case can still be fetching its mesh after spawning. */
  second.loading_custom = true;
  t.load(saved);
  t.s.flush(120);
  expect(t.state.started).not.toContain(COIN_KEY);
  first.spawning = false;
  t.state.pending.delete(first.getGUID() as string);
  t.s.flush(120);
  expect(t.state.started).not.toContain(COIN_KEY);
  second.loading_custom = false;
  t.expectDeal();
});

test('a missing callback warns without opening', () => {
  t.state.stalled = 'shield:1';
  const messages: string[] = [];
  t.g.printToAll = (text: string) => messages.push(text);
  t.s.flush(1799);
  const shield = find(FIRST_SHIELD);
  expect(shield.spawning).toBe(true);
  expect(messages.join(' ').toLowerCase()).not.toContain('reload');
  messages.length = 0;
  t.s.flush(300);
  const warning = messages.join(' ');
  expect(warning).toContain(shield.getName());
  expect(warning.toLowerCase()).toContain('save');
  expect(warning.toLowerCase()).toContain('reload');
  expect(t.state.started).not.toContain(COIN_KEY);
});
