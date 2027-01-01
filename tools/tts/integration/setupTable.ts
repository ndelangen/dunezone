/*
 * The opening deal with late TTS callbacks, ported from SetupTest and its DELAY fixture in
 * test-setup.py. TTS returns an object before its model finishes loading, so alternate spawn
 * callbacks are delayed and the next piece can finish first. A reload keeps the physical objects
 * but loses the callbacks.
 */
import { expect } from 'vite-plus/test';

import { answerStorm } from './battle';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession } from './session';
import { inventory, LEADERS, PLANNERS, positionXz, SEATS, setupData } from './setupFixtures';

export const COIN_KEY = 'setup:coin';
export const FIRST_SHIELD = 'dz:shield:1';
export const LANDING_COVER = 'dz:landing';

type Spawn = { data: Data; callback_function?: (o: FakeObject) => void };

/* The inventory key a spawn belongs to, as the Lua fixture named it. */
function identity(data: Data) {
  const key = /^dz:([^|]+)/.exec((data.GMNotes as string | undefined) ?? '')?.[1];
  if (key === 'private') {
    return `${key}:${data.FogColor}`;
  }
  if (key === 'case' && data.Memo === 'dz:shared') {
    return 'case:shared';
  }
  if (key === 'traitors' && Math.abs(data.Transform?.posZ ?? 0) > 10) {
    return key + (data.Transform.posZ < 0 ? ':1' : ':2');
  }
  if (key?.startsWith('leader:')) {
    return `${key}:${data.Nickname}`;
  }
  return key;
}

export type SetupTable = ReturnType<typeof createSetupTable>;

