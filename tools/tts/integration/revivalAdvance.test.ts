/* Ported from test-revival-advance.py: the phase tracker advancing while other factions can still revive. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable;
let messages: [string, string][];
let phase: FakeObject;
let next: FakeObject;

beforeEach(() => {
  t = createRevivalTable().start('2 forces', false, 3);
  messages = [];
  t.g.printToColor = (text: string, color: string) => messages.push([color, text]);
  phase = t.s.find('dz:phase:2');
  next = t.s.find('dz:phase:3');
});

afterEach(() => {
  t.s.uninstall();
});

function navigate(color = 'Red', action = 'Next phase') {
  phase.menu[action](color);
  t.s.flush(30);
}

const passAll = () => ['White', 'Red', 'Orange'].forEach((color, i) => t.s.find(`dz:order:${i + 1}`).menu.Pass(color));

test('missing phase controls recover without reopening a pass', () => {
  t.s.find('dz:order:3').menu.Pass('Orange');
  phase.destruct();
  t.s.find('dz:phase:title').destruct();
  t.s.flush(3);
  phase = t.s.find('dz:phase:2');
  expect(phase.getLock()).toBe(false);
  expect(t.s.find('dz:phase:title').data.Text.Text).toContain('2 not ready');
  expect(t.pendingSeats()).toBe('1,2');
  navigate();
  navigate();
  expect(t.play.phaseStep).toBe(2);
  expect(next.getLock()).toBe(false);
});

test('pending names and private reminders, then a non-host override', () => {
  t.s.find('dz:order:3').menu.Pass('Orange');
  navigate('Orange');
  expect(t.play.phaseStep).toBe(1);
  const reminders = messages.filter(([, text]) => text.includes('Your revival')).map(([color]) => color);
  expect(reminders.sort()).toEqual(['Red', 'White']);
  const [recipient, message] = messages.at(-1)!;
  expect(recipient).toBe('Orange');
  expect(message).toContain('White, Red');
  expect(message).not.toContain('Orange');
  expect(message).toContain('Repeat');
  navigate('Orange');
  expect(t.play.phaseStep).toBe(2);
});

test("a new player cannot confirm someone else's warning", () => {
  navigate('White');
  navigate();
  expect(t.play.phaseStep).toBe(1);
  t.g.Player.Red.steam_id = 'new-player';
  navigate();
  expect(t.play.phaseStep).toBe(1);
  navigate();
  expect(t.play.phaseStep).toBe(2);
});

test('reversing the direction requires a new confirmation', () => {
  navigate();
  t.s.rotate(phase, -30, false, 'Red', 30);
  expect(t.play.phaseStep).toBe(1);
  navigate('Red', 'Previous phase');
  expect(t.play.phaseStep).toBe(0);
});

test('a clockwise turn and the next menu confirm the same direction', () => {
  /* TTS calls tryObjectRotate first. E requests +30 degrees and the script owns the transition. */
  expect(t.g.tryObjectRotate(phase, 30, 0, 'Red', 0, 0)).toBe(false);
  t.s.flush(30);
  expect(t.play.phaseStep).toBe(1);
  expect(messages.some(([, message]) => message.includes('Repeat'))).toBe(true);
  navigate();
  expect(t.play.phaseStep).toBe(2);
  expect(phase.getLock()).toBe(true);
  expect(next.getLock()).toBe(false);
  t.s.rotate(next, -30, false, 'Red', 30);
  expect(t.play.phaseStep).toBe(1);
  expect(phase.getLock()).toBe(false);
  expect(next.getLock()).toBe(true);
});

test('a flip, a drop and idle controls cannot move a ready track', () => {
  passAll();
  expect(t.pendingSeats()).toBe('');
  expect(phase.getLock()).toBe(false);
  expect(next.getLock()).toBe(true);
  expect(t.s.find('dz:phase:1').getLock()).toBe(true);
  expect(t.g.tryObjectRotate(phase, 0, 180, 'Red', 0, 0)).toBe(false);
  expect(t.g.tryObjectRotate(next, 30, 0, 'Red', 0, 0)).toBe(false);
  t.s.flip(phase);
  t.s.flip(next);
  t.s.turn(next, 30, 'Red');
  t.s.turn(next, -30, 'Red');
  t.g.onObjectRotate(phase, 30, 0, 'Red', 0, 0);
  t.s.flush(30);
  for (const name of ['Next phase', 'Previous phase']) {
    const callback = next.menu[name];
    if (callback) {
      callback('Red');
      t.s.flush(30);
    }
  }
  t.s.dropOn(phase, next, 'Red');
  t.s.dropOn(next, phase, 'Red');
  expect(t.play.phaseStep).toBe(1);
  expect(messages.some(([, message]) => message.includes('Repeat'))).toBe(false);
});

test('a double click cannot confirm its own warning', () => {
  phase.menu['Next phase']('Red');
  phase.menu['Next phase']('Red');
  expect(t.play.phaseStep).toBe(1);
  t.s.flush(30);
  navigate();
  expect(t.play.phaseStep).toBe(2);
});

test('the override expires', () => {
  navigate();
  t.s.flush(241);
  navigate();
  expect(t.play.phaseStep).toBe(1);
});

test('a new attempt rechecks the current claims', () => {
  navigate();
  passAll();
  messages.length = 0;
  navigate('Orange');
  expect(t.play.phaseStep).toBe(2);
  expect(messages.some(([, text]) => text.toLowerCase().includes('revival'))).toBe(false);
});

test('a guest can confirm a readiness skip after a seat change', () => {
  t.play.phases[0].allPlayersMustBeReady = true;
  t.step(0);
  const vote = t.s.find('dz:phase:1');
  for (const color of ['White', 'Red']) {
    vote.menu['Next phase'](color);
    t.s.flush(30);
    expect(t.play.phaseStep).toBe(0);
  }
  t.g.Player.Red.steam_id = 'another-player';
  vote.menu['Next phase']('Red');
  t.s.flush(30);
  expect(t.play.phaseStep).toBe(0);
  vote.menu['Next phase']('Red');
  t.s.flush(30);
  expect(t.play.phaseStep).toBe(1);
});
