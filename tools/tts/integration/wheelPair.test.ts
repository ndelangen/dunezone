/* Ported from test-wheel-pair.py: the two battle wheels during readiness, reveal and resolution. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createWheelPair, editable, frozenPiece, hiddenFrom } from './wheelPair';
import type { WheelPair } from './wheelPair';
import { shows } from './wheels';

let t: WheelPair;

beforeEach(() => {
  t = createWheelPair();
});

afterEach(() => {
  t.s.uninstall();
});

const at = (x: number, y: number, z: number) => ({ x, y, z });
const find = (tag: string) => t.s.find(tag);
const play = () => t.play();
const wheels = () => play().wheels;
const Wheel = () => t.Wheel();
const ready = (owner: string, value: boolean) => Wheel().ready(playState(play()), owner, value) as boolean;

test('a pickup restores the original size and removes only that card after a reload', () => {
  const { w, wc, wl, whiteHome } = t;
  expect(() => find('dz:plan:White:advanced')).toThrow();
  expect(editable(wc) && editable(wl)).toBe(true);
  expect(wc.getScale().x).toBeLessThan(1);
  expect(wl.getScale().x).toBeLessThan(1);
  expect(Math.abs(wc.getPosition().x - whiteHome.x)).toBeLessThan(2.25);
  expect(Math.abs(wc.getPosition().z - whiteHome.z)).toBeLessThan(3);
  expect(shows(w, 'White card') || shows(w, 'dz:leader:1')).toBe(false);
  t.reload();
  t.intact();
  wc.held_by_color = 'White';
  t.g.onObjectPickUp('White', wc);
  expect([wc.getScale().x, wc.getScale().z]).toEqual([1, 1]);
  expect(play().plans.White).toHaveLength(1);
  expect(play().plans.White[0].guid).toBe(wl.getGUID());
  expect(wl.getScale().x).toBeLessThan(1);
  expect(play().plans.Red).toHaveLength(2);
  wc.held_by_color = '';
  t.s.dropOn(wc, w, 'White');
  expect(play().plans.White[1].guid).toBe(wc.getGUID());
  t.ready();
  expect(frozenPiece(wc) && frozenPiece(wl)).toBe(true);
});

test('locked objects lose their native zone membership', () => {
  const { w, r, wc, rc, wl, rl } = t;
  t.ready();
  const zone = t.shields.White!;
  for (const item of [w, r, wc, rc, wl, rl]) {
    item.zones = [];
  }
  const center = zone.getPosition();
  zone.setPosition(at(18, 5.75, center.z));
  expect(t.launch()).toBeFalsy();
  zone.setPosition(at(0, 5.75, center.z));
  expect(t.launch()).toBe(true);
  t.s.flush();
  expect(wheels().White.revealed && wheels().Red.revealed).toBeTruthy();
});

test('editability and cancellation survive a reload', () => {
  const { w, wc, wl, troops, whiteHome } = t;
  expect(ready('White', true)).toBe(true);
  expect(ready('White', true)).toBeFalsy();
  expect(t.launch()).toBeFalsy();
  w.interactable = true;
  wc.interactable = true;
  w.setLock(false);
  t.reload();
  const dial = wheels().White;
  expect(dial.pledge.wheel).toBe(w.getGUID());
  expect(dial.pledge.z).toBe(whiteHome.z);
  expect(w.getLock() && !w.interactable && frozenPiece(wc) && frozenPiece(wl)).toBe(true);
  t.number(w, 'White', 9);
  t.number(troops, 'White', 5);
  expect(t.request(w, 'White')).toBeFalsy();
  expect(Wheel().tryRotate(tableObject(w), 0, 0, playState(play()), 'White', 15, 0)).toBeFalsy();
  expect(dial.value).toBe(6);
  expect(dial.counts).toBeFalsy();
  t.intact();
  expect(ready('White', false)).toBe(true);
  expect(w.interactable && w.getLock() && editable(wc) && editable(wl)).toBe(true);
  expect(hiddenFrom(w)).toHaveLength(0);
  expect(dial.pledge).toBeUndefined();
  t.number(w, 'White', 8);
  expect(dial.value).toBe(8);
});

test('the wheel and its pieces must share their private station', () => {
  const { w, wc, wl, rc, rl, left, right, whiteHome, redHome, r } = t;
  for (const item of [wc, wl, w]) {
    const zones = item.zones;
    item.held_by_color = 'White';
    expect(ready('White', true)).toBeFalsy();
    item.held_by_color = '';
    item.zones = rc.zones;
    expect(ready('White', true)).toBeFalsy();
    item.zones = [t.shields.White, t.shields.Red];
    expect(ready('White', true)).toBeFalsy();
    item.zones = [];
    expect(ready('White', true)).toBeFalsy();
    item.zones = zones;
  }
  const shield = (wc.zones as FakeObject[])[0]!;
  shield.data.FogReverseHiding = true;
  expect(ready('White', true)).toBeFalsy();
  shield.data.FogReverseHiding = false;
  const original = { ...wc.getPosition() };
  wc.setPosition(at(0, 0.9, 0));
  expect(ready('White', true)).toBeFalsy();
  wc.setPosition(at(original.x, original.y, original.z));
  shield.setPosition(at(0, 5.75, 0));
  expect(ready('White', true)).toBeFalsy();
  shield.setPosition(at(0, 5.75, t.seatPoint(1, 0, 0).z));
  w.setLock(false);
  expect(ready('White', true)).toBeFalsy();
  w.setLock(true);
  wc.setLock(true);
  expect(ready('White', true)).toBeFalsy();
  wc.setLock(false);
  t.ready();
  expect(Wheel().launch(playState(play()), 'White', 'White', left, right)).toBeFalsy();
  expect(Wheel().launch(playState(play()), 'Red', 'White', left, right)).toBeFalsy();
  expect(Wheel().launch(playState(play()), 'White', 'Red', left, left)).toBeFalsy();
  expect(Wheel().launch(playState(play()), 'White', 'Red', left, at(5, 1, 30))).toBeFalsy();
  rl.setPosition(at(0, 1, 0));
  expect(t.launch()).toBeFalsy();
  expect(w.getPosition().z).toBe(whiteHome.z);
  expect(r.getPosition().x).toBe(redHome.x);
  expect(ready('White', false) && ready('Red', false)).toBe(true);
  t.intact();
});

test('a missing piece or wheel never starts an opening', () => {
  play().plans.White[1].guid = 'lost';
  t.r.destruct();
  expect(ready('White', true)).toBeFalsy();
  expect(ready('Red', true)).toBeFalsy();
  expect(t.launch()).toBeFalsy();
  expect(wheels().White?.opening || wheels().Red?.opening).toBeFalsy();
});

test('empty native zone lists require one live shield over each piece', () => {
  const { w, wc, wl, whiteHome } = t;
  t.ready();
  w.zones = [];
  wc.zones = [];
  wl.zones = [];
  const second = t.spawn({
    Name: 'FogOfWarTrigger',
    GMNotes: 'dz:private',
    FogColor: 'Blue',
    Transform: { posX: whiteHome.x, posY: 5.75, posZ: whiteHome.z, rotY: 25, scaleX: 2, scaleY: 10.48, scaleZ: 2 },
  });
  expect(t.launch()).toBeFalsy();
  const card = wc.getPosition();
  second.setPosition(at(card.x, 5.75, card.z));
  expect(t.launch()).toBeFalsy();
  t.intact();
  second.setPosition(at(t.seatPoint(4, 0, 0).x, 5.75, 0));
  expect(t.launch()).toBe(true);
  t.s.flush();
  expect(wheels().White.revealed && wheels().Red.revealed).toBeTruthy();
});

test('a cancelled battle cannot leave locks in a save', () => {
  const { w, r } = t;
  t.ready();
  play().battle = undefined;
  t.reload();
  t.intact();
  expect(w.getLock() && r.getLock()).toBe(true);
  expect(w.interactable && r.interactable).toBe(true);
  t.released();
  expect(wheels().White.pledge || wheels().Red.pledge).toBeFalsy();
});

test('a wheel that disappears before the disclosure stops both plans', () => {
  const { w, r, whiteHome } = t;
  t.ready();
  t.g.Time = { time: 0 };
  expect(t.launch()).toBe(true);
  r.destruct();
  t.g.Time.time = 1;
  t.s.flush();
  t.intact();
  expect(wheels().White.opening || wheels().Red.opening).toBeFalsy();
  expect(w.getPosition().z).toBe(whiteHome.z);
  expect(w.getLock()).toBe(true);
  t.released();
});

test('a reload without wheels unlocks both plans', () => {
  t.ready();
  expect(t.launch()).toBe(true);
  t.w.destruct();
  t.r.destruct();
  t.reload();
  t.s.flush();
  t.intact();
  expect(wheels().White.opening || wheels().Red.opening).toBeFalsy();
  t.released();
});

test('an in-place flip, a reload and the resolution', () => {
  const { w, r, wc, rc, troops, left, right, whiteHome, redHome } = t;
  const coin = () => ({ Name: 'Custom_Tile', GMNotes: 'dz:spice', Transform: {} });
  const bag = t.spawn({
    Name: 'Custom_Model_Bag',
    GMNotes: 'dz:purse:1',
    Transform: {},
    ContainedObjects: [coin(), coin()],
  });
  t.spawn({ Name: 'Custom_Model_Infinite_Bag', GMNotes: 'dz:bank', Transform: {}, ContainedObjects: [coin()] });
  t.number(troops, 'White', 3);
  wheels().White.spice = 2;
  t.ready();
  expect(bag.getQuantity()).toBe(0);
  t.g.Time = { time: 0 };
  expect(t.launch()).toBe(true);
  expect(t.launch()).toBeFalsy();
  expect(ready('White', false)).toBeFalsy();
  expect(shows(w, 'SEALED') && shows(r, 'SEALED')).toBe(true);
  expect(shows(w, 'visibility') || shows(r, 'visibility')).toBe(false);
  t.s.flush(8);
  expect(w.getPosition().z).toBe(whiteHome.z);
  expect(r.getPosition().x).toBe(redHome.x);
  expect(w.interactable || r.interactable).toBeFalsy();
  t.intact();

  t.reload();
  t.s.flush(8);
  t.intact();
  t.s.flush();
  let [a, b] = t.stations();
  expect(a.getPosition().x).toBe(left.x);
  expect(b.getPosition().x).toBe(right.x);
  expect([a.getRotation().y, b.getRotation().y]).toEqual([0, 0]);
  expect(wheels().White.revealed && wheels().Red.revealed).toBeTruthy();
  expect(wheels().White.payment.status).toBe('paid');
  expect(find('dz:bank').deposits).toBe(2);
  expect(wheels().White.payment.wheel).toBe(a.getGUID());
  expect(wheels().White.opening || wheels().Red.opening).toBeFalsy();
  expect(a.getLock() && b.getLock() && a.interactable && b.interactable).toBe(true);
  t.disclosed();
  expect(find('White card').getPosition().x).toBeLessThan(0);
  expect(find('Red card').getPosition().x).toBeGreaterThan(0);

  t.reload();
  [a, b] = t.stations();
  t.g.Time = undefined;
  Wheel().settleBattle(playState(play()));
  expect(a.isDestroyed() && b.isDestroyed()).toBe(true);
  expect(w.interactable && r.interactable && w.getLock() && r.getLock()).toBe(true);
  expect(hiddenFrom(w)).toHaveLength(0);
  expect(hiddenFrom(r)).toHaveLength(0);
  expect(wheels().White || wheels().Red).toBeUndefined();
  expect(editable(wc) && editable(rc)).toBe(true);
  expect(find('dz:leader:1')).toBeTruthy();
  expect(find('dz:leader:2')).toBeTruthy();
  t.placePlans();
  t.ready();
});

test('both faces load before either plan is drawn', () => {
  const { left, right } = t;
  t.ready();
  expect(t.launch()).toBe(true);
  const [a, b] = t.stations();
  a.loading_custom = true;
  t.s.flush(40);
  t.intact();
  expect(a.getPosition().y).toBeLessThan(0);
  expect(b.getPosition().y).toBeLessThan(0);
  a.loading_custom = false;
  t.s.flush();
  expect(a.getPosition().x).toBe(left.x);
  expect(b.getPosition().x).toBe(right.x);
  t.disclosed();
});

test('a lost display cancels both plans', () => {
  t.ready();
  expect(t.launch()).toBe(true);
  const [a, b] = t.stations();
  b.destruct();
  t.s.flush();
  t.intact();
  expect(a.isDestroyed() && t.w.interactable && t.r.interactable).toBe(true);
  t.ready();
});

test('the two plans flip in place on one clock', () => {
  const { w, r, left, right, whiteHome, redHome } = t;
  left.y = 1.76;
  right.y = 1.76;
  t.ready();
  t.g.Time = { time: 0 };
  let back = 0;
  expect(Wheel().launch(playState(play()), 'White', 'Red', left, right, (value: number) => (back = value))).toBe(true);
  t.s.flush(8);
  t.intact();
  expect(w.getPosition().z).toBe(whiteHome.z);
  expect(r.getPosition().x).toBe(redHome.x);
  t.s.flush(3);
  const [a, b] = t.stations();
  expect(a.getPosition().y).toBeLessThan(0);
  expect(b.getPosition().y).toBeLessThan(0);
  t.g.Time.time = 0.08;
  t.s.flush(1);
  expect(back).toBeGreaterThan(0);
  expect(back).toBeLessThan(1);
  for (const time of [0.16, 0.23, 0.36, 0.51]) {
    t.g.Time.time = time;
    t.s.flush(1);
    expect(back, String(time)).toBe(1);
    t.stations();
    expect([a.getPosition().x, b.getPosition().x]).toEqual([left.x, right.x]);
    expect([a.getPosition().z, b.getPosition().z]).toEqual([left.z, right.z]);
    expect(a.getRotation().z).toBeGreaterThanOrEqual(90);
    expect(a.getRotation().z).toBeLessThan(180);
    expect(a.getRotation().z).toBe(b.getRotation().z);
    expect(a.getLock() && b.getLock()).toBe(true);
    expect(a.interactable || b.interactable).toBeFalsy();
  }
  t.reload();
  t.s.flush();
  expect(wheels().White.turn || wheels().Red.turn).toBeFalsy();
  const [c, d] = t.stations();
  expect([c.getRotation().z, d.getRotation().z]).toEqual([180, 180]);
  expect(c.interactable && d.interactable).toBe(true);
  t.disclosed();
  for (const tag of ['White card', 'Red card', 'dz:leader:1', 'dz:leader:2']) {
    expect(find(tag)).toBeTruthy();
  }
});

test('a moved leader keeps both plans private', () => {
  const { w, r, rl, whiteHome, redHome } = t;
  t.ready();
  expect(t.launch()).toBe(true);
  const original = { ...rl.getPosition() };
  rl.setPosition(at(0, 1, 0));
  t.s.flush();
  t.intact();
  expect(wheels().White.opening || wheels().Red.opening).toBeFalsy();
  expect(w.interactable && r.interactable).toBe(true);
  t.released();
  expect(() => find('dz:reveal:White:advanced')).toThrow();
  expect(() => find('dz:reveal:Red:kiss')).toThrow();
  expect(w.getPosition().z).toBe(whiteHome.z);
  expect(r.getPosition().x).toBe(redHome.x);
  expect(shows(w, 'visibility="White"') && shows(r, 'visibility="Red"')).toBe(true);
  rl.setPosition(at(original.x, original.y, original.z));
  t.ready();
});

test('the mod refuses a native turn or flip of any wheel, even one a player unlocked', () => {
  const { w, r, request } = t;
  for (const wheel of [w, r]) {
    wheel.setLock(false);
    expect(request(wheel, 'White') || request(wheel, 'Red')).toBe(false);
    expect(Wheel().tryRotate(tableObject(wheel), 0, 0, playState(play()), 'White', 15, 0)).toBe(false);
    wheel.setLock(true);
  }
  t.ready();
  expect(t.launch()).toBe(true);
  t.s.flush();
  const [a, b] = t.stations();
  expect(request(a, 'White') || request(b, 'Red')).toBe(false);
});

test("the wheel menu changes only the owner's strength, in the wheel's step, until the plan is ready", () => {
  const { w, r } = t;
  expect(wheels().White.value).toBe(6);
  w.menu['Add 0.5 strength']('Red');
  expect(wheels().White.value).toBe(6);
  w.menu['Add 0.5 strength']('White');
  expect(wheels().White.value).toBe(6.5);
  w.menu['Subtract 0.5 strength']('White');
  w.menu['Subtract 0.5 strength']('White');
  expect(wheels().White.value).toBe(5.5);
  r.menu['Add 1 strength']('Red');
  expect(wheels().Red.value).toBe(5);
  expect(ready('White', true)).toBe(true);
  w.menu['Add 0.5 strength']('White');
  expect(wheels().White.value).toBe(5.5);
});

test.each([
  ['sealed beside an opponent', { seal: { wheel: 'a', other: 'b', inventory: '', opponent: 'Red' } }],
  ['flipped open on the map', { opening: { x: 0, y: 1, z: 0, wheel: 'a', sx: 1, sy: 1, sz: 1 } }],
  ['revealed on the map', { revealed: true }],
])('an older save with a wheel %s clears the plan and sends the wheel home', (_, legacy) => {
  const { w, wc, wl } = t;
  const { Tabletop } = t.s.modules();
  const home = Tabletop.station(4, 1, Tabletop.wheelX(4), Tabletop.wheelZ) as { x: number; z: number };
  expect(ready('White', true)).toBe(true);
  expect(frozenPiece(wc) && frozenPiece(wl)).toBe(true);
  Object.assign(wheels().White, legacy);
  w.setPosition(at(0, 1, 0));
  w.setRotation(at(0, 0, 180));
  t.reload();
  t.s.flush();
  expect(wheels().White).toBeUndefined();
  expect(w.getPosition().x).toBeCloseTo(home.x, 7);
  expect(w.getPosition().z).toBeCloseTo(home.z, 7);
  expect(w.getRotation().z).toBe(0);
  expect(w.getLock()).toBe(true);
  expect(editable(wc) && editable(wl)).toBe(true);
  expect(shows(w, 'SEALED')).toBe(false);
  expect(w.menu['Add 0.5 strength']).toBeDefined();
});
