/* Ported from test-movement-clock.py: timed movement and untimed battle turns on the faction rim. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { isEmpty } from './auction';
import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { createRevivalTable } from './revival';
import type { RevivalTable } from './revival';

let t: RevivalTable;
let coin: FakeObject;

beforeEach(() => {
  t = createRevivalTable(undefined, (s) => s.modules().MoveClock.restore()).start('2 forces', false, 3);
  t.play.phases.splice(2, 0, {
    id: 'shipment-and-movement',
    label: 'Shipment and Movement',
    symbol: '/vector/icon/shipment_disc.svg',
  });
  (t.play.order as Data[]).forEach((_, i) => t.tile(`dz:faction:${i + 1}`, 1, 0, 0));
  t.modules().Ring.start(playState(t.play));
  t.step(2);
  coin = t.s.find('dz:phase:3');
});

afterEach(() => {
  t.s.uninstall();
});

/* Python's math.remainder: the difference to the nearest multiple, ties to even. */
const remainder = (x: number, y: number) => x - y * Math.round(x / y);
const lines = (layer: FakeObject) => Object.values(layer.getVectorLines() as Data) as Data[];
const coordinate = (point: Data, index: number) =>
  (Array.isArray(point) ? point[index] : point[['x', 'y', 'z'][index]!]) as number;
const activeText = (tag = 'dz:movement:active') => t.s.find(tag).data.Text.Text as string;

function flip(seat: number) {
  t.s.rotate(t.s.find(`dz:faction:${seat}`), 0, true, t.play.order[seat - 1].name);
}

function elapse(seconds: number) {
  t.g.Time = { delta_time: 0.25 };
  for (let frame = 1; frame <= seconds * 4; frame += 1) {
    t.g.onUpdate();
  }
}

/** Samples the visible rim at 60 Hz and unwraps its angle across zero. */
function sweep(frames = 120, tag = 'dz:movement:rim') {
  t.g.Time = { delta_time: 1 / 60 };
  const rim = t.s.find(tag);
  const angles = [rim.getRotation().y as number];
  for (let i = 0; i < frames; i += 1) {
    t.g.onUpdate();
    t.s.flush(1);
    const last = angles.at(-1)!;
    angles.push(last + remainder(rim.getRotation().y - last, 360));
  }
  return angles;
}

function expectSweep(degrees: number, tag = 'dz:movement:rim') {
  const angles = sweep(120, tag);
  expect(angles.at(-1)! - angles[0]!).toBeCloseTo(degrees, 7);
  const steps = angles
    .slice(1)
    .map((b, i) => b - angles[i]!)
    .filter((step) => Math.abs(step) > 1e-8);
  expect(steps.length).toBeGreaterThan(8);
  expect(steps.every((step) => step * degrees > 0)).toBe(true);
  const peak = Math.max(...steps.map(Math.abs));
  expect(Math.abs(steps[0]!)).toBeLessThan(peak / 2);
  expect(Math.abs(steps.at(-1)!)).toBeLessThan(peak / 2);
}

test('only the endpoint changes, at five updates per second', () => {
  const rim = t.s.find('dz:movement:rim');
  const stroke = t.s.find('dz:movement:stroke');
  expect(lines(rim)).toHaveLength(18);
  expect(stroke.interactable).toBe(false);
  expect(stroke.getLock()).toBe(true);
  expect(stroke.data.ColorDiffuse.a).toBe(0);
  expect(stroke.getRotation().y).toBe(rim.getRotation().y);
  const writes: [string, number][] = [];
  for (const layer of [rim, stroke]) {
    const name = layer.getGMNotes() as string;
    const paint = layer.setVectorLines;
    layer.setVectorLines = (painted: unknown[]) => {
      writes.push([name, Object.values(painted).length]);
      paint(painted);
    };
  }
  const points = () => (Object.values(lines(stroke)[0]!.points) as Data[]).map((point) => Object.values(point));
  const full = points();
  sweep(121);
  const shorter = points();
  expect(writes).toEqual(Array.from({ length: 10 }, () => ['dz:movement:stroke', 1]));
  expect(shorter.slice(0, -1)).toEqual(full.slice(0, shorter.length - 1));
  expect(shorter.at(-1)).not.toEqual(full[shorter.length - 1]);
  expect(Math.abs((shorter.at(-1)![0] as number) - -1.418 * Math.sin((4 * Math.PI) / 180))).toBeLessThanOrEqual(0.001);
  expect(t.play.turns.elapsed['2']).toBeCloseTo(121 / 60, 7);
});

