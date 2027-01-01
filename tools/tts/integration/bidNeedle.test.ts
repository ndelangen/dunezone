/* Ported from test-bid-needle.py: the moving bidder and its live click targets. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { createAuctionTable, parseXml } from './auction';
import type { AuctionTable } from './auction';
import type { Data, FakeObject } from './fakeTable';
import { staticUrl } from './session';
import { turnDelta } from './turnDelta';

const TIMER_LAYERS = [...Array.from({ length: 8 }, (_, i) => `timer${i + 1}`), 'tip'];

let t: AuctionTable;
let respond: ((text: string, color: string) => void) | undefined;
let redRespond: ((text: string, color: string) => void) | undefined;

beforeEach(() => {
  t = createAuctionTable();
  respond = undefined;
  redRespond = undefined;
  t.g.Time = { delta_time: 1 / 32 };
  t.g.Player.White.showInputDialog = (_title: string, _value: string, callback: typeof respond) => {
    respond = callback;
  };
  t.g.Player.Red.showInputDialog = (_title: string, _value: string, callback: typeof respond) => {
    redRespond = callback;
  };
});

afterEach(() => {
  t.s.uninstall();
});

const layer = (key: string) => t.s.find('dz:auction:' + key);
const degrees = (radians: number) => (radians * 180) / Math.PI;
const radians = (angle: number) => (angle * Math.PI) / 180;
const mod = (x: number, y: number) => ((x % y) + y) % y;

function button(text: string) {
  const node = [...parseXml(layer('face').xml).querySelectorAll('Text')].find((entry) => entry.textContent === text);
  expect(node, text).toBeDefined();
  expect(node!.getAttribute('onClick')).toBe('Global/bidChoice');
  return node!.getAttribute('id');
}

function click(text: string, color = 'White') {
  t.g.bidChoice(t.g.Player[color], '-1', button(text));
  t.s.flush();
}

/* Reconstructs the visible union of the timer arcs, including the sliding overlap. */
function expectClock(left: number, bearing?: number, hidden?: string) {
  bearing ??= layer('hand').getRotation().y as number;
  const pivot = layer('clock').getPosition().y;
  let covered = 0;
  let previousHeight = Number.POSITIVE_INFINITY;
  for (const key of [...TIMER_LAYERS].reverse()) {
    if (key === hidden) {
      continue;
    }
    const part = layer(key);
    if (part.getPosition().y !== pivot) {
      expect(part.getPosition().y + 10).toBeLessThan(0);
      continue;
    }
    const child = part.getData().ChildObjects[0] as Data;
    expect(child.Transform.posY).toBeLessThan(previousHeight);
    previousHeight = child.Transform.posY;
    const mesh = child.CustomMesh;
    expect(mesh.CastShadows).toBe(true);
    expect(part.lines).toHaveLength(0);
    const model = key === 'tip' ? 'timer8' : key;
    expect(mesh.MeshURL).toBe(staticUrl(`/obj/bidder/${model}.obj`));
    const half = radians(180 / 2 ** Number(model.at(-1)));
    const scale = part.getScale();
    const x = scale.x * Math.sin(half);
    const z = scale.z * Math.cos(half);
    expect(Math.hypot(x, z)).toBeCloseTo(1, 7);
    const width = 2 * degrees(Math.atan2(x, z));
    let start = mod(bearing - part.getRotation().y - width / 2, 360);
    if (Math.abs(start - 360) < 1e-9) {
      start = 0;
    }
    expect(start).toBeLessThanOrEqual(covered + 1e-7);
    covered = Math.max(covered, start + width);
  }
  expect(covered).toBeCloseTo(left * 12, 7);
}

