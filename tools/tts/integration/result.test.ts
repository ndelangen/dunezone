/* Ported from test-result.py: the Mentat Pause result wreath. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import type { Data, FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createTestSession, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let play: Data;
let notice: string | undefined;
let wreath: FakeObject;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  s.game.printToAll = (text: string) => {
    notice = text;
  };
  notice = undefined;
  run();
  prepare(3);
  wreath = s.find('dz:result:coin');
});

afterEach(() => {
  s.uninstall();
});

const m = () => s.modules();

/* Runs the script again, as a reload does. */
function run() {
  s.start();
  m().MoveClock.restore();
}

function phase(step: number) {
  play.phaseStep = step;
  m().Order.phase(playState(play));
  m().Result.phase(playState(play));
  s.flush();
}

function track() {
  play.map = (s.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:map' } }) as FakeObject).getGUID();
  play.storm = 5;
  m().Phase.start(playState(play));
  s.flush();
}

function prepare(count: number | undefined, save?: string) {
  play = save
    ? JSON.parse(save)
    : {
        count,
        order: [],
        phases: [
          { id: 'battle', label: 'Battle', symbol: '/vector/icon/combat.svg' },
          { id: 'mentat-pause', before: 'mentat-pause', label: 'Vote', symbol: '/vector/icon/balance.svg' },
          { id: 'mentat-pause', label: 'Mentat Pause', symbol: '/vector/icon/mentat.svg' },
        ],
      };
  const { session } = s.session();
  session.state.play = playState(play);
  for (let i = 0; i < play.count; i += 1) {
    const color = seatColors[i];
    session.seats[i] = color;
    s.game.Player[color].seated = true;
    if (!save) {
      play.order[i] = {
        seat: i + 1,
        name: `${color} house`,
        color: '#C27E25',
        token: `/published/faction-tokens/${i + 1}/token.jpg`,
      };
    }
  }
  phase(play.phaseStep ?? 2);
}

function imitate(tag: string) {
  const p = s.find('dz:result:coin').getPosition();
  const o = s.spawnObjectData({
    data: { GMNotes: tag, Name: 'Custom_Tile', Transform: { posX: p.x, posY: 1, posZ: p.z } },
  }) as FakeObject;
  const accepted = m().Result.drop(tableObject(o), playState(play), 'White') as boolean;
  o.destruct();
  return accepted;
}

function nominees() {
  return s
    .objects()
    .map((o) => o.getGMNotes() as string)
    .filter((tag) => /^dz:result:\d+$/.test(tag))
    .map((tag) => Number(tag.slice('dz:result:'.length)))
    .sort((a, b) => a - b);
}

const copy = (value: unknown) => JSON.parse(JSON.stringify(value ?? null)) as unknown;
const done = () => Object.values(play.turns?.done ?? {});
const tagged = (prefix: string) => s.objects().some((o) => (o.getGMNotes() as string).startsWith(prefix));

function reload() {
  const saved = s.save();
  const count = s.objects().length;
  const expected = JSON.parse(saved) as Data;
  expect(expected).not.toHaveProperty('ending');
  const pending = play.result ? [] : nominees();
  run();
  prepare(undefined, saved);
  expect(s.objects()).toHaveLength(count - pending.length);
  expect(s.state()).toEqual(expected);
}

function nominate(seat: number, actor = 'White') {
  const crest = s.find(`dz:order:${seat}`);
  const before = copy(crest.getPosition());
  s.dropOn(crest, wreath, actor);
  expect(copy(crest.getPosition())).toEqual(before);
}

test('only the standard pause', () => {
  phase(0);
  expect(wreath.isDestroyed()).toBe(true);
  phase(1);
  expect(tagged('dz:result:')).toBe(false);
  phase(2);
  const coin = s.find('dz:result:coin');
  const [relief] = Object.values(coin.getAttachments()) as Data[];
  expect(relief.url).toBe(staticUrl('/obj/icon/wreath.obj'));
  expect(s.game.tryObjectEnterContainer(s.spawnObjectData({ data: { Name: 'Bag', Transform: {} } }), coin)).toBe(false);
  s.flip(coin);
  expect(play.result.kind).toBe('none');
  s.flip(coin);
  phase(3);
  expect(play.result).toBeUndefined();
  expect(coin.isDestroyed()).toBe(true);
});

test('one winner and a resume', () => {
  s.flip(s.find('dz:order:1'));
  nominate(2);
  expect(done()).toEqual([1]);
  reload();
  expect(nominees()).toEqual([]);
  nominate(2);
  s.flip(wreath);
  expect(play.result.kind).toBe('faction');
  expect(notice).toContain('Red house won.');
  reload();
  s.rotate(wreath, 0, true, 'Orange');
  expect(play.result).toBeUndefined();
  expect(done()).toHaveLength(0);
  expect(play.phaseStep).toBe(2);
});

test('a guest can ready another faction and undo after a reload', () => {
  const red = s.find('dz:order:2');
  s.rotate(red, 0, true, 'Orange');
  expect(done()).toEqual([2]);
  expect(red.is_face_down).toBe(true);
  expect(s.find('dz:order:3').is_face_down).toBe(false);
  expect(nominees()).toEqual([]);
  reload();
  s.rotate(red, 0, true, 'White');
  expect(red.is_face_down).toBe(false);
  expect(done()).toHaveLength(0);
});

test('a reload discards unfinished nominations from older saves', () => {
  nominate(2);
  const saved = s.state();
  saved.ending = { seats: [2], by: 'White' };
  run();
  prepare(undefined, JSON.stringify(saved));
  expect(nominees()).toEqual([]);
  expect(s.state()).not.toHaveProperty('ending');
});

test('an extra vote uses the crest even when its player is away', () => {
  /* Red sits in seat two but goes first in storm order. */
  [play.order[0], play.order[1]] = [play.order[1], play.order[0]];
  play.phases[1].allPlayersMustBeReady = true;
  phase(1);
  s.game.Player.Red.seated = false;
  const red = s.find('dz:order:2');
  s.rotate(red, 0, true, 'Orange');
  expect(done()).toEqual([1]);
  expect(red.is_face_down).toBe(true);
});

test('an unseated color cannot change a ready vote', () => {
  const red = s.find('dz:order:2');
  s.rotate(red, 0, true, 'Blue');
  expect(red.is_face_down).toBe(false);
  expect(done()).toHaveLength(0);
});

test('the order crests stay parked across a reload and return for the next vote', () => {
  const crests = [1, 2, 3].map((i) => s.find(`dz:order:${i}`));
  s.game.Time = { time: 0 };
  crests[0].isSmoothMoving = () => false;
  for (let round = 0; round < 3; round += 1) {
    /* Leave the phase before the flipped crest's return callback runs. */
    s.flip(crests[0], 16);
    expect(crests[0].getLock()).toBeTruthy();
    phase(0);
    for (const crest of crests) {
      expect(crest.getLock()).toBeTruthy();
      expect(crest.interactable).toBeFalsy();
    }
    reload();
    for (const crest of crests) {
      expect(crest.getLock()).toBeTruthy();
      expect(crest.interactable).toBeFalsy();
      expect(Object.values(crest.hidden)).toContain('White');
    }
    phase(2);
    crests.forEach((crest, i) => {
      expect(s.find(`dz:order:${i + 1}`).getGUID()).toBe(crest.getGUID());
      expect(crest.getLock()).toBeFalsy();
      expect(crest.interactable).toBeTruthy();
      expect(crest.is_face_down).toBe(false);
      expect(Object.keys(crest.hidden ?? {})).toHaveLength(0);
    });
  }
});

test('advancing mid-resume clears the wreath', () => {
  nominate(1);
  s.flip(wreath);
  expect(play.result.kind).toBe('faction');
  s.flip(wreath, 1);
  phase(3);
  expect(play.result).toBeUndefined();
  phase(5);
  expect(s.find('dz:result:coin').getGUID()).not.toBe(wreath.getGUID());
  expect(nominees()).toEqual([]);
});

test('an alliance and manual corrections', () => {
  for (const seat of [2, 1, 3, 1]) {
    nominate(seat);
  }
  expect(nominees()).toEqual([1, 2, 3]);
  const miniature = s.find('dz:result:1');
  expect(s.game.tryObjectEnterContainer(s.spawnObjectData({ data: { Name: 'Bag', Transform: {} } }), miniature)).toBe(
    false
  );
  s.dropOn(miniature, wreath);
  expect(miniature.isDestroyed()).toBe(true);
  s.flip(wreath);
  expect(play.result.kind).toBe('alliance');
  expect(notice).toContain('Red house and Orange house won as an alliance.');
  s.flip(wreath);
  nominate(1);
  s.turn(wreath, 15);
  expect(nominees()).toEqual([]);
  s.flip(wreath);
  expect(play.result.kind).toBe('none');
  s.flip(wreath);
  expect(play.result).toBeUndefined();
});

test('players can share nominations and declare for another faction', () => {
  expect(imitate('dz:faction:2')).toBeFalsy();
  expect(imitate('dz:order:2')).toBeFalsy();
  s.dropOn(s.find('dz:order:1'), s.find('dz:order:2'));
  expect(nominees()).toEqual([]);
  nominate(1, 'Blue');
  expect(nominees()).toEqual([]);
  nominate(2);
  nominate(1, 'Red');
  expect(nominees()).toEqual([1, 2]);
  s.dropOn(s.find('dz:result:1'), wreath, 'Orange');
  expect(nominees()).toEqual([2]);
  s.game.Player.Blue.seated = true;
  s.rotate(wreath, 0, true, 'Blue');
  expect(copy(play.result.seats)).toEqual([2]);
  expect(play.result.by).toBe('Blue');
});

test('a declared result blocks the phase track until the resume', () => {
  track();
  const [pause, battle] = [s.find('dz:phase:3'), s.find('dz:phase:1')];
  const allReady = () => {
    ['White', 'Red', 'Orange'].forEach((color, i) => {
      s.rotate(s.find(`dz:order:${i + 1}`), 0, true, color);
    });
    expect(done()).toHaveLength(3);
  };
  allReady();
  const next = pause.menu['Start turn 2'];
  const previous = pause.menu['Previous phase'];
  nominate(1);
  s.flip(wreath);
  expect(s.find('dz:phase:title').data.Text.Text).toContain('Victory');
  expect(play.turns).toBeUndefined();
  /* With every crest ready, only the declared result can block these actions. */
  for (const action of [next, previous]) {
    action('White');
    s.flush(30);
    expect(play.phaseStep).toBe(2);
  }
  expect(play.result.kind).toBe('faction');
  expect(pause.getLock()).toBeTruthy();
  expect(battle.getLock()).toBeTruthy();
  s.flip(wreath);
  expect(play.result).toBeUndefined();
  expect(s.find('dz:phase:title').data.Text.Text).toContain('Mentat Pause');
  expect(pause.getLock()).toBeFalsy();
  allReady();
  pause.menu['Start turn 2']('White');
  s.flush();
  expect(play.phaseStep).toBe(3);
  expect(battle.getLock()).toBeFalsy();
  expect(pause.getLock()).toBeTruthy();
  expect(wreath.isDestroyed()).toBe(true);
});

test('the wreath must be released in public to declare', () => {
  nominate(1);
  wreath.held_by_color = 'White';
  s.flip(wreath);
  expect(play.result).toBeUndefined();
  wreath.held_by_color = undefined;
  wreath.setPosition([0, 1, -32]);
  s.flip(wreath);
  expect(play.result).toBeUndefined();
  s.game.onObjectDrop('White', wreath);
  s.flush();
  /* Moving a private zone over the wreath leaves it at its usual coordinates. */
  const shield = s.spawnObjectData({ data: { Name: 'FogOfWarTrigger', GMNotes: 'dz:private', FogColor: 'White' } });
  wreath.zones = [shield];
  s.flip(wreath);
  expect(play.result).toBeUndefined();
  expect(nominees()).toEqual([1]);
  wreath.zones = [];
  s.game.onObjectDrop('White', wreath);
  s.flush();
  s.flip(wreath);
  expect(play.result.kind).toBe('faction');
});

test('destroying the wreath does not strand the table', () => {
  nominate(2);
  s.flip(wreath);
  wreath.destruct();
  s.flush();
  expect(play.result.kind).toBe('faction');
  const restored = s.find('dz:result:coin');
  expect(restored.getGUID()).not.toBe(wreath.getGUID());
  s.flip(restored);
  expect(play.result).toBeUndefined();
  expect(s.find('dz:order:1')).toBeDefined();
});

test('seat changes preserve the shared nominations and the declared result', () => {
  const g = s.game;
  nominate(2);
  nominate(1, 'Orange');
  g.onPlayerChangeColor('Grey');
  /* TTS can report the new color a frame before it updates the old seat. */
  g.Player.Orange.seated = false;
  s.flush();
  expect(nominees()).toEqual([1, 2]);
  s.rotate(wreath, 0, true, 'Red');
  const declared = copy(play.result);
  expect(declared).toEqual({ seats: [2, 1], kind: 'alliance', by: 'Red' });
  g.Player.Red.seated = false;
  g.onPlayerChangeColor('Grey');
  s.flush();
  expect(copy(play.result)).toEqual(declared);
  expect(s.find('dz:result:1').highlighted).toBe(true);
});

test('another player can cancel after the last editor disconnects', () => {
  nominate(2, 'Red');
  s.game.onPlayerDisconnect(s.game.Player.Red);
  s.flush();
  expect(nominees()).toEqual([2]);
  s.turn(wreath, 15, 'Orange');
  expect(nominees()).toEqual([]);
  expect(play.result).toBeUndefined();
});

test('sixteen crests fit between the treachery bay and the turn track', () => {
  prepare(16);
  const at = wreath.getPosition();
  expect(Math.hypot(at.x, at.z)).toBeGreaterThan(17.8 + 0.87);
  for (let count = 1; count <= 16; count += 1) {
    nominate(count);
    const points: [number, number][] = [];
    const width = count <= 2 ? 1.24 : 0.84;
    for (let seat = 1; seat <= count; seat += 1) {
      const p = s.find(`dz:result:${seat}`).getPosition();
      const where = `${count} nominees, seat ${seat}`;
      expect(p.x, where).toBeLessThan(at.x);
      expect(Math.hypot(p.x - at.x, p.z - at.z), where).toBeGreaterThan(0.87 + width / 2);
      expect(Math.hypot(p.x, p.z), where).toBeGreaterThan(17.8 + width / 2);
      expect(Math.hypot(p.x, p.z), where).toBeLessThan(21.3 - width / 2);
      expect(p.z, where).toBeGreaterThan(6.5 + width / 2);
      for (const [x, z] of points) {
        expect(Math.hypot(p.x - x, p.z - z), where).toBeGreaterThan(width);
      }
      points.push([p.x, p.z]);
    }
  }
  reload();
  phase(3);
  expect(nominees()).toEqual([]);
  expect(tagged('dz:result:')).toBe(false);
});