test('a paused clock travels on one pivot, even when redirected', () => {
  const rim = t.s.find('dz:movement:rim');
  const stroke = t.s.find('dz:movement:stroke');
  coin.menu['Pause timer']('Orange');
  for (let i = 0; i < 2; i += 1) {
    flip(2);
    sweep(12);
    expect(lines(stroke)).toHaveLength(0);
    expect(lines(rim)).toHaveLength(19);
    expect(lines(rim).filter((line) => line.thickness === 0.114)).toHaveLength(1);
  }
  sweep();
  expect(lines(rim)).toHaveLength(18);
  expect(lines(stroke)).toHaveLength(1);
  expect(stroke.getRotation().y).toBe(rim.getRotation().y);
});

test('departing strokes overlap without losing time or leaving a trail', () => {
  const rim = t.s.find('dz:movement:rim');
  const stroke = t.s.find('dz:movement:stroke');
  const origin = rim.getRotation().y;
  flip(2);
  for (let i = 0; i < 6; i += 1) {
    sweep(1);
    expect(lines(rim)).toHaveLength(19);
    expect(lines(stroke)).toHaveLength(1);
    expect(rim.getRotation().y).toBe(origin);
    expect(stroke.getRotation().y).toBe(origin);
  }
  expect(t.play.turns.elapsed['3']).toBeCloseTo(0.1, 7);
  sweep(3);
  expect(lines(stroke)).toHaveLength(0);
  expect(rim.getRotation().y).not.toBe(origin);
  expect(t.play.turns.elapsed['3']).toBeCloseTo(0.15, 7);
});

test('the arriving stroke precedes the end of the travelling one', () => {
  const rim = t.s.find('dz:movement:rim');
  const stroke = t.s.find('dz:movement:stroke');
  const origin = stroke.getRotation().y;
  flip(2);
  sweep(12);
  expect(stroke.getRotation().y).toBe(origin);
  expect(lines(stroke)).toHaveLength(0);
  for (let i = 0; i < 90; i += 1) {
    sweep(1);
    if (lines(stroke).length) {
      break;
    }
  }
  expect(lines(stroke)).toHaveLength(1);
  expect(stroke.getRotation().y).toBe(rim.getRotation().y);
  sweep(6);
  expect(lines(rim)).toHaveLength(19);
  sweep(3);
  expect(lines(rim)).toHaveLength(18);
});

test('a repair and a reload leave one countdown at the active seat', () => {
  sweep(1);
  for (const key of ['stroke', 'rim']) {
    t.s.find('dz:movement:' + key).destruct();
    t.g.onUpdate();
    expect(lines(t.s.find('dz:movement:stroke'))).toHaveLength(1);
    expect(lines(t.s.find('dz:movement:rim'))).toHaveLength(18);
  }
  flip(2);
  sweep(5);
  t.reload();
  for (const key of ['stroke', 'rim']) {
    const layers = t.s.objects().filter((o) => o.getGMNotes() === 'dz:movement:' + key);
    expect(layers).toHaveLength(1);
    expect(layers[0]!.getRotation().y).toBeCloseTo(t.s.find('dz:faction:3').getRotation().y, 7);
  }
  expect(lines(t.s.find('dz:movement:stroke'))).toHaveLength(1);
});

