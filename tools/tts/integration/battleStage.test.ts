/* Ported from test-battle-stage.py: named battles through the physical marker, side crests and wheels. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';

let b: BattleStage;

beforeEach(() => {
  b = createBattleStage();
});

afterEach(() => {
  b.s.uninstall();
});

/* A camera target may come as a vector or as a Lua-style list. */
const coordinate = (point: Data, axis: 'x' | 'z') => (point[axis] ?? point[axis === 'x' ? 0 : 2]) as number;

function expectRevoked(key: string, wheel: FakeObject) {
  b.s.flush();
  const play = b.state();
  expect(play.battle.stage).toBe('preparing');
  expect(play.battle.sides[key]?.ready).toBeFalsy();
  expect(wheel.getLock()).toBe(true);
  expect(wheel.interactable).toBe(true);
  expect(Object.values((play.wheels ?? {}) as Data).some((dial) => dial.revealed)).toBe(false);
}

test('the marker opens one named battle and holds phase changes', () => {
  b.mark(22);
  expect(b.state().battle).toBeUndefined();
  const valley = b.s.find('dz:terrain:2');
  const borders = structuredClone(valley.lines) as unknown[];
  b.mark(6, -0.5, 'Red');
  const marked = structuredClone(valley.lines) as unknown[];
  expect(marked).toHaveLength(borders.length + 1);
  const battle = b.state().battle;
  expect(battle.name).toBe('Valley');
  expect(battle.stage).toBe('preparing');
  expect(battle.sides).toSatisfy((sides: unknown) => !sides || Object.keys(sides).length === 0);
  expect(b.pieces('dz:beacon')).toHaveLength(0);
  for (const action of ['Next phase', 'Previous phase']) {
    b.phase.menu[action]('White');
    b.s.flush(30);
    expect(b.state().phaseStep).toBe(b.step);
  }
  /* TTS can restore a model before its vector lines. The saved target must redraw them. */
  valley.setVectorLines([]);
  b.load(b.state());
  expect(valley.lines).toEqual(marked);
  expect(b.state().battle.point).toEqual(battle.point);
  for (const key of ['left', 'right', 'control']) {
    expect(b.pieces('dz:battle:' + key)).toHaveLength(1);
  }
  b.flip('control');
  expect(valley.lines).toEqual(borders);
  expect(b.state().battle).toBeUndefined();
  expect(b.state().battleResults).toBeFalsy();
  b.phase.menu['Next phase']('White');
  b.s.flush();
  expect(b.state().phaseStep).toBe(b.step + 1);
  expect(b.pieces('dz:beacon')).toHaveLength(0);
});

test('labels stay on the control faces at both font sizes', () => {
  const centered = (key: string, offset: number) => {
    const base = b.s.find('dz:battle:' + key).getPosition();
    const ink = b.s.find('dz:battle:' + key + 'Label').getPosition();
    expect(ink.x).toBeCloseTo(base.x, 7);
    /* The measured 3DText origin relative to the visible letters in TTS. */
    expect(Math.abs(ink.z - base.z - offset)).toBeLessThanOrEqual(0.006);
    expect(ink.y).toBeGreaterThan(base.y + 0.04);
    expect(ink.y).toBeLessThan(base.y + 0.06);
  };
  b.mark();
  centered('control', 0.215);
  b.flip('left');
  centered('plan', 0.252);
  centered('control', 0.215);
  b.flip('control');
  b.reveal();
  centered('none', 0.215);
  centered('control', 0.187);
  centered('left', 0.252);
  centered('right', 0.252);
});

test('each faction claims one empty side and can leave', () => {
  b.mark();
  b.flip('right');
  b.flip('left');
  b.flip('right', 'Red');
  expect(b.sides().right.seat).toBe(1);
  expect(b.sides().right.ready).toBeTruthy();
  expect(b.sides().left).toBeUndefined();
  b.turn('right', -15, 'Red');
  expect(b.sides().right.seat).toBe(1);
  b.flip('right', 'Red');
  b.turn('right', -15, 'Red');
  expect(b.sides().right).toBeUndefined();
  b.flip('right', 'Red');
  expect(b.sides().right.seat).toBe(2);
});

