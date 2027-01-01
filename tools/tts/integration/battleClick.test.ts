/* Ported from test-battle-click.py: the public battle pieces through the native pickup veto. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { parseXml } from './auction';
import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { FakeObject } from './fakeTable';

let b: BattleStage;

beforeEach(() => {
  b = createBattleStage();
  b.g.Player.Action = { PickUp: 8, FlipOver: 5 };
});

afterEach(() => {
  b.s.uninstall();
});

const control = (key: string) => b.s.find('dz:battle:' + key);

function press(targets: FakeObject[], color = 'White') {
  expect(b.g.onPlayerAction(b.g.Player[color], 8, targets)).toBe(false);
  b.s.flush();
}

function click(key: string, color = 'White') {
  const piece = control(key);
  expect(piece.interactable).toBe(true);
  expect(piece.data.DragSelectable).toBeFalsy();
  expect(piece.data.Description).toContain('Click');
  expect(piece.xml).toBeFalsy();
  const pose = () => JSON.stringify([piece.getPosition(), piece.getRotation()]);
  const before = pose();
  press([piece], color);
  if (!piece.isDestroyed()) {
    expect(pose()).toBe(before);
  }
}

function ready(wheel: FakeObject, color = 'White') {
  const button = parseXml(wheel.xml).querySelector('Text[onClick="Global/lockBattlePlan"]');
  expect(button).not.toBeNull();
  expect(button!.textContent).toBe('Ready battleplan');
  b.g.lockBattlePlan(b.g.Player[color], '-1', button!.getAttribute('id'));
  b.s.flush();
}

test('from claim to agreement using clicks only', () => {
  b.g.Player.Red.lookAt = () => undefined;
  b.mark();
  expect(b.white.xml ?? '').not.toContain('Ready battleplan');
  click('left');
  click('right', 'Red');
  click('plan');
  ready(b.white);
  expect(b.sides().left.ready).toBeTruthy();
  ready(b.red, 'Red');
  expect(b.state().battle.stage).toBe('revealed');
  click('right');
  expect(b.sides().left.choice).toBe('right');
  click('right', 'Red');
  b.expectResult('right');
});

test('cancel before and after a claim', () => {
  b.mark();
  click('control');
  expect(b.state().battle).toBeUndefined();
  b.claim();
  click('control', 'Red');
  expect(b.state().battle).toBeUndefined();
  expect(b.state().battleResults).toBeFalsy();
});

test('an interrupted reveal restores the click to ready', () => {
  b.prepare();
  const home = b.card.getPosition();
  b.card.setPosition([0, 1, 0]);
  b.s.flush();
  expect(b.state().battle.stage).toBe('preparing');
  b.card.setPosition([home.x, home.y, home.z]);
  ready(b.white);
  expect(b.sides().left.ready).toBeTruthy();
});

test("votes and the resolve use the acting player's color", () => {
  b.reveal();
  click('none', 'Red');
  expect(b.sides().right.choice).toBe('none');
  click('left', 'Red');
  expect(b.sides().right.choice).toBe('left');
  expect(b.sides().left.choice).toBeUndefined();
  click('control');
  b.expectResult('left');
});

test('a group drag and a forced pickup cannot choose or resolve', () => {
  b.reveal();
  const { crest } = b;
  for (const key of ['left', 'right', 'none', 'control']) {
    const part = control(key);
    press([part, crest]);
    press([crest, part]);
    const released: boolean[] = [];
    part.drop = () => released.push(true);
    b.g.onObjectPickUp('White', part);
    expect(released, key).toEqual([true]);
    expect(b.sides().left.choice).toBeUndefined();
  }
  click('right');
  click('left', 'Red');
  click('control', 'Red');
  b.expectResult('none');
});

test('a helper can ready or reopen either crest without visiting the private plan', () => {
  b.claim();
  b.g.Player.Orange.seated = true;
  b.addCard();
  for (const color of ['White', 'Red', 'Orange']) {
    b.g.Player[color].lookAt = () => {
      throw new Error('A helper moved a camera');
    };
  }
  for (const key of ['left', 'right']) {
    click(key, 'Orange');
    expect(b.sides()[key].ready).toBeTruthy();
    click(key, 'Orange');
    expect(b.sides()[key].ready).toBeFalsy();
  }
  click('plan', 'Orange');
  b.expectPrivateCard();
  click('control', 'Orange');
  expect(b.state().battle).toBeUndefined();
});

test('a helper can call and resolve without casting a vote for either side', () => {
  b.reveal();
  b.g.Player.Orange.seated = true;
  click('left', 'Orange');
  for (const side of Object.values(b.sides())) {
    expect(side.choice).toBeUndefined();
  }
  expect(control('waiting').data.Text.Text).toContain('Left side won');
  click('control', 'Orange');
  b.expectResult('left');
});

test('a failed public ready notifies the helper who clicked or flipped', () => {
  b.claim();
  b.white.zones = [];
  b.g.Player.Orange.seated = true;
  const messages: [string, string][] = [];
  b.g.printToColor = (text: string, color: string) => messages.push([text, color]);
  click('left', 'Orange');
  b.flip('left', 'Red');
  expect(messages.map(([, color]) => color)).toEqual(['Orange', 'Red']);
  for (const [text] of messages) {
    expect(text).toContain('wheel');
  }
  expect(b.sides().left.ready).toBeFalsy();
});

test("a new combatant's call supersedes a pending table call", () => {
  b.reveal();
  b.g.Player.Orange.seated = true;
  click('none', 'Orange');
  click('right', 'Red');
  expect(b.sides().right.choice).toBe('right');
  click('control', 'Orange');
  b.expectResult('right');
});
