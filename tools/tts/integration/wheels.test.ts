/* Ported from test-wheel.py: the battle wheels seal, pair and reveal their plans. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
import { playState, tableObject } from './fixtures';
import { createWheelTable, editable, frozenPiece, shows } from './wheels';
import type { WheelTable } from './wheels';

let t: WheelTable;

beforeEach(() => {
  t = createWheelTable();
});

afterEach(() => {
  t.s.uninstall();
});

const at = (x: number, y: number, z: number) => ({ x, y, z });
const find = (tag: string) => t.s.find(tag);
const wheels = () => t.play().wheels;
const nickname = (piece: FakeObject) => (piece.data.Nickname as string | undefined) ?? '';

test('a seal freezes the private plan through a reload', () => {
  const { w, r, wc, wl, rc, troops, flipWheel, number } = t;
  expect(flipWheel(w, 'Red')).toBe(false);
  expect(flipWheel(w, 'White')).toBe(true);
  expect(wheels().Red?.revealed).toBeFalsy();
  expect(wheels().White?.revealed).toBeFalsy();
  w.xml = '';
  wc.interactable = true;
  t.reload();
  expect(shows(w, '>SEALED<') && !shows(w, '>6<')).toBe(true);
  expect(frozenPiece(wc) && frozenPiece(wl) && !nickname(w).includes('6')).toBe(true);
  number(w, 'White', 9);
  number(troops, 'White', 5);
  expect(t.Wheel().tryRotate(tableObject(w), 0, 0, playState(t.play()), 'White', 15, 0)).toBeFalsy();
  expect(wheels().White.value).toBe(6);
  expect(wheels().White.counts).toBeFalsy();
  expect(flipWheel(r, 'White')).toBe(false);
  number(r, 'Red', 7);
  expect(flipWheel(r, 'Red')).toBe(true);
  expect(shows(w, '>SEALED<') && shows(r, '>SEALED<')).toBe(true);
  expect(w.interactable || r.interactable).toBeFalsy();
  expect(flipWheel(w, 'White')).toBe(false);
  t.s.flush(15);
  expect(frozenPiece(wc) && frozenPiece(rc) && !wc.isDestroyed() && !rc.isDestroyed()).toBe(true);
  w.setPosition(at(30, 2, 20));
  w.setRotation(at(0, 90, 180));
  w.zones = wc.zones;
  t.reload();
  t.s.flush();
  expect(shows(w, '>6<') && shows(r, '>7<')).toBe(true);
  expect(w.interactable && r.interactable).toBe(true);
  expect(editable(wc) && editable(rc)).toBe(true);
  expect(find('White card').getGUID()).toBe(wc.getGUID());
  const leader = find('dz:leader:1');
  expect(leader.getPosition().x).toBeCloseTo(-2.6 + 0.88, 3);
  expect(leader.getRotation().y).toBe(180);
  expect(find('White card').getPosition().z).toBeCloseTo(3.97, 3);
  expect(flipWheel(w, 'White')).toBe(true);
  expect(wheels().White).toBeUndefined();
  expect(wc.interactable).toBe(true);
});

test('helpers can withdraw or reset a public wheel without exposing a draft', () => {
  const { w, r, wc, flipWheel, number } = t;
  t.g.Player.Red.seated = true;
  number(w, 'Red', 2);
  expect(wheels().White.value).toBe(6);
  expect(flipWheel(w, 'Red')).toBe(false);
  expect(flipWheel(w, 'White') && flipWheel(w, 'Red')).toBe(true);
  expect(shows(w, 'visibility="White"') && editable(wc)).toBe(true);
  expect(wheels().White.seal).toBeFalsy();
  expect(flipWheel(w, 'White')).toBe(true);
  expect(flipWheel(r, 'White')).toBe(false);
  expect(flipWheel(r, 'Red')).toBe(true);
  t.s.flush();
  expect(wheels().White.revealed && wheels().Red.revealed).toBeTruthy();
  const [leader, p] = [find('dz:leader:1'), w.getPosition()];
  leader.setPosition(at(p.x, p.y + 1, p.z));
  expect(t.Wheel().drop(tableObject(leader), playState(t.play()), 'Red')).toBeTruthy();
  t.s.flush();
  expect(leader.getPosition().x).toBeCloseTo(p.x + 0.88, 3);
  w.zones = [t.shields.White];
  expect(flipWheel(w, 'Red')).toBe(false);
  w.zones = [];
  expect(flipWheel(w, 'Red')).toBe(true);
  expect(wheels().White).toBeUndefined();
  expect(wheels().Red.revealed).toBeTruthy();
});

test('the cards clear both wheels and the opposing shield', () => {
  const { w, r, flipWheel } = t;
  const radius = t.publicRadius();
  const edge = radius - 2.25 * w.getScale().x;
  const z = Math.sqrt(edge ** 2 - 5 ** 2) - 0.01;
  w.setPosition(at(0, 1, edge + 0.01));
  r.setPosition(at(5, 1, z));
  expect(flipWheel(w, 'White')).toBe(false);
  w.setPosition(at(0, 1, z));
  r.setRotation(at(0, 300, 0));
  t.addPiece('Red', 'card', 'Other');
  expect(flipWheel(w, 'White') && flipWheel(r, 'Red')).toBe(true);
  t.s.flush();
  const p = find('White card').getPosition();
  expect(p.z).toBeCloseTo(z - 3.97, 3);
  expect(Math.abs(p.x)).toBeLessThan(0.001);
  for (const name of ['Red card', 'Other']) {
    const q = find(name).getPosition();
    expect(Math.abs(q.z - p.z), name).toBeLessThan(0.001);
    expect(Math.abs(q.x - 5), name).toBeLessThan(1.07);
    expect(Math.hypot(q.x, q.z) + Math.hypot(1.06, 1.625), name).toBeLessThanOrEqual(radius + 1e-5);
  }
});

test('interleaved flips work in either order', () => {
  const { w, r, request, finish, flipWheel, number } = t;
  for (const [a, ca, b, cb] of [
    [w, 'White', r, 'Red'],
    [r, 'Red', w, 'White'],
  ] as const) {
    expect(request(w, 'White') && request(r, 'Red')).toBe(true);
    finish(a, ca);
    expect(wheels()[ca].seal, ca).toBeTruthy();
    expect(wheels()[cb].revealed, cb).toBeFalsy();
    finish(b, cb);
    t.s.flush();
    expect(wheels()[ca].revealed && wheels()[cb].revealed).toBeTruthy();
    expect(flipWheel(a, ca) && flipWheel(b, cb)).toBe(true);
    number(w, 'White', 6);
    number(r, 'Red', 4);
  }
});

test('compact wheels leave room for full-size cards', () => {
  const { w, r, flipWheel } = t;
  for (const wheel of [w, r]) {
    Object.assign(wheel.data.Transform, { scaleX: 0.79, scaleY: 0.79, scaleZ: 0.79 });
  }
  w.setPosition(at(0, 1, -1.8));
  r.setPosition(at(0, 1, 1.8));
  r.setRotation(at(0, 300, 0));
  t.addPiece('White', 'card', 'W2');
  t.addPiece('Red', 'card', 'R2');
  expect(flipWheel(r, 'Red') && flipWheel(w, 'White')).toBe(true);
  t.s.flush();
  const positions: { z: number }[] = [];
  for (const card of ['White card', 'Red card', 'W2', 'R2']) {
    const p = find(card).getPosition();
    expect(p.x, card).toBeLessThan(-3.4);
    expect(p.x, card).toBeGreaterThan(-3.6);
    for (const other of positions) {
      expect(Math.abs(other.z - p.z), card).toBeGreaterThanOrEqual(2.11);
    }
    positions.push(p);
  }
});

test('a withdrawal and changed physical pieces', () => {
  const { w, r, wc, wl, rc, rl, request, finish, flipWheel } = t;
  expect(flipWheel(w, 'White') && flipWheel(w, 'White')).toBe(true);
  expect(wc.interactable && shows(w, 'visibility="White"')).toBe(true);
  expect(flipWheel(w, 'White')).toBe(true);
  r.setPosition(at(5, 1, 0));
  t.Wheel().drop(tableObject(r), playState(t.play()), 'Red');
  expect(wc.interactable).toBe(true);
  expect(wheels().White.seal).toBeFalsy();
  expect(w.getRotation().z).toBe(0);
  r.setPosition(at(2.6, 1, 0));
  expect(flipWheel(w, 'White')).toBe(true);
  wc.held_by_color = 'White';
  expect(flipWheel(r, 'Red')).toBe(false);
  expect(editable(wc) && editable(wl)).toBe(true);
  expect(wheels().White.seal).toBeFalsy();
  wc.held_by_color = '';
  expect(flipWheel(w, 'White') && request(r, 'Red')).toBe(true);
  const plan = t.play().plans.Red;
  const original = plan[1].guid;
  plan[1].guid = 'lost';
  finish(r, 'Red');
  expect(wheels().White.seal).toBeTruthy();
  expect(wheels().Red?.revealed).toBeFalsy();
  plan[1].guid = original;
  expect(flipWheel(w, 'White') && flipWheel(r, 'Red') && flipWheel(w, 'White')).toBe(true);
  rl.destruct();
  t.s.flush();
  expect(editable(rc) && !rc.isDestroyed()).toBe(true);
  expect(editable(wc) && editable(wl)).toBe(true);
  expect(wheels().White?.revealed || wheels().Red?.revealed).toBeFalsy();
  expect(shows(w, 'visibility="White"') && shows(r, 'visibility="Red"')).toBe(true);
  expect(nickname(w).includes('6') || nickname(r).includes('4')).toBe(false);
});

test('only the intended opponent can answer', () => {
  const { w, r, flipWheel } = t;
  const [blue] = t.seat('Blue', 3, 'basic', -7.8);
  expect(flipWheel(w, 'White')).toBe(false);
  blue.setPosition(at(15, 1, 0));
  const [green] = t.seat('Green', 4, 'advanced', 20.2);
  r.held_by_color = 'Red';
  expect(flipWheel(w, 'White')).toBe(false);
  r.held_by_color = '';
  expect(flipWheel(w, 'White')).toBe(true);
  blue.setPosition(at(-7.8, 1, 0));
  expect(flipWheel(blue, 'Blue')).toBe(false);
  blue.setPosition(at(15, 1, 0));
  expect(flipWheel(blue, 'Blue')).toBe(true);
  expect(flipWheel(r, 'Red')).toBe(true);
  expect(wheels().Blue.seal).toBeTruthy();
  expect(flipWheel(green, 'Green')).toBe(true);
  t.s.flush();
  expect(wheels().Blue.revealed).toBeTruthy();
});

test('private neighbours do not pair', () => {
  const { w, r, wc, rc, flipWheel } = t;
  r.zones = rc.zones;
  expect(flipWheel(r, 'Red')).toBe(false);
  expect(flipWheel(w, 'White')).toBe(true);
  t.s.flush();
  expect(wheels().White.revealed).toBeTruthy();
  expect(wc.getPosition().z).toBeCloseTo(3.97, 3);
  expect(rc.getPosition().x).toBe(t.seatPoint(2, 0, 0).x);
});

test('an adjustment outside the troop cap', () => {
  const { w, r, troops, guards, number } = t;
  number(r, 'Red', 22);
  expect(wheels().Red.value).toBe(20);
  number(guards, 'Red', 20);
  number(r, 'Red', 22);
  number(guards, 'Red', 19);
  expect(wheels().Red.value).toBe(21);
  expect(shows(r, '>+2<')).toBe(true);
  expect(shows(r, 'visibility="Red"') && shows(r, ' 69 -17')).toBe(true);
  number(troops, 'White', 2);
  number(w, 'White', 0);
  number(troops, 'White', 1);
  expect(wheels().White.value).toBe(-0.5);
  expect(shows(w, '>-1<')).toBe(true);
});