export function createSetupTable(fixtures: Data = setupData()) {
  let source = fixtures;
  /* Each response is read once: a second fetch for the same key fails, as the Python fixture did. */
  const s = createTestSession(fixtures, {
    fetch: (key: string) => {
      if (!(key in source)) {
        throw new Error(`No fixture answers ${key}`);
      }
      const value = source[key];
      delete source[key];
      return value;
    },
  });
  const g = s.game;
  const expected = new Set([...inventory(), ...PLANNERS]);
  const state = {
    started: [] as string[],
    finished: [] as number[],
    pending: new Map<string, FakeObject>(),
    premature: undefined as string | undefined,
    stalled: undefined as string | undefined,
    hands: { White: [] as FakeObject[], Red: [] as FakeObject[] } as Record<string, FakeObject[]>,
    calls: 0,
  };

  const spawn = g.spawnObjectData as (params: Spawn) => FakeObject;
  g.spawnObjectData = (params: Spawn) => {
    const key = identity(params.data);
    if (!key || !expected.has(key)) {
      return spawn(params);
    }
    state.started.push(key);
    if (key === COIN_KEY) {
      const unfinished = state.pending.values().next().value;
      if (unfinished) {
        state.premature = identity(unfinished.data);
      }
    }
    const callback = params.callback_function;
    if (key === 'map' || !callback) {
      return spawn(params);
    }
    const object = spawn({ data: params.data });
    const id = object.getGUID() as string;
    state.pending.set(id, object);
    object.spawning = true;
    if (key === state.stalled) {
      return object;
    }
    const ordinal = state.started.length;
    g.Wait.frames(
      () => {
        object.spawning = false;
        state.pending.delete(id);
        state.finished.push(ordinal);
        callback(object);
      },
      ordinal % 2 === 0 ? 41 : 2
    );
    return object;
  };

  function allowDeals(piece: FakeObject) {
    piece.deal = (count: number, color: string) => {
      expect(piece.is_face_down && !piece.isDestroyed()).toBe(true);
      state.calls += 1;
      for (let i = 0; i < count; i += 1) {
        const card = piece.type === 'Card' ? piece : (piece.takeObject() as FakeObject);
        card.setPosition({ x: 0, y: 1, z: color === 'White' ? -28 : 28 });
        state.hands[color]!.push(card);
      }
    };
  }
  const table = {
    s,
    g,
    state,
    expected,
    /* Later fetches read these responses instead. */
    useFixtures(next: Data) {
      source = next;
    },
    enableClock() {
      g.Time = new Proxy({}, { get: () => (s.now as () => number)() / 60 });
    },
    /* A reload: the callbacks are lost and the spawning pieces stop waiting for them. */
    interrupt() {
      s.discardCallbacks();
      for (const object of state.pending.values()) {
        object.spawning = false;
      }
      state.pending.clear();
    },
    load(saved: string) {
      s.start();
      g.onLoad(saved);
    },
    dealHands() {
      state.hands = { White: [], Red: [] };
      state.calls = 0;
      for (const [color, cards] of Object.entries(state.hands)) {
        g.Player[color].getHandCount = () => 1;
        g.Player[color].getHandObjects = () => cards;
      }
      for (const piece of s.objects()) {
        if (piece.type === 'Deck' || piece.type === 'Card') {
          allowDeals(piece);
        }
      }
    },
    handSizes: () => SEATS.map((color) => state.hands[color]!.length),
    opening: () => s.state().opening as Data,
    expectParked(piece: FakeObject) {
      const tag = piece.getGMNotes() as string;
      expect(piece.getPosition().y, tag).toBeLessThan(0);
      expect(piece.getLock(), tag).toBe(true);
      expect(piece.interactable, tag).toBeFalsy();
      const colors = new Set(Object.keys(g.Player).filter((key) => key !== 'getPlayers' && key !== 'Action'));
      colors.add('Grey').add('Black');
      expect(new Set(Object.values(piece.hidden ?? {})), tag).toEqual(colors);
    },
    expectDeal(withSkills = false) {
      s.flush(2000);
      const saved = s.state();
      expect(saved).not.toHaveProperty('queue');
      const later = (saved.later as Data[]).map((data) => (data.GMNotes as string).replace(/^dz:/, ''));
      expect(later.filter((key) => PLANNERS.has(key)).sort((a, b) => a.localeCompare(b))).toEqual(
        [...PLANNERS].sort((a, b) => a.localeCompare(b))
      );
      expect([...state.pending.keys()]).toHaveLength(0);
      expect(state.premature, `Setup began while ${state.premature} was still loading`).toBeUndefined();
      expect([...state.started].sort((a, b) => a.localeCompare(b))).toEqual(
        [...inventory()].sort((a, b) => a.localeCompare(b))
      );
      expect(state.started.at(-1)).toBe(COIN_KEY);
      const objects = s.objects();
      const present = objects.map((o) => identity(o.data));
      expect(
        present.filter((key): key is string => Boolean(key) && expected.has(key!)).sort((a, b) => a.localeCompare(b))
      ).toEqual([...inventory()].sort((a, b) => a.localeCompare(b)));
      expect(present.includes('setup:slot') || present.includes('setup:label')).toBe(false);
      const [deck, ...others] = objects.filter((o) => o.getGMNotes() === 'dz:traitors');
      expect(others).toHaveLength(0);
      expect(deck!.is_face_down).toBe(true);
      expect(positionXz(deck!)).toEqual([withSkills ? -1.38 : 0, 4]);
      expect(deck!.getQuantity()).toBe(LEADERS.length * SEATS.length);
      expect(deck!.shuffles).toBe(1);
      const zones = objects.filter((o) => o.data.Name === 'FogOfWarTrigger').map((o) => o.data.FogColor as string);
      expect(zones.sort((a, b) => a.localeCompare(b))).toEqual([...SEATS].sort((a, b) => a.localeCompare(b)));
      expect(objects.some((o) => (o.getGMNotes() as string).startsWith('dz:plan:'))).toBe(false);
      SEATS.forEach((color, index) => {
        const i = index + 1;
        const first = Math.max(state.started.indexOf(`private:${color}`), state.started.indexOf(`shield:${i}`));
        expect(first).toBeLessThan(state.started.indexOf('traitors'));
        for (const name of LEADERS) {
          expect(first).toBeLessThan(state.started.indexOf(`leader:${i}:${name}`));
        }
      });
    },
    /* Presses a deal control; a completed deal leaves only a noninteractive status caption. */
    deal(key: string, color = 'White', x = 0) {
      const control = s.find('dz:opening:' + key);
      expect(positionXz(control)).toEqual([x, -4.8]);
      expect(s.press(control, color)).toBe(!control.interactable);
      s.flush();
    },
    startPlannerDeal() {
      table.expectDeal();
      g.Player.Red.seated = true;
      const tile = s.find('dz:setup:coin');
      const steps = table.opening().steps.length as number;
      for (let i = 0; i < steps - 1; i += 1) {
        s.turn(tile, 15);
      }
      expect(state.started.some((key) => PLANNERS.has(key))).toBe(false);
      answerStorm(s);
    },
  };

  const picks = ['a', 'b'].map((prefix, i) => ({ id: prefix.repeat(32), seat: i + 1, ready: true }));
  table.load(JSON.stringify({ stage: 'swap', count: 2, rule: 'kiss', picks }));
  s.flush();
  s.flip(s.find('dz:swap:start'), 0);
  return table;
}