test('the last half minute, a pause and a reset change only the countdown', () => {
  const stroke = t.s.find('dz:movement:stroke');
  const color = () => {
    const ink = lines(stroke)[0]!.color;
    return [ink.r, ink.g, ink.b].map((component: number) => Math.round(255 * component));
  };
  elapse(149.75);
  expect(color()).toEqual([255, 208, 115]);
  elapse(0.25);
  expect(color()).toEqual([252, 146, 60]);
  coin.menu['Pause timer']('Orange');
  elapse(0.25);
  expect(color()).toEqual([175, 133, 83]);
  coin.menu['Reset timer']('Orange');
  elapse(0.25);
  expect(Object.values(lines(stroke)[0]!.points)).toHaveLength(97);
  expect(color()).toEqual([175, 133, 83]);
  coin.menu['Resume timer']('Orange');
  elapse(0.25);
  expect(color()).toEqual([255, 208, 115]);
});

test('a skip and a reopen take the long way around the storm', () => {
  /* Red sits at 60°, White at 180° and the storm at 100°. */
  flip(3);
  flip(2);
  expectSweep(-240);
  flip(2);
  expectSweep(240);
});

test('a crest under the storm is the last stop', () => {
  t.play.storm = t.play.ring[0];
  sweep();
  flip(3);
  flip(2);
  expectSweep(-240);
  flip(2);
  expectSweep(240);
});

test('without a storm the marker follows the seat order', () => {
  delete t.play.storm;
  t.reload();
  expect(activeText()).toBe('White to move');
  flip(1);
  expectSweep(-120);
});

test('the sweep wraps through zero even while the timer is paused', () => {
  coin.menu['Pause timer']('Orange');
  flip(2);
  expectSweep(-120);
  expect(t.play.turns.elapsed['3']).toBe(0);
});

test('an undo during the departure keeps one dial at the original crest', () => {
  const rim = t.s.find('dz:movement:rim');
  const stroke = t.s.find('dz:movement:stroke');
  const origin = rim.getRotation().y;
  flip(2);
  sweep(4);
  flip(2);
  expect(sweep(12).every((yaw) => yaw === origin)).toBe(true);
  expect(lines(rim)).toHaveLength(18);
  expect(lines(stroke)).toHaveLength(1);
  expect(t.play.turns.elapsed['2']).toBeCloseTo(0.2, 7);
});

/* The starting angle and six frames of motion after the overlap. */
function startSweep() {
  flip(2);
  return sweep(14);
}

test('an undo mid-sweep returns from the current angle', () => {
  const angles = startSweep();
  const start = angles[0]!;
  const middle = angles.at(-1)!;
  expect(middle).toBeLessThan(start);
  expect(middle).toBeGreaterThan(start - 120);
  flip(2);
  const back = sweep();
  expect(back[0]).toBeCloseTo(middle, 7);
  expect(back.at(-1)).toBeCloseTo(start, 7);
  expect(back.every((yaw) => middle <= yaw && yaw <= start)).toBe(true);
});

test('an out-of-order flip keeps the current sweep at speed', () => {
  const before = startSweep();
  flip(1);
  const after = sweep();
  expect(after[0]).toBeCloseTo(before.at(-1)!, 7);
  expect(after.at(-1)).toBeCloseTo(-60, 7);
  expect(after[0]! - after[1]!).toBeGreaterThan((before.at(-2)! - before.at(-1)!) / 2);
});

test('moving the storm mid-sweep reroutes to the same faction', () => {
  const mid = startSweep().at(-1)!;
  /* The new storm lies between the moving marker and Orange at 300°. */
  expect(mid).toBeGreaterThan(0);
  t.play.storm = 13;
  const rerouted = sweep();
  expect(rerouted[0]).toBeCloseTo(mid, 7);
  expect(rerouted.at(-1)).toBeCloseTo(300, 7);
  expect(rerouted.every((angle) => angle > 0 && angle <= 300 + 1e-9)).toBe(true);
  expect(activeText()).toBe('Orange to move');
});