test('the controls resist a drag without blocking a crest or its flip', () => {
  b.mark();
  const { g, s, crest } = b;
  g.Player.Action = { PickUp: 8, FlipOver: 5 };
  const allows = (targets: FakeObject[], action = 8) => g.onPlayerAction(g.Player.White, action, targets) as boolean;
  expect(allows([crest])).toBe(true);
  let part: FakeObject | undefined;
  for (const key of ['left', 'right', 'control']) {
    part = s.find('dz:battle:' + key);
    expect(allows([crest, part])).toBe(false);
    expect(allows([part, crest])).toBe(false);
    expect(allows([part], 5)).toBe(true);
  }
  const drops: string[] = [];
  part!.drop = () => drops.push(part!.getGUID());
  g.onObjectPickUp('White', part!);
  expect(drops).toEqual([part!.getGUID()]);
  expect(b.sides()).toSatisfy((sides: unknown) => !sides || Object.keys(sides).length === 0);
  s.dropOn(crest, s.find('dz:battle:left'), 'White');
  expect(b.sides().left.seat).toBe(1);
  for (const key of ['left', 'plan']) {
    expect(allows([s.find('dz:battle:' + key)])).toBe(false);
  }
});

test('a click plans, adjusts, commits and reopens from the crest', () => {
  b.mark();
  const { g, s, white } = b;
  g.Player.Action = { PickUp: 8 };
  const views: unknown[] = [];
  g.Player.White.lookAt = (view: unknown) => views.push(view);
  const click = (pieces: FakeObject[], color = 'White') => {
    expect(g.onPlayerAction(g.Player[color], 8, pieces)).toBe(false);
    s.flush();
  };
  const knob = s.find('dz:dial:White:1');
  click([s.find('dz:battle:left')]);
  expect(views).toHaveLength(1);
  click([white, knob]);
  click([knob], 'Red');
  expect(b.state().wheels).toBeFalsy();
  click([knob]);
  expect(b.state().wheels.White.counts[0]).toBe(1);
  expect(white.xml).toContain('image="planWhite');
  const key = /id="(lock[0-9]+)"/.exec(white.xml as string)![1];
  g.lockBattlePlan(g.Player.Red, '-1', key);
  expect(b.sides().left.ready).toBeFalsy();
  g.lockBattlePlan(g.Player.White, '-1', key);
  s.flush();
  expect(b.sides().left.ready).toBeTruthy();
  expect(white.xml).not.toContain('>Ready battleplan<');
  expect(views).toHaveLength(2);
  click([s.find('dz:battle:left')]);
  expect(b.sides().left.ready).toBeFalsy();
  expect(views).toHaveLength(3);
  g.lockBattlePlan(g.Player.White, '-1', key);
  expect(b.sides().left.ready).toBeFalsy();
  white.zones = [];
  click([white]);
});

test('the saved panel is removed before any motion or map loading', () => {
  b.mark();
  const old = b.s.objects().filter((o) => o.getGMNotes().startsWith('dz:battle:'));
  expect(old.length).toBeGreaterThan(0);
  const saved = b.g.onSave();
  b.s.start();
  b.g.onLoad(saved);
  expect(old.every((o) => o.isDestroyed())).toBe(true);
  b.s.flush();
  expect(b.pieces('dz:battle:control')).toHaveLength(1);
});

test('any player can cancel or resolve a claimed battle', () => {
  b.claim();
  b.g.Player.Orange.seated = true;
  b.flip('control', 'Orange');
  expect(b.state().battle).toBeUndefined();
  expect(b.state().battleResults).toBeFalsy();
  b.reveal();
  b.flip('left');
  b.flip('control', 'Orange');
  b.expectResult('left');
});

test('an unassigned player can mark, shift and cancel without claiming a faction', () => {
  b.g.Player.Orange.seated = true;
  b.mark(0, 0, 'Orange');
  b.flip('left', 'Orange');
  expect(b.sides()).toSatisfy((sides: unknown) => !sides || Object.keys(sides).length === 0);
  b.turn('control', 15, 'Orange');
  expect(b.state().battle.center.z).toBeLessThan(0);
  b.s.find('dz:battle:control').menu['Above the target']('Orange');
  b.s.flush();
  expect(b.state().battle.center.z).toBeGreaterThan(0);
  b.flip('control', 'Orange');
  expect(b.state().battle).toBeUndefined();
});

