/* Ported from test-plan.py: owner-only battle previews on the private wheels. */
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { parseXml } from './auction';
import type { BattleMode } from './battle';
import { createBattleStage } from './battleStage';
import type { BattleStage } from './battleStage';
import type { Data, FakeObject } from './fakeTable';
import { createPlanTable } from './planTable';

let current: { s: { uninstall(): void } } | undefined;

afterEach(() => {
  current?.s.uninstall();
  current = undefined;
});

function start(mode: BattleMode = 'advanced') {
  const table = createPlanTable(mode);
  current = table;
  return table;
}

function stage() {
  const created: BattleStage = createBattleStage();
  current = created;
  return created;
}

const readyButton = (wheel: FakeObject) => parseXml(wheel.xml).querySelector('Text[onClick]')!;

test('the plan never paints cards or leaders over real pieces', () => {
  const t = start();
  const { s, wheel } = t;
  expect(t.state().previews.cards).toBeUndefined();
  const deck = s.find('dz:supply:treachery');
  for (const piece of [deck.takeObject(), s.find('First'), deck.takeObject()]) {
    piece.zones = [t.private];
    s.dropOn(piece, wheel);
  }
  expect(t.state().plans.White).toHaveLength(3);
  expect(t.images()).toHaveLength(0);
  expect(t.loads).toBe(0);
  t.plan();
  expect(t.images()).toHaveLength(1);
  expect(Object.keys(t.assets)).toHaveLength(1);
  expect(t.loads).toBe(1);
  expect(wheel.xml).toContain('>2½<');
  expect(wheel.data.Nickname + wheel.data.Description).not.toContain('First');
  expect(wheel.xml).not.toContain('returnPlanPiece');
});

test('troop images have seat-specific asset names', () => {
  const t = start();
  const redAssets: { name: string }[] = [];
  t.red.UI.setXml = (_xml: string, assets?: { name: string }[]) => redAssets.push(...Object.values(assets ?? []));
  t.plan();
  t.g.onObjectNumberTyped(t.s.find('dz:dial:Red:1'), 'Red', 1);
  expect(redAssets).toHaveLength(1);
  expect(redAssets[0]!.name).toMatch(/^planRed/);
  expect(t.assets).not.toHaveProperty([redAssets[0]!.name]);
});

test('a ready click checks the current private zone and occupant', () => {
  const b = stage();
  b.claim();
  b.plan();
  const { g, white: wheel } = b;
  const ready = readyButton(wheel);
  expect(ready.textContent).toBe('Ready battleplan');
  expect(Number(ready.getAttribute('position')!.split(' ')[1])).toBeLessThan(-230);
  expect(ready.getAttribute('visibility')).toBe('White');
  const key = ready.getAttribute('id');
  const own = b.private;
  for (const zones of [[], [own, own], [b.red.zones[0]]]) {
    wheel.zones = zones;
    g.lockBattlePlan(g.Player.White, '-1', key);
    expect(b.sides().left.ready).toBeFalsy();
  }
  wheel.zones = [own];
  g.Player.White.steam_id = 'replacement';
  g.lockBattlePlan(g.Player.White, '-1', key);
  expect(b.sides().left.ready).toBeFalsy();
});

test('only the text below the wheel commits, without moving pieces', () => {
  const b = stage();
  const { g, s, white: wheel } = b;
  g.Player.Action = { PickUp: 8 };
  b.claim();
  const card = b.addCard();
  const knob = s.find('dz:dial:White:1');
  const poses = () => [wheel, card, knob].map((o) => ({ ...o.getPosition() }));
  const before = poses();
  const permits = (objects: FakeObject[], color = 'White') => g.onPlayerAction(g.Player[color], 8, objects) as boolean;
  expect(permits([card])).toBe(true);
  expect(permits([card, wheel])).toBe(false);
  expect(permits([wheel, card])).toBe(false);
  expect(permits([wheel], 'Red')).toBe(false);
  expect(permits([knob])).toBe(false);
  s.turn(knob, 15);
  s.turn(knob, -15);
  expect(b.state().wheels.White.counts).toEqual([1]);
  expect(b.sides().left.ready).toBeFalsy();
  expect(permits([wheel])).toBe(false);
  expect(b.sides().left.ready).toBeFalsy();
  g.lockBattlePlan(g.Player.White, '-1', readyButton(wheel).getAttribute('id'));
  s.flush();
  expect(b.sides().left.ready).toBeTruthy();
  expect(permits([card])).toBe(false);
  expect(wheel.getLock()).toBe(true);
  expect(poses()).toEqual(before);
  b.flip('left');
  expect(permits([card])).toBe(true);
  expect(b.sides().left.ready).toBeFalsy();
});