test('the active name tracks flips, undo and reload without moving the heading', () => {
  const title = t.s.find('dz:phase:title');
  const name = t.s.find('dz:movement:active');
  expect(name.interactable).toBe(false);
  expect(name.getLock()).toBe(true);
  expect(name.getPosition().z).toBeGreaterThan(title.getPosition().z);
  expect(name.data.Text.Text).toBe('Red to move');
  /* Finishing out of order leaves Red active. */
  flip(1);
  expect(name.data.Text.Text).toBe('Red to move');
  flip(2);
  expect(name.data.Text.Text).toBe('Orange to move');
  expect(title.getPosition().z).toBe(20.36);
  expect(title.data.Text.Text).toContain('Shipment and Movement');
  t.reload();
  const names = t.s.objects().filter((o) => o.getGMNotes() === 'dz:movement:active');
  expect(names).toHaveLength(1);
  expect(names[0]!.data.Text.Text).toBe('Orange to move');
  flip(2);
  expect(names[0]!.data.Text.Text).toBe('Red to move');
});

test('long homebrew names use one line', () => {
  t.play.order[2].name = '  [House]\n  Élysée <> ' + 'ü'.repeat(50);
  flip(2);
  const text = activeText();
  expect(text.startsWith('House Élysée ')).toBe(true);
  expect(text.endsWith('… to move')).toBe(true);
  /* Python counts code points, as the Lua runtime's unicode helper does. */
  expect(Array.from(text).length).toBeLessThanOrEqual(34);
});

test("swapping crests restarts the first unfinished faction's clock", () => {
  const red = t.s.find('dz:faction:2');
  const orange = t.s.find('dz:faction:3');
  const [first, second] = [t.play.ring[1], t.play.ring[2]];
  elapse(10);
  t.s.dropOn(red, orange, 'Orange');
  expect([t.play.ring[1], t.play.ring[2]]).toEqual([second, first]);
  expect(t.play.turns.sequence[0]).toBe(3);
  expect(activeText()).toBe('Orange to move');
  expect(t.s.find('dz:movement:rim').getRotation().y).toBe(orange.getRotation().y);
  elapse(12);
  t.s.rotate(orange, 0, true, 'Red');
  elapse(3);
  expect(t.play.turns.elapsed['2']).toBe(13);
  expect(t.play.turns.elapsed['3']).toBe(12);
  t.s.dropOn(orange, red, 'Orange');
  elapse(1);
  expect(t.play.turns.elapsed['2']).toBe(1);
  expect(orange.is_face_down).toBe(true);
  expect(red.getGMNotes()).toBe('dz:faction:2');
});

test('only a successful swap restarts the clock', () => {
  const red = t.s.find('dz:faction:2');
  const orange = t.s.find('dz:faction:3');
  elapse(18);
  t.s.dropOn(red, red, 'Orange');
  orange.setLock(true);
  t.s.dropOn(red, orange, 'Orange');
  orange.setLock(false);
  expect(t.play.turns.elapsed['2']).toBe(18);
  t.s.dropOn(red, orange, 'Orange');
  elapse(23);
  t.s.dropOn(orange, red, 'Red');
  expect(t.play.turns.elapsed['2']).toBe(0);
  expect(t.play.turns.elapsed['3']).toBe(23);
});

test("another seat can finish an absent player's move with an amount pending", () => {
  const red = t.s.find('dz:faction:2');
  t.g.onObjectNumberTyped(red, 'Red', 2);
  expect(red.xml).toContain('Pay 2');
  t.s.rotate(red, 0, true, 'Orange');
  expect(t.play.turns.done[0]).toBe(2);
  expect(red.xml).toContain('Pay 2');
});

test('the last flip removes the clock and an undo restores it', () => {
  for (const seat of [2, 3, 1]) {
    elapse(1);
    flip(seat);
  }
  expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:movement:'))).toBe(false);
  flip(3);
  elapse(1);
  expect(t.play.turns.elapsed['3']).toBe(1);
  expect(activeText()).toBe('Orange to move');
  expect(t.s.find('dz:movement:rim').getLock()).toBe(true);
});

test('a flip back restarts only the reopened turn after a reload', () => {
  const tags = t.s.objects().map((o) => o.getGMNotes() as string);
  expect(tags.some((tag) => tag.startsWith('dz:order:'))).toBe(false);
  expect(tags.filter((tag) => tag === 'dz:movement:rim')).toHaveLength(1);
  /* With the storm in sector zero, Red moves before Orange and White. */
  elapse(12.5);
  expect(t.play.turns.elapsed['2']).toBe(12.5);
  flip(2);
  elapse(7);
  t.reload();
  flip(2);
  elapse(1);
  expect(t.play.turns.elapsed['2']).toBe(1);
  flip(2);
  elapse(2);
  expect(t.play.turns.elapsed['3']).toBe(9);
});