test('a helper can ready a vacant faction without reassigning the side', () => {
  b.claim();
  b.g.Player.Red.seated = false;
  b.flip('right', 'White');
  expect(b.sides().right.ready).toBeTruthy();
  expect(b.sides().right.seat).toBe(2);
  b.flip('left', 'White');
  expect(b.state().battle.stage).toBe('revealed');
});

test('joining a vacant seat clears readiness set by a helper', () => {
  b.claim();
  b.g.Player.Red.seated = false;
  b.flip('right', 'White');
  expect(b.sides().right.ready).toBeTruthy();
  b.g.Player.Red.seated = true;
  b.g.onPlayerChangeColor('Red');
  expectRevoked('right', b.red);
});

test("the plan moves only the claiming player's camera", () => {
  b.mark();
  b.flip('left');
  const views: [string, unknown][] = [];
  b.g.Player.White.lookAt = (view: Data) => views.push(['White', view.position]);
  b.g.Player.Red.lookAt = (view: Data) => views.push(['Red', view.position]);
  b.flip('plan', 'Red');
  expect(views).toHaveLength(0);
  b.flip('plan');
  expect(views).toHaveLength(1);
  const [color, target] = views[0]! as [string, Data];
  expect(color).toBe('White');
  const zone = b.white.zones[0] as FakeObject;
  for (const axis of ['x', 'z'] as const) {
    expect(Math.abs(coordinate(target, axis) - zone.getPosition()[axis])).toBeLessThan(zone.getScale()[axis] / 2);
  }
  expect(b.sides().left.ready).toBeFalsy();
  expect(b.sides().right).toBeUndefined();
  b.flip('right', 'Red');
  b.g.Player.Red.lookAt = (view: Data) => views.push(['Red', view.yaw]);
  b.flip('plan', 'Red');
  expect(views.at(-1)).toEqual(['Red', 180]);
});

test("a visit resumes only the owner's private dial after a reload", () => {
  b.prepare();
  b.s.discardCallbacks();
  b.load(b.state());
  expect(b.white.xml).toBe('');
  expect(b.red.xml).toBe('');
  b.flip('plan');
  expect(b.white.xml).toContain('>2½<');
  expect(b.red.xml).toBe('');
});

test('Ready battleplan pledges only your plan and keeps the wheel in place', () => {
  b.claim();
  b.plan();
  const views: Data[] = [];
  b.g.Player.White.lookAt = (view: Data) => views.push(view);
  const p = b.white.getPosition();
  const key = /id="(lock[0-9]+)"/.exec(b.white.xml as string)![1];
  b.g.lockBattlePlan(b.g.Player.Red, '-1', key);
  expect(views).toHaveLength(0);
  expect(b.sides().left.ready).toBeFalsy();
  b.g.lockBattlePlan(b.g.Player.White, '-1', key);
  expect(b.sides().left.ready).toBeTruthy();
  expect(b.sides().right.ready).toBeFalsy();
  expect(b.white.getLock()).toBe(true);
  expect(b.white.is_face_down).toBeFalsy();
  expect(b.white.getPosition().z).toBe(p.z);
  const center = b.state().battle.center;
  expect(views).toHaveLength(1);
  expect(coordinate(views[0]!.position, 'x')).toBe(center.x);
  expect(coordinate(views[0]!.position, 'z')).toBe(center.z);
  b.flip('left');
  expect(b.white.getLock()).toBe(true);
  expect(b.sides().left.ready).toBeFalsy();
});