test('clicking a blank restored wheel shows the plan before committing', () => {
  const b = stage();
  b.claim();
  b.plan();
  const { g, white: wheel } = b;
  g.Player.White.steam_id = 'replacement';
  b.load(b.state());
  g.Player.Action = { PickUp: 8 };
  expect(wheel.xml).toBeFalsy();
  expect(g.onPlayerAction(g.Player.White, 8, [wheel])).toBe(false);
  expect(wheel.xml).toContain('>2½<');
  expect(b.sides().left.ready).toBeFalsy();
  expect(g.onPlayerAction(g.Player.White, 8, [wheel])).toBe(false);
  expect(b.sides().left.ready).toBeFalsy();
  g.lockBattlePlan(g.Player.White, '-1', readyButton(wheel).getAttribute('id'));
  expect(b.sides().left.ready).toBeTruthy();
});

test('a ready click cannot be reused after leaving and reclaiming', () => {
  const b = stage();
  b.claim();
  b.plan();
  const { g, white: wheel } = b;
  const first = readyButton(wheel).getAttribute('id');
  b.turn('left', 15);
  expect(wheel.xml).not.toContain('>Ready battleplan<');
  b.flip('left');
  b.flip('plan');
  const next = readyButton(wheel).getAttribute('id');
  expect(next).not.toBe(first);
  g.lockBattlePlan(g.Player.White, '-1', first);
  expect(b.sides().left.ready).toBeFalsy();
  g.lockBattlePlan(g.Player.White, '-1', next);
  expect(b.sides().left.ready).toBeTruthy();
});

test('a late vacancy clears private counts even before anyone marks a battle', () => {
  const t = start();
  t.plan();
  t.g.onPlayerChangeColor('Grey');
  t.s.runTable();
  expect(t.wheel.xml).toContain('>2/3<');
  t.g.Player.White.seated = false;
  t.s.runTable();
  expect(t.wheel.xml).toBeFalsy();
});

test('a restored wheel gains Ready when its private zone loads after the click', () => {
  const b = stage();
  const { s, white } = b;
  b.claim();
  b.plan();
  b.load(b.state());
  white.zones = [];
  s.press(white);
  expect(readyButton(white)).toBeNull();
  white.zones = [b.private];
  const writes = vi.spyOn(white.UI, 'setXml');
  s.runTable(2);
  expect(writes).toHaveBeenCalledTimes(1);
  expect(readyButton(white).getAttribute('visibility')).toBe('White');
  expect(b.sides().left.ready).toBe(false);
});

test.each(['Grey', 'Blue'] as const)("a late move to %s clears only the departing player's wheel", (to) => {
  const b = stage();
  const { g, s, white, red } = b;
  b.claim();
  b.plan();
  g.onObjectNumberTyped(red, 'Red', 4);
  const old = readyButton(white).getAttribute('id');
  g.onPlayerChangeColor(to);
  g.lockBattlePlan(g.Player.White, '-1', old);
  expect(b.sides().left.ready).toBe(false);
  expect(readyButton(red)).not.toBeNull();
  const key = readyButton(red).getAttribute('id');
  s.runTable();
  g.Player.White.seated = false;
  s.runTable();
  expect(white.xml).toBeFalsy();
  expect(readyButton(red).getAttribute('id')).toBe(key);
  g.Player.Red.lookAt = () => undefined;
  g.lockBattlePlan(g.Player.Red, '-1', key);
  expect(b.sides().right.ready).toBe(true);
});