test('halfway is private and three minutes flips the active crest once', () => {
  const red = t.s.find('dz:faction:2');
  const whispered: string[] = [];
  const announced: string[] = [];
  t.g.printToColor = (_message: string, color: string) => whispered.push(color);
  t.g.printToAll = (message: string) => announced.push(message);
  elapse(89.75);
  expect(whispered).toEqual([]);
  elapse(0.25);
  expect(whispered).toEqual(['Red']);
  elapse(89.75);
  expect(announced).toEqual([]);
  expect(red.is_face_down).toBeFalsy();
  elapse(0.25);
  t.s.flush();
  expect(red.is_face_down).toBe(true);
  expect(Object.values(t.play.turns.done as Data)).toEqual([2]);
  expect(activeText()).toBe('Orange to move');
  expect(announced).toHaveLength(1);
  elapse(15);
  expect(announced).toHaveLength(1);
  expect(t.play.turns.elapsed['3']).toBe(15);
});

test('a timed-out faction can reclaim the turn repeatedly', () => {
  const red = t.s.find('dz:faction:2');
  for (let attempt = 0; attempt < 3; attempt += 1) {
    elapse(180);
    t.s.flush();
    expect(red.is_face_down, `attempt ${attempt}`).toBe(true);
    elapse(4);
    flip(2);
    expect(red.is_face_down).toBeFalsy();
    expect(activeText()).toBe('Red to move');
    expect(t.play.turns.elapsed['2']).toBe(0);
    expect(t.play.turns.elapsed['3']).toBe(4 * (attempt + 1));
  }
});

test('a double flip extends the current turn', () => {
  elapse(179.75);
  flip(2);
  flip(2);
  elapse(1);
  expect(isEmpty(t.play.turns.done)).toBe(true);
  expect(t.play.turns.elapsed['2']).toBe(1);
});

test('the expiry skips finished crests after a pause', () => {
  flip(3);
  elapse(179.75);
  coin.menu['Pause timer']('Orange');
  elapse(2);
  expect(t.s.find('dz:faction:2').is_face_down).toBeFalsy();
  coin.menu['Resume timer']('Orange');
  elapse(0.25);
  t.s.flush();
  expect(activeText()).toBe('White to move');
  expect(t.play.turns.elapsed['1']).toBe(0);
});

test('a timeout leaves a held crest in the hand until it is dropped', () => {
  const red = t.s.find('dz:faction:2');
  red.held_by_color = 'Orange';
  red.setPosition([0, 3, 0]);
  elapse(180);
  expect(activeText()).toBe('Orange to move');
  expect(red.getPosition().y).toBe(3);
  expect(red.is_face_down).toBeFalsy();
  red.held_by_color = '';
  t.g.onObjectDrop('Orange', red);
  t.s.flush();
  expect(red.is_face_down).toBe(true);
  expect(Object.values(t.play.turns.done as Data)).toEqual([2]);
});

test('seated players can pause, resume and reset for someone else', () => {
  elapse(5);
  coin.menu['Pause timer']('Orange');
  elapse(1);
  expect(t.play.turns.elapsed['2']).toBe(5);
  coin.menu['Resume timer']('Red');
  elapse(1);
  coin.menu['Pause timer']('Red');
  elapse(4);
  expect(t.play.turns.elapsed['2']).toBe(6);
  coin.menu['Resume timer']('White');
  elapse(2);
  expect(t.play.turns.elapsed['2']).toBe(8);
  coin.menu['Reset timer']('Orange');
  elapse(1);
  expect(t.play.turns.elapsed['2']).toBe(1);
});