test('a committed card picked up restores its size and can be dropped again', () => {
  b.claim();
  const card = b.addCard();
  expect(b.s.objects().some((o) => o.getGMNotes().startsWith('dz:plan:'))).toBe(false);
  expect(b.white.xml).not.toContain('recall');
  card.held_by_color = 'White';
  b.g.onObjectPickUp('White', card);
  expect(b.state().plans?.White).toBeFalsy();
  expect({ ...card.getScale() }).toEqual(b.originalScale);
  expect(card.getLock()).toBe(false);
  expect(card.getGUID()).toBe(b.cardGuid);
  card.held_by_color = '';
  b.s.dropOn(card, b.white, 'White');
  b.expectPrivateCard();
  b.load(b.state());
  b.expectPrivateCard();
});

test('a return requires a valid private wheel', () => {
  b.claim();
  b.g.Player.White.lookAt = () => {
    throw new Error('An incomplete plan moved the camera');
  };
  b.white.zones = [];
  b.s.flip(b.white);
  expect(b.sides().left.ready).toBeFalsy();
  expect(b.white.getLock()).toBe(true);
});

test('the battle moves above or below its target while preparing', () => {
  b.mark(0, 1);
  const original = b.state().battle;
  expect(original.center.z).toBeLessThan(0);
  b.flip('left');
  for (const [turn, sign] of [
    [-15, 1],
    [15, -1],
  ] as const) {
    b.turn('control', turn);
    const battle = b.state().battle;
    expect(battle.point).toEqual(original.point);
    expect(battle.stage).toBe('preparing');
    expect(battle.sides.left.seat).toBe(1);
    expect(sign * (battle.center.z - original.point.z)).toBeGreaterThan(0);
    for (const key of ['tray', 'control', 'left', 'right']) {
      const found = b.pieces('dz:battle:' + key);
      expect(found).toHaveLength(1);
      expect(sign * (found[0]!.getPosition().z - original.point.z)).toBeGreaterThan(0);
    }
  }
});

test('the control menu moves the rail and its drop targets', () => {
  const menu: Record<string, (color: string) => void> = {};
  const spawn = b.g.spawnObjectData;
  b.g.spawnObjectData = (params: Data) => {
    const piece = spawn(params);
    if (piece.getGMNotes() === 'dz:battle:control') {
      piece.addContextMenuItem = (label: string, callback: (color: string) => void) => {
        menu[label] = callback;
      };
      piece.clearContextMenu = () => {
        for (const key of Object.keys(menu)) {
          delete menu[key];
        }
      };
    }
    return piece;
  };
  b.mark();
  for (const [action, sign] of [
    ['Below the target', -1],
    ['Above the target', 1],
  ] as const) {
    menu[action]!('Red');
    b.s.flush();
    const left = b.s.find('dz:battle:left');
    expect(sign * left.getPosition().z).toBeGreaterThan(0);
    b.s.dropOn(b.crest, left);
    expect(b.sides().left.seat).toBe(1);
    b.turn('left', 15);
  }
});

test('a destroyed beacon and rail recover without duplicating controls', () => {
  b.s.find('dz:beacon').destruct();
  b.s.flush();
  b.claim();
  for (const key of ['tray', 'control', 'left']) {
    b.s.find('dz:battle:' + key).destruct();
  }
  b.s.flush();
  for (const key of ['tray', 'control', 'left', 'right']) {
    expect(b.pieces('dz:battle:' + key)).toHaveLength(1);
  }
  expect(b.sides().left.seat).toBe(1);
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
  b.flip('control');
  expect(b.state().battle).toBeUndefined();
  expect(b.pieces('dz:battle:control')).toHaveLength(0);
  expect(b.pieces('dz:beacon')).toHaveLength(1);
});

test('another player can claim with a crest, but a typed payment takes priority', () => {
  b.mark();
  const token = b.crest;
  let left = b.s.find('dz:battle:left');
  b.s.dropOn(token, left, 'Red');
  expect(b.sides().left.seat).toBe(1);
  b.turn('left', 15, 'Red');
  left = b.s.find('dz:battle:left');
  b.g.onObjectNumberTyped(token, 'White', 2);
  b.s.dropOn(token, left);
  expect(b.sides().left).toBeUndefined();
  b.expectBalances();
  b.s.dropOn(token, left);
  expect(b.sides().left.seat).toBe(1);
});

