/* Ported from test-tradelines.py: the Trade line Game Key. */
import { afterEach, expect, test } from 'vite-plus/test';

import { clickControl } from './controls';
import { COLORS, axes } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, responses } from './session';
import type { TestSession } from './session';

let s: TestSession;
let trade: (color: string, piece?: FakeObject, at?: unknown, released?: boolean) => void;
let before: string[];

afterEach(() => {
  s.uninstall();
});

function deal({ changeColors = false, count = 2, wait = true } = {}) {
  const fixtures = responses();
  const rows = fixtures['rulesets/r'].factions as Data[];
  rows.splice(2);
  if (changeColors) {
    [rows[0].preferredColors, rows[1].preferredColors] = [['Red'], ['White']];
  }
  for (let i = 2; i < count; i += 1) {
    const name = String.fromCharCode(97 + i);
    rows.push({ ...rows[0], id: name.repeat(32), name, familyId: name, slug: name });
  }
  s = createTestSession(fixtures);
  const g = s.game;
  g.Time = {
    get time() {
      return s.now() / 60;
    },
  };
  g.addHotkey = (label: string, callback: typeof trade, keyUp: boolean) => {
    if (label === 'Trade line') {
      expect(keyUp).toBe(true);
      trade = callback;
    }
  };
  g.stringColorToRGB = (color: string) => ({ r: 1, g: color === 'White' ? 1 : 0, b: 0 });
  for (const color of COLORS) {
    const p = g.Player[color];
    p.getPointerPosition = () => p.pointer;
    p.lookAt = () => undefined;
    p.changeColor = (destination: PlayerColor) => {
      const to = g.Player[destination];
      if (!p.seated || to.seated) {
        throw new Error(`${color} cannot change to ${destination}.`);
      }
      [p.seated, to.seated] = [false, true];
      [p.steam_id, to.steam_id] = [undefined, p.steam_id];
      [p.host, to.host] = [false, p.host];
      g.onPlayerChangeColor(destination);
      return true;
    };
  }
  g.Player.White.steam_id = 'private-host';
  g.Player.Red.seated = true;
  g.Player.Red.steam_id = 'private-guest';
  s.load(JSON.stringify({ stage: 'draft', count, rule: 'kiss' }));
  expect(trade).toBeDefined();
  for (let i = 1; i <= count; i += 1) {
    s.flip(s.find(`dz:draft:crest:${i}`));
  }
  clickControl(s, 'dz:draft:start', 'White', wait ? undefined : 0);
  before = picks();
  return g;
}

function state() {
  const saved = s.save();
  expect(saved).not.toContain('private-');
  return JSON.parse(saved) as Data;
}

const picks = () => (state().picks as Data[]).map((p) => p.id as string);
const piece = (key: string) => s.find('dz:swap:' + key);
const strokes = () =>
  (Object.values(piece('lines').getVectorLines() ?? {}) as Data[]).filter((line) => line.thickness === 0.13);
const reversed = <T>(items: T[]) => [...items].reverse();
const noOffers = () => expect(Object.keys(state().offers ?? {})).toHaveLength(0);

function aim(color: string, key: string) {
  const target = piece(key);
  s.game.Player[color].pointer = target.getPosition();
  return target;
}

function press(color: string, key: string) {
  const target = aim(color, key);
  trade(color, target, target.getPosition(), false);
}

function release(...colors: string[]) {
  for (const color of colors) {
    trade(color, undefined, undefined, true);
  }
}

function pair(prefix = 'crest', seats = [1, 2]) {
  const names = state().seats as PlayerSeatColor[];
  for (const i of seats) {
    press(names[i - 1], `${prefix}:${i}`);
  }
  seats.forEach((i, k) => {
    aim(names[i - 1], `${prefix}:${reversed(seats)[k]}`);
  });
}

test('two visible lines trade once, even across a color change', () => {
  const g = deal({ changeColors: true });
  const colors = state().seats as PlayerSeatColor[];
  const first = piece('crest:1');
  pair();
  s.flush(26);
  const lines = strokes();
  expect(lines).toHaveLength(2);
  expect(new Set(lines.map((line) => line.color.g))).toEqual(new Set([0, 1]));
  const x = (line: Data, index: number) => axes(line.points[index])[0];
  expect(Math.abs(x(lines[0], 0) - x(lines[1], 1))).toBeCloseTo(0.2, 7);
  expect(picks()).toEqual(before);
  s.flush(36);
  expect(strokes()).toHaveLength(0);
  expect(piece('crest:2').getGUID()).toBe(first.getGUID());
  expect(state().seats).toEqual(reversed(colors));
  expect(g.Player[colors[1]].steam_id).toBe('private-host');
  release(...colors);
  g.onPlayerChangeColor(colors[1]);
  s.flush();
  expect(picks()).toEqual(reversed(before));
  noOffers();
});