test('a phase exit stops charging time and removes the timer', () => {
  elapse(5);
  const elapsed = t.play.turns.elapsed;
  expect(elapsed['2']).toBe(5);
  t.step(3);
  elapse(5);
  expect(elapsed['2']).toBe(5);
  expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:movement:'))).toBe(false);
  expect(coin.menu).not.toHaveProperty(['Pause timer']);
});

test('the battle points to the active faction without a timer', () => {
  t.step(3);
  expect(t.play.turns.battle).toBeTruthy();
  expect(t.play.turns.movement).toBeFalsy();
  const menu = t.s.find('dz:phase:4').menu;
  expect(['Pause timer', 'Resume timer', 'Reset timer'].some((name) => name in menu)).toBe(false);
  const rim = t.s.find('dz:battleTurn:rim');
  expect(rim.interactable).toBe(false);
  expect(rim.data.ColorDiffuse.a).toBe(0);
  expect(rim.getRotation().y).toBe(t.s.find('dz:faction:2').getRotation().y);
  /* Only the two chevrons remain. A timer would add circular arcs and minute ticks. */
  const tips = new Set<number>();
  for (const line of lines(rim)) {
    const points = Object.values(line.points) as Data[];
    expect(points).toHaveLength(3);
    const [a, tip, b] = points as [Data, Data, Data];
    expect(Math.abs(coordinate(tip, 0))).toBeLessThan(Math.min(Math.abs(coordinate(a, 0)), Math.abs(coordinate(b, 0))));
    tips.add(Math.sign(coordinate(tip, 0)) || (Object.is(coordinate(tip, 0), -0) ? -1 : 1));
  }
  expect(tips).toEqual(new Set([-1, 1]));
  elapse(360);
  expect(t.play.turns.elapsed).toBeUndefined();
  expect(t.s.find('dz:faction:2').is_face_down).toBeFalsy();
  expect(activeText('dz:battleTurn:active')).toBe('Red to battle');
});

test('the battle follows manual flips and reopens in storm order after a reload', () => {
  t.step(3);
  flip(3);
  t.s.rotate(t.s.find('dz:faction:2'), 0, true, 'Orange');
  expect(activeText('dz:battleTurn:active')).toBe('White to battle');
  expectSweep(-240, 'dz:battleTurn:rim');
  t.reload();
  const tags = t.s.objects().map((o) => o.getGMNotes() as string);
  expect(tags.filter((tag) => tag === 'dz:battleTurn:rim')).toHaveLength(1);
  expect(tags.filter((tag) => tag === 'dz:battleTurn:active')).toHaveLength(1);
  expect(activeText('dz:battleTurn:active')).toBe('White to battle');
  flip(2);
  expectSweep(240, 'dz:battleTurn:rim');
  expect(activeText('dz:battleTurn:active')).toBe('Red to battle');
  flip(2);
  flip(3);
  elapse(2);
  expect(activeText('dz:battleTurn:active')).toBe('Orange to battle');
});

test('the battle order updates after a swap and a storm move', () => {
  t.step(3);
  const red = t.s.find('dz:faction:2');
  const orange = t.s.find('dz:faction:3');
  t.s.dropOn(red, orange, 'White');
  expect(activeText('dz:battleTurn:active')).toBe('Orange to battle');
  t.play.storm = 13;
  elapse(2);
  expect(activeText('dz:battleTurn:active')).toBe('Red to battle');
  expect(t.s.find('dz:battleTurn:rim').getRotation().y).toBe(red.getRotation().y);
  expect(t.play.turns.elapsed).toBeUndefined();
});

test('a manual phase exit with unfinished turns restores the original bidding faces', () => {
  const crests = [1, 2, 3].map((i) => t.s.find(`dz:faction:${i}`));
  t.step(0);
  crests[0]!.setRotation([0, crests[0]!.getRotation().y, 180]);
  t.step(2);
  flip(2);
  t.step(3);
  expect(crests.some((o) => o.is_face_down)).toBe(false);
  expect(activeText('dz:battleTurn:active')).toBe('Red to battle');
  flip(3);
  t.reload();
  t.step(0);
  expect(crests.map((o) => o.is_face_down)).toEqual([true, false, false]);
  expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:battleTurn:'))).toBe(false);
});
