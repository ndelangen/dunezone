/* Ported from test-full-crests.py: full hands turn over their crest without losing manual opt-outs. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable } from './auction';
import type { AuctionTable } from './auction';
import type { FakeObject } from './fakeTable';

let t: AuctionTable;
let white: FakeObject;

beforeEach(() => {
  t = createAuctionTable();
  t.spiceCases(9);
  t.reload();
  white = t.s.find('dz:faction:1');
  t.play.ring = [1, 10];
});

afterEach(() => {
  t.s.uninstall();
});

function fill() {
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush();
}

function remove() {
  t.decks.handChange({ type: 'Hand' }, t.hands.White!.pop(), t.play, true);
  t.s.flush();
}

function leave() {
  t.play.phases[0].id = 'revival';
  t.decks.phase(t.play);
  t.s.flush();
}

test('a full crest rejoins after a reload', () => {
  const [spot, yaw] = t.ring.snap(1) as [number[], number];
  fill();
  expect(white.is_face_down).toBe(true);
  expect(white.getPosition().y).toBeCloseTo(spot[1]! + (t.ring.depth as number), 7);
  expect(white.getRotation().y).toBe(yaw);
  expect(t.play.bidder.turn).toBe(2);
  t.reload();
  remove();
  expect(white.is_face_down).toBe(false);
  expect(white.getPosition().y).toBeCloseTo(spot[1]!, 7);
});

test('leaving while full turns the crest back up', () => {
  fill();
  t.s.flip(white);
  expect(white.is_face_down).toBe(true);
  leave();
  expect(white.is_face_down).toBe(false);
});

test('a manual flip is preserved', () => {
  t.s.flip(white);
  fill();
  t.reload();
  remove();
  leave();
  expect(white.is_face_down).toBe(true);
});

test('a held crest waits for its drop', () => {
  white.held_by_color = 'White';
  fill();
  expect(white.is_face_down).toBe(false);
  expect(t.play.bidder.turn).toBe(2);
  white.held_by_color = undefined;
  t.decks.drop(white, t.play, 'White');
  t.s.flush();
  expect(white.is_face_down).toBe(true);
});

test('room opening during the flip keeps the crest up', () => {
  t.enableClock();
  let moving = true;
  white.isSmoothMoving = () => moving;
  t.receive(t.card(30), 'White');
  t.receive(t.card(30), 'White');
  t.s.flush(5);
  t.decks.handChange({ type: 'Hand' }, t.hands.White!.pop(), t.play, true);
  t.s.flush(5);
  moving = false;
  t.s.flush();
  expect(white.is_face_down).toBe(false);
  expect(t.play.auction.fullCrests).toBeUndefined();
});