test('a wheel click after a late seat swap replaces the old Ready button', () => {
  const b = stage();
  const { g, s, white } = b;
  b.claim();
  b.plan();
  g.onPlayerChangeColor('White');
  s.runTable();
  expect(white.xml).toBeFalsy();
  s.press(white);
  const old = readyButton(white).getAttribute('id');
  g.Player.White.steam_id = 'replacement';
  g.lockBattlePlan(g.Player.White, '-1', old);
  expect(b.sides().left.ready).toBe(false);
  s.press(white);
  const fresh = readyButton(white).getAttribute('id');
  expect(fresh).not.toBe(old);
  g.lockBattlePlan(g.Player.White, '-1', old);
  expect(b.sides().left.ready).toBe(false);
  g.lockBattlePlan(g.Player.White, '-1', fresh);
  expect(b.sides().left.ready).toBe(true);
});

test('a returning player sees the plan and must click Ready again', () => {
  const b = stage();
  const { g, s, white } = b;
  b.claim();
  b.plan();
  b.addCard();
  const old = readyButton(white).getAttribute('id');
  g.lockBattlePlan(g.Player.White, '-1', old);
  const player = g.Player.White;
  const writes = vi.spyOn(white.UI, 'setXml');
  g.onPlayerDisconnect(player);
  const guest = { ...player, color: 'Grey', seated: false };
  g.Player.getSpectators = () => [guest];
  g.onPlayerConnect(guest);
  s.runTable();
  expect(writes.mock.calls.some(([xml]) => !!xml)).toBe(false);
  player.seated = false;
  s.runTable();
  player.seated = true;
  s.runTable();
  expect(writes.mock.calls.some(([xml]) => !!xml)).toBe(false);
  g.Player.getSpectators = () => [];
  white.zones = [];
  const id = player.steam_id;
  player.steam_id = undefined;
  g.onPlayerChangeColor('White');
  s.runTable();
  expect(white.xml).toBeFalsy();
  player.steam_id = id;
  s.runTable();
  expect(white.xml).toBeFalsy();
  white.zones = [b.private];
  s.runTable();
  expect(white.xml).toContain('>2/3<');
  expect(readyButton(white).getAttribute('id')).not.toBe(old);
  expect(readyButton(white).getAttribute('visibility')).toBe('White');
  b.expectPrivateCard();
  g.lockBattlePlan(g.Player.White, '-1', old);
  expect(b.sides().left.ready).toBe(false);
  g.lockBattlePlan(g.Player.White, '-1', readyButton(white).getAttribute('id'));
  expect(b.sides().left.ready).toBe(true);
});

test.each([
  ['owner', 'replacement'],
  ['0', '0'],
])('a handoff from %s to %s keeps the plan hidden until a visit', (before, after) => {
  const b = stage();
  const { g, s, white } = b;
  g.Player.White.steam_id = before;
  b.claim();
  b.plan();
  g.onPlayerDisconnect(g.Player.White);
  g.Player.White.seated = false;
  s.runTable();
  /* TTS can report the new occupant before updating the seat's Steam ID. */
  g.onPlayerConnect({ ...g.Player.White, color: 'Grey', steam_id: after });
  g.Player.White.seated = true;
  s.runTable();
  expect(white.xml).toBeFalsy();
  g.Player.White.steam_id = after;
  s.runTable();
  expect(white.xml).toBeFalsy();
  b.flip('plan');
  expect(white.xml).toContain('>2/3<');
  expect(readyButton(white).getAttribute('visibility')).toBe('White');
});