test('ready needs both pieces at their private station', () => {
  b.claim();
  const own = b.white.zones;
  for (const piece of [b.white, b.addCard()]) {
    piece.zones = b.red.zones;
    b.flip('left');
    expect(b.sides().left.ready, piece.getGMNotes()).toBeFalsy();
    piece.zones = own;
    const p = piece.getPosition();
    piece.setPosition([0, p.y, 0]);
    b.flip('left');
    expect(b.sides().left.ready, piece.getGMNotes()).toBeFalsy();
    piece.setPosition([p.x, p.y, p.z]);
  }
  b.card.held_by_color = 'White';
  b.flip('left');
  expect(b.sides().left.ready).toBeFalsy();
  b.card.held_by_color = '';
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
});

test('undoing ready stops a pending reveal and preserves the hidden cards', () => {
  b.prepare();
  b.flip('left');
  expect(b.state().battle.stage).toBe('preparing');
  expect(b.sides().left.ready).toBeFalsy();
  expect(b.sides().right.ready).toBeTruthy();
  b.expectPrivateCard();
  expect(b.state().wheels.White.revealed).toBeFalsy();
  expect(b.white.getLock()).toBe(true);
  expect(b.card.interactable).toBe(true);
  expect(b.card.getLock()).toBe(false);
  b.expectBalances(0, 2);
  b.flip('control');
  expect(b.state().battle).toBeUndefined();
  expect(b.red.getLock()).toBe(true);
  b.expectPrivateCard();
  b.expectBalances();
  b.mark(6);
  expect(b.sides()).toSatisfy((sides: unknown) => !sides || Object.keys(sides).length === 0);
  expect(b.state().battle.name).toBe('Valley');
});

test('leaving a side returns the spice and a retry reserves it again', () => {
  b.claim();
  b.plan(2);
  b.expectBalances(0, 2);
  b.turn('left', -15);
  b.expectBalances();
  b.load(b.state());
  b.expectBalances();
  b.flip('left');
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
  b.expectBalances(0, 2);
  b.flip('control');
  b.expectBalances();
});

function prepareBothPayments() {
  b.claim();
  b.plan(2);
  const red = b.s.find('dz:purse:2');
  for (const [i, count] of [
    [1, 2],
    [0, 1],
  ]) {
    b.g.onObjectNumberTyped(b.s.find(`dz:dial:Red:${i}`), 'Red', count);
  }
  b.addCard();
  expect(red.getQuantity()).toBe(2);
  expect(b.purse.getQuantity()).toBe(8);
  expect(b.bank.deposits).toBe(0);
  b.flip('left');
  b.flip('right', 'Red', 60);
  return red;
}

function expectBothRefunded() {
  expect(b.state().battle.stage).toBe('preparing');
  b.expectBalances();
  b.expectPrivateCard();
  for (const [side, color] of [
    ['left', 'White'],
    ['right', 'Red'],
  ] as const) {
    expect(b.sides()[side].ready).toBeFalsy();
    expect(b.state().wheels[color].revealed).toBeFalsy();
    expect(b.pieces(`dz:reveal:${color}:advanced`)).toHaveLength(0);
    expect(b.pieces(`dz:battle-spice:${color}`)).toHaveLength(0);
  }
}

test('both private purses pay once before the public flip finishes', () => {
  const red = prepareBothPayments();
  b.s.flush();
  expect(b.state().battle.stage).toBe('revealed');
  expect(b.bank.deposits).toBe(3);
  b.load(b.state());
  b.flip('control');
  expect(b.bank.deposits).toBe(3);
  expect(red.getQuantity()).toBe(2);
  expect(b.purse.getQuantity()).toBe(8);
});

test('holding the bank cancels both plans before either can pay', () => {
  prepareBothPayments();
  expect(b.state().battle.stage).toBe('countdown');
  b.bank.held_by_color = 'Red';
  b.s.flush(245);
  expectBothRefunded();
  b.bank.held_by_color = '';
  b.flip('left');
  b.flip('right', 'Red');
  b.s.flush();
  expect(b.state().battle.stage).toBe('revealed');
  expect(b.bank.deposits).toBe(3);
  expect(b.purse.getQuantity()).toBe(8);
  expect(b.s.find('dz:purse:2').getQuantity()).toBe(2);
});