test('the sweep moves every frame and flashes the bezel five times', () => {
  const face = layer('face');
  const clock = layer('clock');
  const warning = layer('warning');
  const original = face.xml;
  expect(original).not.toContain('bidClock');
  expect(original).not.toMatch(/>(?:\d+:)?\d+s?</);
  expect(warning.getData().ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/bidder/warning.obj'));
  expect(clock.lines).toHaveLength(0);
  const flashes: number[] = [];
  let flashing = false;
  /* A binary fraction lands exactly on each half-second boundary. */
  for (let frame = 0; frame < 30 * 32; frame += 1) {
    const left = 30 - frame / 32;
    expect(face.xml).toBe(original);
    expectClock(left);
    const lit = warning.getPosition().y === clock.getPosition().y;
    if (lit && !flashing) {
      flashes.push(left);
    }
    flashing = lit;
    expect(flashing, `${left}s left`).toBe(left <= 5 && Math.ceil(left * 2) % 2 === 0);
    t.g.onUpdate();
  }
  expect(flashes).toEqual([5, 4, 3, 2, 1]);
  expect(t.play.bidder.turn).toBe(2);
  const reset = layer('reset');
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  t.s.flush();
  /* A long host frame must not uncover the ring in the same frame as the first repaint for the next bidder. */
  t.decks.tick(t.play, 0.3);
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  t.decks.tick(t.play, 0.13);
  expect(reset.getPosition().y + 10).toBeLessThan(0);
  expectClock(29.57);
});

test('a guest receiving each hide 100 ms before smaller arcs sees no hole', () => {
  TIMER_LAYERS.slice(0, -1).forEach((key, i) => {
    const cutoff = 30 / 2 ** (i + 1);
    /* Freeze the smaller pieces 50 ms before the join, then apply just the hide from 50 ms after it. */
    t.decks.tick(t.play, t.play.bidder.seconds - (cutoff + 0.05));
    expectClock(cutoff + 0.05);
    expectClock(cutoff, undefined, key);
    t.decks.tick(t.play, 0.1);
    expect(layer(key).getPosition().y + 10).toBeLessThan(0);
    expectClock(cutoff - 0.05);
  });
});

test('only one arc moves and each retires once without reappearing', () => {
  const poses = () =>
    new Map(
      TIMER_LAYERS.map((key) => [key, layer(key)] as const)
        .filter(([, part]) => part.getPosition().y > -10)
        .map(([key, part]) => [key, [part.getRotation().y, part.getScale().x, part.getScale().z].join()])
    );
  let before = poses();
  expect(before.size).toBe(TIMER_LAYERS.length);
  for (let frame = 1; frame < 1800; frame += 1) {
    t.decks.tick(t.play, 1 / 60);
    const after = poses();
    expect([...after.keys()].every((key) => before.has(key))).toBe(true);
    expect([...after].filter(([key, pose]) => before.get(key) !== pose).length).toBeLessThanOrEqual(1);
    if (t.play.bidder.seconds * 12 >= 360 / 256) {
      expect([...after.values()].every((pose) => pose.endsWith(',1,1'))).toBe(true);
    }
    before = after;
  }
  expect([...before.keys()]).toEqual(['tip']);
});

test('the reset covers both sides of the handoff and cancels with the clock', () => {
  const reset = layer('reset');
  const clock = layer('clock');
  const halves = reset.getData().ChildObjects as Data[];
  expect(halves.map((half) => half.Transform.rotY)).toEqual([0, 180]);
  for (const half of halves) {
    expect(half.CustomMesh.MeshURL).toBe(staticUrl('/obj/bidder/timer1.obj'));
    expect(half.CustomMesh.CastShadows).toBe(true);
  }
  t.decks.tick(t.play, 3);
  expectClock(27);
  click('Pass');
  t.decks.tick(t.play, 0.1);
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  expect(t.play.bidder.seconds).toBeCloseTo(29.9, 7);
  t.decks.tick(t.play, 0.05);
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  expectClock(29.85);
  expect(t.bidOption('Unlimited', 'Red')).toBe(true);
  expect(reset.getPosition().y + 10).toBeLessThan(0);
  expectClock(0);
});

test('a quick counterbid extends the cover but a win clears it immediately', () => {
  const reset = layer('reset');
  const clock = layer('clock');
  click('+');
  click('Confirm');
  t.decks.tick(t.play, 0.2);
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  click('+', 'Red');
  click('Confirm', 'Red');
  t.decks.tick(t.play, 0.15);
  expect(reset.getPosition().y).toBe(clock.getPosition().y);
  expectClock(29.85);
  click('Pass');
  expect(layer('face').xml).toContain('Take');
  expect(reset.getPosition().y + 10).toBeLessThan(0);
  expectClock(0);
});

test('a reload keeps intact timer meshes and replaces stale meshes and click targets', () => {
  t.decks.tick(t.play, 29.95);
  const timers = TIMER_LAYERS.map(layer);
  const face = layer('face');
  timers[0]!.data.ChildObjects[0].CustomMesh.MeshURL = 'outdated';
  timers[2]!.data.ChildObjects[0].Transform.scaleX *= 2;
  const duplicate = t.s.spawnObjectData({ data: structuredClone(layer('timer2').data) });
  t.reload();
  expect(face.isDestroyed()).toBe(true);
  expect(timers[0]!.isDestroyed()).toBe(true);
  expect(duplicate.isDestroyed()).toBe(true);
  expect(timers[2]!.isDestroyed()).toBe(true);
  expect(layer('timer1').data.ChildObjects[0].CustomMesh.MeshURL).toBe(staticUrl('/obj/bidder/timer1.obj'));
  for (const [index, key] of TIMER_LAYERS.entries()) {
    if (index !== 0 && index !== 2) {
      expect(layer(key)).toBe(timers[index]);
    }
  }
  expectClock(0.05);
  click('Pass');
  t.decks.tick(t.play, 0.3);
  expectClock(29.7);
});

test('a displaced warning returns to the dial without replacing its mesh', () => {
  const warning = layer('warning');
  const parked = warning.getPosition();
  warning.setPosition([1, 2, 3]);
  warning.setScale([2, 2, 2]);
  warning.setRotation([15, 20, 0]);
  t.reload();
  expect(layer('warning')).toBe(warning);
  expect(warning.getPosition()).toEqual(parked);
  expect(warning.getScale()).toEqual({ x: 1, y: 1, z: 1 });
  expect(warning.getRotation()).toEqual({ x: 0, y: 0, z: 0 });
});

test('the ring stays at the next crest while the hand travels', () => {
  t.play.ring = [17, 8];
  t.ring.start(t.play);
  t.s.flush();
  t.enableClock();
  click('+');
  t.g.bidChoice(t.g.Player.White, '-1', button('Confirm'));
  t.s.flush(1);
  t.decks.tick(t.play, 3.25);
  const angles: number[] = [];
  for (let i = 0; i < 60; i += 1) {
    t.s.flush(1);
    angles.push(layer('hand').getRotation().y);
    expectClock(26.75, 260);
    expect(layer('clock').getRotation().y).toBeCloseTo(0, 7);
    expect(layer('high').getRotation().y).toBeCloseTo(80, 7);
  }
  /* A guest sampling a half turn at 100 ms intervals used to see more than 60 degrees of travel in one update. */
  expect(new Set(angles).size).toBeGreaterThan(10);
  const steps = angles.slice(6).map((b, i) => Math.abs(turnDelta(b - angles[i]!)));
  expect(Math.max(...steps)).toBeLessThan(30);
  expect(layer('hand').getRotation().y).toBeCloseTo(260, 7);
  t.reload();
  t.ring.start(t.play);
  t.decks.phase(t.play);
  t.s.flush();
  expectClock(26.75);
  expect(layer('hand').getRotation().y).toBeCloseTo(260, 7);
});

test('disabling mid-warning clears the arc and the bezel until enabled again', () => {
  t.decks.tick(t.play, 25);
  const warning = layer('warning');
  const clock = layer('clock');
  expect(warning.getPosition().y).toBe(clock.getPosition().y);
  expect(t.bidOption('Unlimited', 'White')).toBe(true);
  t.decks.tick(t.play, 90);
  expect(t.play.bidder.turn).toBe(1);
  expect(layer('face').xml).not.toContain('No timer');
  expect(warning.getPosition().y).toBeLessThan(clock.getPosition().y);
  expectClock(0);
  expect(t.bidOption('30 seconds', 'White')).toBe(true);
  expect(layer('face').xml).not.toContain('No timer');
  expect(t.play.bidder.seconds).toBe(30);
  expectClock(30);
});

test('the face follows the bidder and then the winner, even after the crests move', () => {
  t.play.ring = [17, 8];
  t.ring.start(t.play);
  t.s.flush();
  const face = layer('face');
  click('+');
  expect(mod(face.getRotation().y, 360)).toBeCloseTo(0, 7);
  click('Confirm');
  expect(mod(face.getRotation().y, 360)).toBeCloseTo(180, 7);
  click('Pass', 'Red');
  expect(face.xml).toContain('Take');
  expect(mod(face.getRotation().y, 360)).toBeCloseTo(0, 7);
});

test('the face eases across zero and turns back from its current angle', () => {
  /* Two adjacent bidders on an eight-seat table are 45 degrees apart. */
  t.play.count = 8;
  t.enableClock();
  const face = layer('face');
  const distance = () => mod(180 - face.getRotation().y, 360) - 180;
  click('+');
  t.g.bidChoice(t.g.Player.White, '-1', button('Confirm'));
  t.s.flush(1);
  expect(distance()).toBeCloseTo(0, 7);
  t.s.flush(5);
  const first = distance();
  t.s.flush(5);
  const second = distance();
  expect(first).toBeGreaterThan(0);
  expect(second - first).toBeGreaterThan(first);
  expect(second).toBeLessThan(45);
  /* Red passes before the dial finishes. The earlier turn must stop. */
  t.g.bidChoice(t.g.Player.Red, '-1', button('Pass'));
  t.s.flush(1);
  let previous = distance();
  expect(previous).toBeGreaterThanOrEqual(second);
  expect(previous).toBeLessThan(45);
  for (let i = 0; i < 60; i += 1) {
    t.s.flush(1);
    const current = distance();
    expect(current).toBeLessThanOrEqual(previous + 1e-6);
    expect(current).toBeGreaterThanOrEqual(-1e-6);
    previous = current;
  }
  expect(previous).toBeCloseTo(0, 7);
  expect(face.xml).toContain('Take');
});

test('TTS turns follow the opening bidder, the challenger and the winner', () => {
  t.g.Turns.enable = true;
  t.g.Turns.turn_color = 'Red';
  t.play.auction.prepared = t.play.phaseStep;
  t.decks.phase(t.play);
  expect(t.g.Turns.turn_color).toBe('Red');
  expect(t.bidClick('Start bidding', 'White')).toBe(true);
  expect(t.g.Turns.turn_color).toBe('White');
  click('+');
  click('Confirm');
  expect(t.g.Turns.turn_color).toBe('Red');
  click('Pass', 'Red');
  expect(t.g.Turns.turn_color).toBe('White');
});

test('disabled turns and empty seats do not force a handoff', () => {
  t.g.Turns.turn_color = 'White';
  click('Pass');
  expect(t.g.Turns.turn_color).toBe('White');
  t.g.Player.White.seated = false;
  t.g.Turns.enable = true;
  t.g.Turns.turn_color = 'Red';
  expect(t.bidClick('+', 'Red')).toBe(true);
  expect(t.bidClick('Confirm', 'Red')).toBe(true);
  expect(t.play.bidder.turn).toBe(1);
  expect(t.g.Turns.turn_color).toBe('Red');
});

test('hotseat players can flip any crest and the next bidder inherits control', () => {
  t.spiceCases(9);
  t.g.Turns.enable = true;
  t.g.Turns.turn_color = 'Red';
  t.decks.phase(t.play);
  const white = t.s.find('dz:faction:1');
  const red = t.s.find('dz:faction:2');
  const turn = () => t.g.Turns.turn_color as string;
  expect([turn(), t.play.bidder.turn]).toEqual(['White', 1]);
  t.s.rotate(red, 0, true, turn());
  expect([red.is_face_down, t.play.bidder.turn]).toEqual([true, 1]);
  t.s.rotate(red, 0, true, turn());
  expect([red.is_face_down, t.play.bidder.turn]).toEqual([false, 1]);
  t.s.rotate(white, 0, true, turn());
  expect([white.is_face_down, t.play.bidder.turn, turn()]).toEqual([true, 2, 'Red']);
  t.s.rotate(white, 0, true, turn());
  expect([white.is_face_down, turn()]).toEqual([false, 'Red']);
  t.s.rotate(red, 0, true, turn());
  expect([red.is_face_down, t.play.bidder.turn, turn()]).toEqual([true, 1, 'White']);
});

test('an ignored native handoff retries without stealing a later turn', () => {
  let native = 'Red';
  let calls = 0;
  t.g.Turns = new Proxy(
    { enable: true },
    {
      get: (target, key) => (key === 'enable' ? target.enable : native),
      set: (_target, key, value: string) => {
        expect(key).toBe('turn_color');
        calls += 1;
        if (calls > 1) {
          native = value;
        }
        return true;
      },
    }
  );
  t.decks.phase(t.play);
  expect([native, calls]).toEqual(['Red', 1]);
  t.decks.tick(t.play, 0.5);
  expect([native, calls]).toEqual(['White', 2]);
  calls = 0;
  expect(t.bidClick('+', 'White', 0)).toBe(true);
  expect(t.bidClick('Confirm', 'White', 0)).toBe(true);
  expect([native, calls]).toEqual(['White', 1]);
  expect(t.bidClick('Pass', 'Red')).toBe(true);
  t.decks.tick(t.play, 1);
  expect([native, calls]).toEqual(['White', 1]);
});

test('the host can cover an empty seat until the bidder joins', () => {
  t.g.Turns.enable = true;
  t.g.Turns.turn_color = 'Red';
  t.play.auction.untimed = true;
  t.g.Player.Red.seated = false;
  expect(t.bidClick('Pass', 'White')).toBe(true);
  expect([t.play.bidder.turn, t.g.Turns.turn_color]).toEqual([2, 'White']);
  for (let i = 1; i <= 10; i += 1) {
    t.decks.tick(t.play, 0.5);
  }
  t.g.Player.Red.seated = true;
  t.decks.tick(t.play, 0.5);
  expect(t.g.Turns.turn_color).toBe('Red');
  t.g.Turns.turn_color = 'White';
  t.decks.phase(t.play);
  expect(t.g.Turns.turn_color).toBe('Red');
});

test('the long hand tracks the turn and the short hand keeps the leading crest', () => {
  t.play.ring = [17, 8];
  t.ring.start(t.play);
  t.s.flush();
  click('+');
  const hand = layer('hand');
  const high = layer('high');
  const heading = (pointer: FakeObject, model: string) => {
    const child = pointer.getData().ChildObjects[0] as Data;
    expect(child.CustomMesh.MeshURL).toBe(staticUrl(`/obj/bidder/${model}.obj`));
    expect(child.CustomMesh.DiffuseURL).toBe(staticUrl('/obj/bidder/metal.png'));
    expect(child.CustomMesh.ColliderURL).toBe(staticUrl('/obj/bidder/collider.obj'));
    expect(child.CustomMesh.CastShadows).toBe(false);
    expect(pointer.getPosition().y).toBeLessThan(0);
    return mod(pointer.getRotation().y, 360);
  };
  /* The two crests have moved to opposite sectors across the zero boundary. */
  expect(heading(hand, 'hand')).toBeCloseTo(80, 7);
  expect(heading(high, 'high')).toBeCloseTo(80, 7);
  expect(hand.getPosition().y).toBe(high.getPosition().y);
  click('Confirm');
  expect(heading(hand, 'hand')).toBeCloseTo(260, 7);
  expect(heading(high, 'high')).toBeCloseTo(80, 7);
  click('Pass', 'Red');
  expect(hand.getPosition().y).toBeLessThan(high.getPosition().y);
  expect(heading(high, 'high')).toBeCloseTo(80, 7);
  expect(layer('face').xml).toContain('Take');
});

test('the short hand pulses for ten seconds and redraws do not repeat it', () => {
  t.enableClock();
  click('+');
  click('Confirm');
  const high = layer('high');
  t.g.bidChoice(t.g.Player.Red, '-1', button('Pass'));
  const pulses = (frames: number) => {
    let count = 0;
    let lit = false;
    for (let i = 0; i < frames; i += 1) {
      t.s.flush(1);
      const on = Boolean(high.lines?.length);
      if (on && !lit) {
        count += 1;
      }
      lit = on;
    }
    expect(lit).toBe(false);
    return count;
  };
  expect(pulses(601)).toBe(10);
  t.g.bidChoice(t.g.Player.White, '-1', button('Pay'));
  expect(pulses(90)).toBe(0);
  expect(layer('hand').getPosition().y).toBeLessThan(high.getPosition().y);
});

test('a new bid cancels the winning pulse immediately', () => {
  expect(t.bidOption('Manual')).toBe(true);
  expect(t.clickOpener('Amber')).toBe(true);
  expect(t.bidClick('+')).toBe(true);
  expect(t.bidClick('Confirm')).toBe(true);
  t.enableClock();
  expect(t.bidClick('Pass', 'Red', 28)).toBe(true);
  const high = t.s.find('dz:auction:high');
  expect(high.lines.length).toBeGreaterThan(0);
  expect(t.clickOpener('Blue')).toBe(true);
  expect(high.lines).toHaveLength(0);
  expect(t.play.bidder.turn).toBe(2);
});

test('the dial clears a full stack and tracks a taller one without reviving the long hand', () => {
  const spawn = t.g.spawnObjectData;
  t.g.spawnObjectData = (params: { data: Data }) => {
    const piece = spawn(params);
    piece.solid = true;
    piece.getComponentsInChildren = (kind: string) => {
      expect(['Collider', 'MeshCollider']).toContain(kind);
      return [
        {
          set: (prop: string, value: boolean) => {
            expect(prop).toBe('enabled');
            piece.solid = value;
          },
        },
      ];
    };
    return piece;
  };
  t.enableClock();
  t.reload();
  t.win('White');
  const clock = layer('clock');
  const offset = clock.getData().ChildObjects[0].Transform.posY as number;
  expect(clock.getPosition().y + offset - 0.32).toBeGreaterThan(0.68 + 2);
  const troop = t.g.spawnObjectData({
    data: { Name: 'Custom_Tile_Stack', GMNotes: 'dz:troop:1:1', Transform: { posX: 0, posY: 1, posZ: 1 } },
  });
  troop.getBounds = () => ({ size: { y: 3.4 } });
  t.g.onObjectSpawn(troop);
  t.s.flush();
  for (const key of ['face', 'clock', 'high', 'hand', 'warning', 'reset', ...TIMER_LAYERS]) {
    const part = layer(key);
    expect(part.solid, key).toBeFalsy();
    expect(part.use_gravity, key).toBeFalsy();
    if (['face', 'clock', 'high'].includes(key)) {
      expect(part.getPosition().y).toBeCloseTo(clock.getPosition().y, 7);
      expect(part.getPosition().y + offset - 0.32).toBeGreaterThan(0.68 + 3.4);
    } else {
      expect(part.getPosition().y + offset).toBeLessThan(0);
    }
  }
});

test('queued clicks and an old dialog cannot edit the next turn', () => {
  click('Bid', 'Red');
  expect(respond).toBeUndefined();
  t.g.Player.Red.steam_id = 'replacement';
  redRespond!('8', 'Red');
  expect(t.play.bidder.amount).toBe(0);
  click('Bid');
  respond!('8', 'Red');
  expect(t.play.bidder.amount).toBe(0);
  const white = t.g.Player.White;
  const red = t.g.Player.Red;
  t.g.bidChoice(white, '-1', button('Pass'));
  t.g.bidChoice(red, '-1', button('+'));
  t.g.bidChoice(white, '-1', button('Pass'));
  t.s.flush();
  respond!('8', 'White');
  const bid = t.play.bidder;
  expect([bid.turn, bid.amount]).toEqual([2, 0]);
  expect(t.play.auction.history[0].events).toHaveLength(1);
  click('+', 'Red');
  expect(bid.amount).toBe(1);
});

test('the highest bid is 999 from the dialog or the increment', () => {
  const bid = t.play.bidder;
  expect(bid.amount).toBe(0);
  click('Bid');
  respond!('1000', 'White');
  expect(bid.amount).toBe(0);
  click('Bid');
  respond!('999', 'White');
  expect(bid.amount).toBe(999);
  click('+');
  expect(bid.amount).toBe(999);
  click('Confirm');
  t.setBid('Red', 1000);
  expect([bid.turn, bid.high, bid.amount]).toEqual([2, 1, 999]);
});

test('take preserves the face and invalidates clicks across the transfer', () => {
  t.pair();
  t.win('White');
  const face = layer('face');
  const oldTake = button('Take');
  for (let i = 0; i < 2; i += 1) {
    t.g.bidChoice(t.g.Player.White, '-1', oldTake);
  }
  t.s.flush(1);
  expect(t.calls).toHaveLength(1);
  expect(face.isDestroyed()).toBe(false);
  t.s.flush();
  expect(t.play.bidder.lot).toBe(t.pile.second!.getGUID());
  expect(layer('face').getGUID()).toBe(face.getGUID());
  expect(face.isDestroyed()).toBe(false);
  expect(face.xml).toContain('Blue to bid');
  t.g.bidChoice(t.g.Player.White, '-1', oldTake);
  t.s.flush();
  expect(t.calls).toHaveLength(1);
  expect(t.play.bidder.turn).toBe(2);
});