test('a seat handoff hides the wheel counts until the owner acts', () => {
  const t = start();
  const { g, s, wheel } = t;
  const troop = s.find('dz:dial:White:1');
  g.onObjectNumberTyped(troop, 'White', 3);
  s.flush();
  expect(wheel.xml).toContain('>0/3<');
  expect(troop.xml).toBeFalsy();
  expect(t.assets[t.images()[0]!.getAttribute('image')!]).toContain('/faction-troops/v/t.png?shape=plan');
  g.Player.White.seated = false;
  g.onPlayerChangeColor('Grey');
  s.flush();
  expect(wheel.xml).toBe('');
  expect(troop.xml).toBeFalsy();
  g.Player.White.seated = true;
  g.Player.White.steam_id = 'replacement';
  g.onPlayerChangeColor('White');
  s.flush();
  expect(wheel.xml).toBe('');
  g.onObjectDrop('White', wheel);
  s.flush();
  expect(wheel.xml).toContain('>0/3<');
  expect(troop.xml).toBeFalsy();
  g.onPlayerDisconnect(g.Player.White);
  expect(wheel.xml).toBe('');
});

test('restoring a countdown never paints the plan for a new occupant', () => {
  const b = stage();
  b.prepare();
  const { g, s } = b;
  const troops = s.find('dz:dial:White:1');
  const spice = s.find('dz:dial:White:0');
  expect(b.white.xml).toContain('>2½<');
  expect(b.white.xml).toContain('>2/3<');
  expect(troops.xml || spice.xml).toBeFalsy();
  const saved = b.state();
  g.Player.White.steam_id = 'replacement';
  s.discardCallbacks();
  /* Inspect every write. Even one frame of private markup during the restore or the countdown reset reveals the dial. */
  const writes: string[] = [];
  for (const obj of [b.white, b.red, troops, spice]) {
    const draw = obj.UI.setXml;
    obj.UI.setXml = (xml: string, ...assets: unknown[]) => {
      writes.push(xml);
      draw(xml, ...assets);
    };
  }
  b.load(saved);
  s.flush();
  const play = b.state();
  expect(play.battle.stage).toBe('preparing');
  expect(play.battle.sides.left?.ready).toBeFalsy();
  expect(b.white.getLock()).toBe(true);
  expect(b.white.interactable).toBe(true);
  expect(Object.values((play.wheels ?? {}) as Data).some((dial) => dial.revealed)).toBe(false);
  g.onObjectEnterZone(b.private, b.white);
  g.onObjectDrop('Red', b.white);
  s.flush();
  expect(writes.length).toBeGreaterThan(0);
  expect(writes.some(Boolean)).toBe(false);
  expect(b.state().plans.White).toHaveLength(1);
  g.onObjectDrop('White', b.white);
  s.flush();
  expect(b.white.xml).toContain('>2½<');
  expect(b.white.xml).toContain('<Image visibility="White"');
  expect(b.white.xml).toContain('>2/3<');
  expect(troops.xml || spice.xml).toBeFalsy();
  expect(b.red.xml).toBe('');
});

test('a restore pauses the private counts until input, even without preview assets', () => {
  const t = start();
  const { g, s, wheel } = t;
  const troop = s.find('dz:dial:White:1');
  g.onObjectNumberTyped(troop, 'White', 3);
  s.flush();
  const saved = t.state();
  delete saved.previews;
  t.load(saved);
  expect(wheel.xml || troop.xml).toBeFalsy();
  g.onObjectNumberTyped(wheel, 'White', 7);
  expect(wheel.xml).toContain('>7<');
  expect(wheel.xml).toContain('>0/3<');
  expect(troop.xml).toBeFalsy();
});

test('a legacy save keeps the physical plan without loading assets', () => {
  const t = start();
  const { s, wheel } = t;
  const saved = t.state();
  delete saved.previews;
  t.load(saved);
  const piece = s.find('First');
  piece.zones = [t.private];
  s.dropOn(piece, wheel);
  expect(t.state().plans.White[0].guid).toBe(piece.getGUID());
  expect(t.images()).toHaveLength(0);
  expect(t.loads).toBe(0);
});
