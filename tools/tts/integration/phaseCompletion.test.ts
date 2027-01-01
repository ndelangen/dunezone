/* Ported from test-phase-completion.py: when the last movement or battle turn advances the phase. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { isEmpty, parseXml } from './auction';
import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';

let b: BattleStage;
let crests: FakeObject[];

beforeEach(() => {
  b = createBattleStage();
  crests = [1, 2].map((seat) => b.s.find(`dz:faction:${seat}`));
});

afterEach(() => {
  b.s.uninstall();
});

function tick(frames = 20, delta = 1 / 60) {
  b.g.Time = { delta_time: delta };
  for (let i = 0; i < frames; i += 1) {
    b.g.onUpdate();
    b.s.flush(1);
  }
  b.g.Time = undefined;
}

function startMovement() {
  const play = b.state();
  play.phaseStep -= 1;
  delete play.turns;
  const red = crests[1]!;
  red.setRotation([0, red.getRotation().y, 180]);
  b.load(play);
  expect(b.state().turns.faces['2']).toBeTruthy();
}

function passBoth() {
  b.s.flip(crests[0]!);
  b.s.rotate(crests[1]!, 0, true, 'Red');
}

function holdRedAfterPassing() {
  passBoth();
  const red = crests[1]!;
  red.held_by_color = 'Red';
  return red;
}

function expectBattleWaits(frames = 60) {
  tick(frames);
  expect(b.state().phaseStep).toBe(b.step);
}

function expectAdvancedTo(step: number) {
  tick();
  expect(b.state().phaseStep).toBe(step);
  b.s.flush();
  tick(60);
  const play = b.state();
  expect(play.phaseStep).toBe(step);
  expect(b.s.find(`dz:phase:${step + 1}`).getLock()).toBe(false);
  expect(crests.some((crest) => crest.is_face_down)).toBe(false);
  expect(b.pieces('dz:movement:rim')).toHaveLength(0);
  if (step === b.step) {
    expect(play.turns.battle).toBeTruthy();
    expect(isEmpty(play.turns.done)).toBe(true);
    expect(b.pieces('dz:beacon')).toHaveLength(1);
  } else {
    expect(play.battle).toBeUndefined();
    for (const tag of ['dz:beacon', 'dz:battleTurn:rim', 'dz:battleTurn:active']) {
      expect(b.pieces(tag), tag).toHaveLength(0);
    }
  }
}

test('passing all crests advances each phase once and clears old bidding marks', () => {
  startMovement();
  passBoth();
  expectAdvancedTo(b.step);
  passBoth();
  expectAdvancedTo(b.step + 1);
});

test('the last movement timeout also starts the battle', () => {
  startMovement();
  b.s.flip(crests[0]!);
  tick(180 * 4 - 1, 0.25);
  expect(b.state().phaseStep).toBe(b.step - 1);
  expect(crests[1]!.is_face_down).toBeFalsy();
  tick(1, 0.25);
  expectAdvancedTo(b.step);
});

test('a quick undo cancels the pending phase change', () => {
  passBoth();
  tick(8);
  b.s.flip(crests[0]!);
  expectBattleWaits();
  expect(b.state().turns.done).toEqual([2]);
  b.s.flip(crests[0]!);
  expectAdvancedTo(b.step + 1);
});

test('the reset waits until a player releases a held crest', () => {
  const red = holdRedAfterPassing();
  red.setPosition([0, 3, 0]);
  expectBattleWaits();
  expect(red.getPosition().y).toBe(3);
  red.held_by_color = '';
  b.g.onObjectDrop('Red', red);
  b.s.flush();
  expectAdvancedTo(b.step + 1);
});

test('a load with all battle turns finished advances once', () => {
  const saved = b.state();
  saved.turns.done = [1, 2];
  saved.turns.faces['2'] = true;
  b.load(saved);
  expectAdvancedTo(b.step + 1);
});

test('completed turns wait for the map to finish restoring', () => {
  passBoth();
  const saved = b.g.onSave();
  const pending: (() => void)[] = [];
  const { modules } = b.s.start();
  (modules.placement.layout as Data).restoreBase = (_play: unknown, ready: () => void) => pending.push(ready);
  b.g.onLoad(saved);
  expectBattleWaits();
  expect(crests.every((crest) => crest.is_face_down)).toBe(true);
  expect(pending).toHaveLength(1);
  pending[0]!();
  b.s.flush();
  expectAdvancedTo(b.step + 1);
});

test('the reset waits for a missing crest and turns its replacement face up', () => {
  const red = holdRedAfterPassing();
  tick(30);
  const data = red.getData();
  red.destruct();
  expectBattleWaits(30);
  const replacement = b.s.spawnObjectData({ data });
  expect(replacement.is_face_down).toBe(true);
  crests[1] = replacement;
  replacement.loading_custom = true;
  expectBattleWaits(30);
  replacement.loading_custom = false;
  expectAdvancedTo(b.step + 1);
});

test('the last flip waits for a carried beacon and the battle it opens', () => {
  b.s.flip(crests[0]!);
  const beacon = b.s.find('dz:beacon');
  beacon.held_by_color = 'White';
  b.g.onObjectPickUp('White', beacon);
  beacon.setPosition([0, 1, 0]);
  b.s.rotate(crests[1]!, 0, true, 'Red');
  expectBattleWaits();
  expect(beacon.isDestroyed()).toBe(false);
  beacon.held_by_color = '';
  b.g.onObjectDrop('White', beacon);
  b.s.flush();
  tick(60);
  expect(b.state().battle.name).toBe('Hill');
  b.flip('control');
  expectAdvancedTo(b.step + 1);
});

test('completed turns wait for the standalone bidder to close', () => {
  b.s.find('dz:items:1').menu['Open bidder']('White');
  b.s.flush();
  passBoth();
  expectBattleWaits();
  expect(b.state().turns.done).toEqual([1, 2]);
  const face = b.s.find('dz:auction:face');
  const close = [...parseXml(face.xml).querySelectorAll('*')].filter(
    (node) => node.textContent === 'Close' && node.getAttribute('onClick') === 'Global/bidChoice'
  );
  expect(close).toHaveLength(1);
  b.g.bidChoice(b.g.Player.White, '-1', close[0]!.getAttribute('id'));
  b.s.flush();
  expectAdvancedTo(b.step + 1);
});

function finishLastBattle(expectedStage: string, control: string) {
  expectBattleWaits();
  expect(b.state().battle.stage).toBe(expectedStage);
  b.flip(control);
  expectAdvancedTo(b.step + 1);
}

test('finished turns wait for a cancellation', () => {
  b.mark();
  passBoth();
  finishLastBattle('preparing', 'control');
  expect(b.state().battleResults).toBeFalsy();
});

test('finished turns wait for both votes before advancing', () => {
  b.reveal();
  passBoth();
  b.flip('left', 'Red');
  finishLastBattle('revealed', 'left');
  expect((b.state().battleResults as Data[]).map((r) => r.outcome)).toEqual(['left']);
});