test('grabbing the bank during the flip keeps both plans private', () => {
  prepareBothPayments();
  b.s.flush(245);
  expect(b.state().battle.stage).toBe('opening');
  b.bank.held_by_color = 'White';
  b.s.flush();
  expectBothRefunded();
});

test('manual and free plans can reveal while the bank is held', () => {
  b.claim();
  b.plan(1);
  const coin = b.purse.takeObject();
  coin.zones = b.white.zones;
  b.s.dropOn(coin, b.white);
  b.expectBalances(0, 1);
  b.bank.held_by_color = 'Red';
  b.flip('left');
  b.flip('right', 'Red');
  b.s.flush();
  expect(b.state().battle.stage).toBe('revealed');
  expect(coin.isDestroyed()).toBe(false);
  b.expectBalances(0, 1);
});

test('loose spice cannot replace the payment on a frozen private plan', () => {
  prepareBothPayments();
  b.s.flush(245);
  expect(b.state().battle.stage).toBe('opening');
  const coin = b.bank.takeObject();
  coin.zones = b.white.zones;
  b.s.dropOn(coin, b.white, 'White', 0);
  b.expectPrivateCard();
  expect(b.purse.getQuantity()).toBe(8);
  expect(b.bank.deposits).toBe(0);
  b.s.flush();
  expect(b.state().battle.stage).toBe('revealed');
  expect(b.bank.deposits).toBe(3);
  expect(coin.isDestroyed()).toBe(false);
});

test('a moved card stops both wheels before the reveal', () => {
  b.prepare();
  b.card.setPosition([0, 1, 0]);
  b.s.flush();
  const play = b.state();
  expect(play.battle.stage).toBe('preparing');
  for (const color of ['White', 'Red']) {
    expect(play.wheels[color].revealed).toBeFalsy();
  }
  expect(b.card.isDestroyed()).toBe(false);
  expect(b.card.getGUID()).toBe(b.cardGuid);
  expect(b.white.getLock()).toBe(true);
  expect(b.red.getLock()).toBe(true);
  b.expectBalances();
});

test('a disconnect revokes ready before the countdown', () => {
  b.claim();
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
  b.g.onPlayerDisconnect(b.g.Player.White);
  b.g.Player.White.seated = false;
  expectRevoked('left', b.white);
});

test('a changed occupant cannot inherit ready', () => {
  b.claim();
  b.flip('left');
  expect(b.sides().left.ready).toBeTruthy();
  b.g.Player.White.steam_id = 'replacement';
  b.g.onPlayerChangeColor('White');
  expectRevoked('left', b.white);
});

test('a late vacancy revokes Ready before the other faction commits', () => {
  b.claim();
  b.flip('left');
  b.g.onPlayerChangeColor('Grey');
  b.s.runTable();
  b.g.Player.White.seated = false;
  b.s.runTable();
  expectRevoked('left', b.white);
});

test('a disconnect stops the countdown', () => {
  b.prepare();
  b.g.onPlayerDisconnect(b.g.Player.Red);
  b.g.Player.Red.seated = false;
  expectRevoked('right', b.red);
  b.expectPrivateCard();
});

test('a seat replacement stops the countdown', () => {
  b.prepare();
  b.g.Player.White.steam_id = 'replacement';
  b.g.onPlayerChangeColor('White');
  expectRevoked('left', b.white);
  b.expectPrivateCard();
});

test('a reload near expiry requires fresh readiness', () => {
  b.prepare();
  b.s.flush(200);
  expect(b.state().battle.stage).toBe('countdown');
  for (const key of ['control', 'plan', 'none']) {
    expect(b.pieces('dz:battle:' + key)).toHaveLength(0);
  }
  const saved = b.g.onSave() as string;
  expect(saved).not.toContain(b.g.Player.White.steam_id);
  b.s.discardCallbacks();
  b.load(JSON.parse(saved));
  expectRevoked('left', b.white);
  expectRevoked('right', b.red);
  b.expectPrivateCard();
});