test('tapping, crossing or moving off a crest leaves no offer', () => {
  deal();
  pair();
  release('Red');
  s.flush(60);
  expect(strokes()).toHaveLength(1);
  press('Red', 'crest:2');
  aim('Red', 'crest:1');
  s.flush(25);
  aim('White', 'start');
  s.flush(9);
  aim('White', 'crest:2');
  s.flush(25);
  expect(strokes()).toHaveLength(2);
  release('White', 'Red');
  expect(strokes()).toHaveLength(0);
  s.flush();
  expect(picks()).toEqual(before);
  noOffers();
});

test('helpers can draw both sides of a trade for other seats', () => {
  deal({ count: 4 });
  press('White', 'crest:3');
  press('Red', 'crest:4');
  aim('White', 'crest:4');
  aim('Red', 'crest:3');
  s.flush(60);
  expect(picks()).toEqual([...before.slice(0, 2), ...reversed(before.slice(2))]);
  expect(strokes()).toHaveLength(0);
});

test('a missing pointer cannot complete a trade', () => {
  const g = deal();
  press('White', 'crest:2');
  press('Red', 'start');
  press('Blue', 'crest:2');
  s.flush(8);
  expect(strokes()).toHaveLength(0);
  g.Player.Red.seated = false;
  g.onPlayerChangeColor('Grey');
  pair();
  s.flush(60);
  expect(strokes()).toHaveLength(1);
  s.flush();
  expect(strokes()).toHaveLength(0);
  expect(picks()).toEqual(before);
});

test('replacing a player or changing color cancels both lines', () => {
  const g = deal();
  pair('crest');
  s.flush(30);
  g.Player.Red.steam_id = 'private-replacement';
  s.flush(20);
  expect(strokes()).toHaveLength(0);
  pair('crest');
  s.flush(30);
  g.onPlayerChangeColor('Red');
  expect(strokes()).toHaveLength(0);
  s.flush();
  expect(picks()).toEqual(before);
  pair();
  s.flush(20);
  g.onPlayerDisconnect(g.Player.Red);
  s.flush(30);
  expect(strokes()).toHaveLength(0);
  expect(picks()).toEqual(before);
});

test('independent pairs can trade on the same table', () => {
  const g = deal({ count: 4 });
  for (const color of (state().seats as PlayerSeatColor[]).slice(2)) {
    g.Player[color].seated = true;
    g.onPlayerChangeColor(color);
  }
  pair();
  pair('crest', [3, 4]);
  s.flush(24);
  expect(strokes()).toHaveLength(4);
  s.flush(36);
  expect(strokes()).toHaveLength(0);
  expect(picks()).toEqual([...reversed(before.slice(0, 2)), ...reversed(before.slice(2))]);
});

test('a ready or held crest cannot be traded', () => {
  deal();
  pair();
  s.flush(21);
  s.rotate(piece('crest:2'), 0, true, 'Red', 0);
  s.flush(40);
  expect(strokes()).toHaveLength(1);
  release('White', 'Red');
  s.rotate(piece('crest:2'), 0, true, 'Red');
  pair();
  s.flush(27);
  piece('crest:1').held_by_color = 'White';
  s.flush(15);
  expect(strokes()).toHaveLength(1);
  expect(picks()).toEqual(before);
});

test('a physically accepted offer clears the lines', () => {
  deal();
  for (const seat of [1, 2]) {
    expect(piece(`crest:${seat}`).measure_movement).toBe(true);
  }
  s.dropOn(piece('crest:1'), piece('crest:2'));
  const offer = piece('offer:1:2');
  expect(offer.measure_movement).toBe(true);
  pair();
  s.flush(26);
  s.turn(offer, 15, 'Red');
  expect(strokes()).toHaveLength(0);
  expect(picks()).toEqual(reversed(before));
});

test('a reload and a redraft leave no pending lines', () => {
  deal();
  pair();
  s.flush(24);
  const saved = s.save();
  s.discardCallbacks();
  s.load(saved);
  expect(strokes()).toHaveLength(0);
  expect(picks()).toEqual(before);
  pair();
  s.flush(24);
  s.flip(piece('redraft'), 0);
  s.flip(piece('redraft'), 0);
  s.flush();
  expect(state().stage).toBe('draft');
  expect(s.objects().some((o) => (o.getGMNotes() as string).startsWith('dz:swap:'))).toBe(false);
});

test('a full table waits until all crests land', () => {
  deal({ count: 16, wait: false });
  pair();
  s.flush();
  expect(picks()).toEqual(before);
  pair('crest');
  s.flush(60);
  expect(picks()).toEqual([...reversed(before.slice(0, 2)), ...before.slice(2)]);
});

test('a trade line on another seated crest names its player', () => {
  deal();
  const names = state().seats as PlayerSeatColor[];
  press(names[0], 'crest:2');
  s.flush(21);
  expect(strokes()).toHaveLength(0);
  expect(piece('status').data.Text.Text).toBe(`Only ${names[1]} can do that.`);
});
