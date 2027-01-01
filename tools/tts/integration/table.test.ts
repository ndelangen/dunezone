/* Ported from test-table.py: delayed table colliders, color switches and private zones. */
import { afterEach, beforeEach, describe, expect, test } from 'vite-plus/test';

import { seatColors } from '../seatColors';
import { COLORS, axes } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, staticUrl } from './session';
import type { TestSession } from './session';

let s: TestSession;
let supportSpawnAlpha: number | undefined;
let customFirst: boolean;

const byNotes = (a: FakeObject, b: FakeObject) => (a.getGMNotes() as string).localeCompare(b.getGMNotes() as string);

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  const g = s.game;
  supportSpawnAlpha = undefined;
  customFirst = false;
  /* The table model loads slowly, so its collider is not ready until a test says so. */
  const spawn = g.spawnObjectData as (params: Data) => FakeObject;
  g.spawnObjectData = (params: Data) => {
    if (params.data.GMNotes === 'dz:table:support') {
      supportSpawnAlpha = params.data.ColorDiffuse.a;
    }
    const o = spawn(params);
    if (o.type === 'Custom_Model') {
      o.spawning = true;
    }
    return o;
  };
  g.Wait.condition = (done: () => void, ready: () => boolean) => {
    const check = () => (ready() ? done() : g.Wait.frames(check));
    g.Wait.frames(check);
  };
  const nativeHands = g.Hands.getHands as () => FakeObject[];
  g.Hands.getHands = () => {
    const result = nativeHands().sort(byNotes);
    return customFirst ? result : result.reverse();
  };
  for (const color of COLORS) {
    const player = g.Player[color];
    /* The native hand index and the enumeration order can disagree. */
    const hands = () =>
      nativeHands()
        .filter((o) => o.data.FogColor === color)
        .sort(byNotes);
    player.getHandCount = () => hands().length;
    player.getHandObjects = (index: number) => hands()[index - 1].cards ?? [];
    player.setHandTransform = (t: Data, index: number) => {
      const o = hands()[index - 1];
      if (o.cards) {
        throw new Error(`${color} hand ${index} holds cards.`);
      }
      o.setPosition([t.position.x, t.position.y, t.position.z]);
      o.setRotation([t.rotation.x, t.rotation.y, t.rotation.z]);
      o.setScale([t.scale.x, t.scale.y, t.scale.z]);
    };
  }
  reload();
});

afterEach(() => {
  s.uninstall();
});

const table = () => s.modules().Tabletop;

function reload() {
  s.discardCallbacks();
  s.start();
}

function setTable(count: number, playing: boolean) {
  const seats = seatColors.slice(0, count);
  s.session().session.seats = seats;
  table().setup(seats, playing);
  return seats;
}

function setColors(colors: PlayerSeatColor[], again = false) {
  s.session().session.seats = colors;
  if (again) {
    table().setup(colors, true);
  } else {
    table().assignHands(colors);
  }
}

const pieces = (kind: string) => s.objects().filter((o) => o.type === kind);
const hidden = (o: FakeObject, key: string) => Object.values(o.hiders?.[key] ?? {}) as string[];

function expectSupported(count: number) {
  s.flush(2);
  const [model, ...others] = pieces('Custom_Model');
  expect(others).toHaveLength(0);
  const mesh = model.data.CustomMesh;
  expect(mesh.MeshURL).toBe(staticUrl(`/obj/table/${count}.obj`));
  expect(mesh.ColliderURL).toBe(staticUrl(`/obj/table/${count}-collider.obj`));
  expect(mesh.DiffuseURL).toBe(staticUrl('/obj/table/rail.png'));
  const floors = pieces('BlockSquare');
  expect(floors).toHaveLength(1);
  const [floor] = floors;
  expect(floor.getGMNotes()).toBe('dz:table:support');
  expect(floor.getLock()).toBeTruthy();
  expect(floor.interactable).toBeFalsy();
  expect(supportSpawnAlpha).toBe(0);
  expect(Object.values(floor.hidden ?? {})).toEqual(expect.arrayContaining(['White', 'Red', 'Grey', 'Black']));
  const p = floor.getPosition();
  const size = floor.getScale();
  expect(p.y + size.y / 2).toBeCloseTo(0.5, 7);
  const half = table().privateWidth(count) / 2;
  for (let seat = 1; seat <= count; seat += 1) {
    for (const x of [-half, half]) {
      for (const z of [-5.7, 9.3]) {
        const corner = table().station(count, seat, x, z);
        expect(Math.abs(corner.x - p.x)).toBeLessThanOrEqual(size.x / 2);
        expect(Math.abs(corner.z - p.z)).toBeLessThanOrEqual(size.z / 2);
      }
    }
  }
  return [model, floor.getGUID()] as const;
}

function expectFinished(model: FakeObject) {
  model.spawning = false;
  model.loading_custom = false;
  s.flush(2);
  expect(pieces('BlockSquare')).toHaveLength(0);
  expect(model.isDestroyed()).toBe(false);
}

describe('table support', () => {
  test('a cold reload without saved support', () => {
    setTable(6, false);
    const [model] = expectSupported(6);
    expectFinished(model);
    model.loading_custom = true;
    reload();
    setTable(6, true);
    const [current] = expectSupported(6);
    expect(current.getGUID()).toBe(model.getGUID());
    expectFinished(current);
  });

  test('a reload keeps and expands saved support', () => {
    setTable(16, true);
    const [model, original] = expectSupported(16);
    model.spawning = false;
    model.loading_custom = true;
    const old = s.game.getObjectFromGUID(original) as FakeObject;
    old.setScale([37, 0.4, 37]);
    old.setPosition([0, 0.28, 0]);
    old.setInvisibleTo([]);
    reload();
    setTable(16, true);
    const [current, restored] = expectSupported(16);
    expect(restored).toBe(original);
    expect(current.getGUID()).toBe(model.getGUID());
    expectFinished(current);
  });

  test('a warm reload discards unneeded support', () => {
    setTable(6, true);
    const [model] = expectSupported(6);
    model.spawning = false;
    reload();
    setTable(6, true);
    expect(pieces('BlockSquare')).toHaveLength(0);
    expect(model.isDestroyed()).toBe(false);
  });

  test('an old callback cannot remove the replacement support', () => {
    let model: FakeObject | undefined;
    for (let count = 2; count <= 16; count += 1) {
      setTable(count, false);
      [model] = expectSupported(count);
      model.spawning = false;
      model.loading_custom = true;
      expectSupported(count);
    }
    expectFinished(model!);
  });
});

function zones(kind = 'HandTrigger') {
  const objects = pieces(kind);
  const found = Object.fromEntries(objects.map((o) => [o.data.FogColor as string, o]));
  expect(objects, 'duplicate zones of one color').toHaveLength(Object.keys(found).length);
  return found;
}

function customHand(color: string) {
  return s.spawnObjectData({
    data: {
      Name: 'HandTrigger',
      FogColor: color,
      GMNotes: 'custom',
      Transform: { posX: 12, posY: 4, posZ: 11, rotY: 37, scaleX: 4, scaleY: 2, scaleZ: 3 },
    },
  }) as FakeObject;
}

/* Two rotated rectangles are separate if one of their four axes has a gap between the projections. */
function expectSeparate(first: FakeObject, second: FakeObject) {
  const edges = (zone: FakeObject) => {
    const angle = (zone.getRotation().y * Math.PI) / 180;
    const size = zone.getScale();
    const [c, n] = [Math.cos(angle), Math.sin(angle)];
    return [
      [c, -n, size.x / 2],
      [n, c, size.z / 2],
    ];
  };
  const [p, q] = [first.getPosition(), second.getPosition()];
  const all = [...edges(first), ...edges(second)];
  const apart = all.some(([x, z]) => {
    const extent = all.reduce((sum, [a, b, length]) => sum + Math.abs(x * a + z * b) * length, 0);
    return Math.abs(x * (p.x - q.x) + z * (p.z - q.z)) > extent;
  });
  expect(apart, `${first.data.FogColor} overlaps ${second.data.FogColor}`).toBe(true);
}

function expectChairs(colors: string[], hiddenZones = false) {
  const found = zones(hiddenZones ? 'FogOfWarTrigger' : 'HandTrigger');
  expect(new Set(Object.keys(found))).toEqual(new Set(colors));
  const count = colors.length;
  colors.forEach((color, i) => {
    const zone = found[color];
    const shift = hiddenZones ? zone.getScale().z / (2 * table().scale(count)) - 5.7 : 6.65;
    const chair = table().station(count, i + 1, 0, -shift);
    expect(zone.getGMNotes()).toBe(hiddenZones ? 'dz:private' : 'dz:hand');
    expect(zone.getPosition().x).toBeCloseTo(chair.x, 7);
    expect(zone.getPosition().z).toBeCloseTo(chair.z, 7);
    expect(zone.getRotation().y).toBeCloseTo((360 - (i * 360) / count) % 360, 7);
  });
  return Object.fromEntries(Object.entries(found).map(([color, o]) => [color, o.getGUID()]));
}

function expectScreenWidth(count: number) {
  const [model] = pieces('Custom_Model');
  const width = table().privateWidth(count) as number;
  expect(width).toBeGreaterThan(17);
  if (count <= 7) {
    expect(width).toBeCloseTo(20.3, 7);
  }
  const lines = Object.values(model.getVectorLines() ?? {}) as Data[];
  [-1, 1].forEach((side, i) => {
    const [x] = axes(lines[i].points[0]);
    expect(x).toBeCloseTo(side * (width / 2 - 0.58) * table().scale(count), 7);
  });
  return width;
}

function expectHandOverlap(count: number, hand: FakeObject, zone: FakeObject, width: number) {
  expect(hand.getRotation().y).toBe(zone.getRotation().y);
  const [size, span] = [hand.getScale(), zone.getScale()];
  const [center, pos] = [zone.getPosition(), hand.getPosition()];
  const [dx, dz] = [pos.x - center.x, pos.z - center.z];
  const angle = (zone.getRotation().y * Math.PI) / 180;
  const side = dx * Math.cos(angle) - dz * Math.sin(angle);
  const depth = dx * Math.sin(angle) + dz * Math.cos(angle);
  expect(Math.abs(side) + size.x / 2).toBeLessThan(span.x / 2);
  expect(Math.abs(pos.y - center.y) + size.y / 2).toBeLessThan(span.y / 2);
  const scale = table().scale(count);
  expect(side).toBeCloseTo(0, 7);
  expect(span.x).toBeCloseTo(width * scale, 7);
  expect(size.x).toBeCloseTo(Math.max(15, width - 2.9) * scale, 7);
  expect(pos.y - size.y / 2).toBeLessThan(0.513);
  expect(pos.y + size.y / 2).toBeLessThan(1.8);
  /* The centred spread overlaps this player's hidden zone at its rear rail. */
  expect((span.z + size.z) / 2 - Math.abs(depth)).toBeGreaterThan(0.5 * scale);
  expect(span.z).toBeGreaterThan(11.4 * scale);
  if (count <= 8) {
    expect(span.z).toBeCloseTo(12.6 * scale, 7);
  }
  expect(Math.hypot(center.x, center.z) - span.z / 2).toBeCloseTo(table().publicRadius(count), 7);
}

test.each(Array.from({ length: 15 }, (_, i) => i + 2))(
  'each hand overlaps only its own screen at %i seats',
  (count) => {
    const colors = setTable(count, false);
    table().privacy(colors);
    const [hands, fog] = [zones(), zones('FogOfWarTrigger')];
    const width = expectScreenWidth(count);
    for (const [color, zone] of Object.entries(fog)) {
      expectHandOverlap(count, hands[color], zone, width);
      for (const [other, neighbor] of Object.entries(fog)) {
        if (other !== color) {
          expectSeparate(fog[color], neighbor);
          expectSeparate(hands[color], neighbor);
          expectSeparate(hands[color], hands[other]);
        }
      }
    }
  }
);

const card = () => s.spawnObjectData({ data: { Name: 'CardCustom', Transform: {} } }) as FakeObject;

test('extend the stock fog without moving the shield or an occupied hand', () => {
  const colors = setTable(6, false);
  table().privacy(colors);
  const fog = zones('FogOfWarTrigger');
  const [hand, zone] = [zones().Red, fog.Red];
  const old = table().station(6, 2, 0, 0);
  zone.setPosition([old.x, 5.75, old.z]);
  zone.setScale([16, 10.48, 11.4]);
  const original = zone.getGUID();
  const centre = table().station(6, 2, 0, -6.35);
  hand.setPosition([centre.x, 5.25, centre.z]);
  hand.setScale([15, 7, 1.8]);
  const item = card();
  hand.cards = [item];
  for (let i = 0; i < 2; i += 1) {
    reload();
    setColors(colors, true);
    table().privacy(colors);
    s.flush(4);
    expect(zones('FogOfWarTrigger').Red.getGUID()).toBe(original);
    expect(zone.getScale().x).toBeCloseTo(20.3, 7);
    expect(zone.getScale().z).toBeCloseTo(12.6, 7);
    const p = zone.getPosition();
    expect(Math.hypot(p.x, p.z) - zone.getScale().z / 2).toBeCloseTo(table().publicRadius(6), 7);
    expect(hand.getPosition().y).toBe(5.25);
    expect(hand.cards[0].getGUID()).toBe(item.getGUID());
  }
  hand.cards = [];
  s.game.onObjectLeaveZone(hand, item);
  s.flush(4);
  expectChairs(colors);
  expect(hand.getPosition().y).toBeCloseTo(1.12, 7);
});

test('a loaded stock hand reaches resting cards without moving', () => {
  const colors = setTable(6, false);
  const hands = zones();
  const [red, white] = [hands.Red, hands.White];
  red.setScale([17.4, 1.17, 2.4]);
  white.setScale([16.7, 1.17, 2.4]);
  const shifted = Object.entries(hands)
    .filter(([color]) => color !== 'Red' && color !== 'White')
    .map(([, hand]) => hand)
    .slice(0, 2);
  shifted.forEach((hand, i) => {
    const p = hand.getPosition();
    hand.setPosition([p.x, [1.11, 1.13][i], p.z]);
    hand.setScale([17.4, 1.17, 2.4]);
    hand.cards = [card()];
  });
  const item = card();
  red.cards = [item];
  const origin = red.getPosition();
  for (let i = 0; i < 2; i += 1) {
    reload();
    setColors(colors, true);
    s.flush(4);
    const hand = zones().Red;
    expect(hand.getGUID()).toBe(red.getGUID());
    expect(hand.cards![0].getGUID()).toBe(item.getGUID());
    expect(hidden(item, 'dz:hand:' + hand.getGUID())).not.toContain('Red');
    const pos = hand.getPosition();
    expect([pos.x, pos.y, pos.z]).toEqual([origin.x, origin.y, origin.z]);
    const floor = pos.y - hand.getScale().y / 2;
    expect(floor).toBeGreaterThan(0.51);
    expect(floor).toBeLessThan(0.513);
    expect(white.getScale().y).toBeCloseTo(1.17, 7);
    for (const other of shifted) {
      expect(other.getScale().y).toBeCloseTo(1.17, 7);
    }
  }
});

test('widen the stock zones in place after the last card leaves', () => {
  const colors = setTable(6, false);
  table().privacy(colors);
  const [fog, hands] = [zones('FogOfWarTrigger'), zones()];
  for (const color of ['Red', 'White']) {
    fog[color].setScale([16, 10.48, 12.6]);
    hands[color].setScale([15, 1.17, 2.4]);
  }
  const red = hands.Red;
  const item = card();
  red.cards = [item];
  reload();
  setColors(colors, true);
  table().privacy(colors);
  s.flush(4);
  for (const color of ['Red', 'White']) {
    expect(fog[color].getScale().x).toBeCloseTo(20.3, 7);
  }
  expect(hands.White.getScale().x).toBeCloseTo(17.4, 7);
  expect(red.getScale().x).toBeCloseTo(15, 7);
  expect(red.cards[0].getGUID()).toBe(item.getGUID());
  red.cards = [];
  s.game.onObjectLeaveZone(red, item);
  s.flush(4);
  expect(red.getScale().x).toBeCloseTo(17.4, 7);
  expectChairs(colors);
});

test('leave a host-adjusted fog and hand untouched', () => {
  const colors = setTable(6, false);
  table().privacy(colors);
  const [zone, hand] = [zones('FogOfWarTrigger').White, zones().White];
  const radius = table().radius(6);
  zone.setPosition([0, 5.75, -radius]);
  zone.setScale([15, 10.48, 11.4]);
  const [oldTable] = pieces('Custom_Model');
  oldTable.setGMNotes('dz:table:3:6?v=previous');
  hand.setPosition([0.5, 5.25, -radius - 6.35]);
  hand.setScale([15, 7, 1.8]);
  reload();
  setColors(colors, true);
  table().privacy(colors);
  s.flush(4);
  expect(oldTable.isDestroyed()).toBe(true);
  expect(zone.getPosition().z).toBe(-radius);
  expect(zone.getScale().x).toBe(15);
  expect(hand.getPosition().x).toBe(0.5);
  expect(hand.getPosition().y).toBe(5.25);
});

test('an old occupied hand stays put and hides its contents on reload', () => {
  const colors = setTable(9, false);
  table().privacy(colors);
  let [hand, zone] = [zones().Red, zones('FogOfWarTrigger').Red];
  const original = [hand.getGUID(), zone.getGUID()];
  const item = card();
  hand.cards = [item];
  const old = table().station(9, 2, 0, -7.9);
  hand.setPosition([old.x, 5.25, old.z]);
  const scale = table().scale(9);
  hand.setScale([15 * scale, 7, scale]);
  for (let i = 0; i < 2; i += 1) {
    reload();
    setColors(colors, true);
    table().privacy(colors);
    s.flush(4);
    [hand, zone] = [zones().Red, zones('FogOfWarTrigger').Red];
    expect([hand.getGUID(), zone.getGUID()]).toEqual(original);
    expect(hand.cards![0].getGUID()).toBe(item.getGUID());
    expect([hand.getPosition().x, hand.getPosition().z]).toEqual([old.x, old.z]);
    expect(zone.getScale().z).toBeGreaterThan(11.4 * table().scale(9));
    const hiders = new Set(hidden(item, 'dz:hand:' + hand.getGUID()));
    expect(hiders.has('Red')).toBe(false);
    expect(hiders.size).toBe(17);
    for (const color of ['Grey', 'Black', 'White', 'Blue']) {
      expect(hiders.has(color)).toBe(true);
    }
  }
  hand.cards = [];
  s.game.onObjectLeaveZone(hand, item);
  s.flush(4);
  expect(Object.keys(item.hiders ?? {})).toEqual([]);
  expectChairs(colors);
});

test('a late hand registration does not hide a played card', () => {
  const colors = setTable(3, false);
  const hand = zones().White;
  const item = card();
  setColors(colors, true);
  hand.cards = [item];
  const registered = hand.getGUID;
  hand.getGUID = () => '';
  s.game.onObjectEnterZone(hand, item);
  hand.getGUID = registered;
  s.flush(4);
  expect(hidden(item, 'dz:hand:' + registered())).toContain('Red');
  hand.cards = [];
  s.game.onObjectLeaveZone(hand, item);
  expect(Object.keys(item.hiders ?? {})).toEqual([]);
});

test('a card transfer and play release only the source hand privacy', () => {
  setTable(3, false);
  const item = card();
  const hands = zones();
  item.attachInvisibleHider('other', true, ['White']);
  for (const color of ['White', 'Red']) {
    s.game.onObjectEnterZone(hands[color], item);
  }
  s.game.onObjectLeaveZone(hands.White, item);
  expect(item.hiders!['dz:hand:' + hands.White.getGUID()]).toBeUndefined();
  const hiders = hidden(item, 'dz:hand:' + hands.Red.getGUID());
  expect(hiders).not.toContain('Red');
  expect(hiders).toContain('White');
  s.game.onObjectLeaveZone(hands.Red, item);
  expect(Object.keys(item.hiders ?? {})).toEqual(['other']);
});

test('a swap and a new color keep the chairs through a reload', () => {
  setTable(3, false);
  const before = expectChairs(['White', 'Red', 'Orange']);
  const colors: PlayerSeatColor[] = ['Red', 'White', 'Pine'];
  for (let i = 0; i < 2; i += 1) {
    expect(table().prepareHands(colors, 'Mint')).toBe(true);
  }
  const temporary = zones();
  expect(new Set(Object.keys(temporary))).toEqual(new Set(['Red', 'White', 'Orange', 'Pine', 'Mint']));
  for (const first of Object.values(temporary)) {
    for (const second of Object.values(temporary)) {
      if (first !== second) {
        expectSeparate(first, second);
      }
    }
  }
  setColors(colors);
  const hands = expectChairs(colors);
  expect(hands.White).toBe(before.White);
  expect(hands.Red).toBe(before.Red);
  expect(hands.Pine).toBe(temporary.Pine.getGUID());
  expect(pieces('FogOfWarTrigger')).toHaveLength(0);
  table().privacy(colors);
  const screens = expectChairs(colors, true);
  zones().Pine.cards = [card()];
  reload();
  setColors(colors, true);
  table().privacy(colors);
  expect(expectChairs(colors)).toEqual(hands);
  expect(expectChairs(colors, true)).toEqual(screens);
  expect(zones().Pine.cards![0].type).toBe('Card');
});

test('a switch refuses to displace cards', () => {
  setTable(3, false);
  const before = expectChairs(['White', 'Red', 'Orange']);
  zones().Red.cards = [card()];
  expect(table().prepareHands(['Sky', 'Pink', 'Orange'], 'Blue')).toBe(false);
  expect(expectChairs(['White', 'Red', 'Orange'])).toEqual(before);
  const onlyOthers: PlayerSeatColor[] = ['Orange', 'Red', 'White'];
  expect(table().prepareHands(onlyOthers, 'Blue')).toBe(true);
  setColors(onlyOthers);
  expect(zones().Red.cards![0].type).toBe('Card');
  expectChairs(['Orange', 'Red', 'White']);
});

test('a partial switch keeps an occupied spare until it is vacated', () => {
  setTable(2, false);
  expect(table().prepareHands(['Mint', 'Sky'], 'Plum')).toBe(true);
  s.game.Player.Plum.seated = true;
  const actual: PlayerSeatColor[] = ['White', 'Sky'];
  setColors(actual);
  expect(new Set(Object.keys(zones()))).toEqual(new Set(['White', 'Sky', 'Plum']));
  table().privacy(actual);
  const hands = zones();
  expectSeparate(hands.White, hands.Sky);
  for (const color of ['White', 'Sky']) {
    expectSeparate(hands.Plum, hands[color]);
    expectSeparate(hands.Plum, zones('FogOfWarTrigger')[color]);
  }
  s.game.Player.Plum.seated = false;
  setColors(actual);
  expectChairs(['White', 'Sky']);
});

test('the last spare clears all fifteen occupied chairs', () => {
  const colors = setTable(15, false);
  for (const color of colors) {
    s.game.Player[color].seated = true;
  }
  expect(table().prepareHands(colors, 'Plum')).toBe(true);
  const spare = zones().Plum;
  /* Older saves left the spare on the first participating player's chair. */
  const first = zones().White.getPosition();
  spare.setPosition([first.x, first.y, first.z]);
  s.game.Player.Plum.seated = true;
  setColors(colors);
  table().privacy(colors);
  expect(spare.isDestroyed()).toBe(false);
  expect(Object.keys(zones())).toHaveLength(16);
  for (const kind of ['HandTrigger', 'FogOfWarTrigger']) {
    for (const [color, zone] of Object.entries(zones(kind))) {
      if (color !== 'Plum') {
        expectSeparate(spare, zone);
      }
    }
  }
});

test('move the tagged hand even when the native first hand is custom', () => {
  setTable(2, false);
  const managed = zones().Red;
  const custom = customHand('Red');
  custom.cards = [card()];
  s.game.Player.Red.seated = true;
  for (const [count, first] of [
    [9, true],
    [3, false],
  ] as const) {
    customFirst = first;
    setTable(count, false);
    expect(s.game.Player.Red.getHandCount()).toBe(2);
    expect(managed.isDestroyed()).toBe(false);
    const expected = table().station(count, 2, 0, -6.65);
    expect(managed.getPosition().x).toBeCloseTo(expected.x, 7);
    expect(managed.getPosition().z).toBeCloseTo(expected.z, 7);
    expect(managed.getRotation().y).toBeCloseTo(360 - 360 / count, 7);
    const width = Math.max(15, table().privateWidth(count) - 2.9);
    expect(managed.getScale().x).toBeCloseTo(width * table().scale(count), 7);
    expect([custom.getPosition().x, custom.getPosition().z]).toEqual([12, 11]);
    expect([custom.getRotation().y, custom.getScale().x]).toEqual([37, 4]);
    expect(custom.cards[0].type).toBe('Card');
  }
});

test('a custom source, destination or spare blocks a switch before spawning', () => {
  setTable(2, false);
  const custom = customHand('Mint');
  expect(table().prepareHands(['Sky', 'Mint'])).toBe(false);
  expect(table().prepareHands(['Sky', 'Red'], 'Mint')).toBe(false);
  expect(new Set(Object.keys(zones()))).toEqual(new Set(['White', 'Red', 'Mint']));
  customHand('Red');
  expect(table().prepareHands(['White', 'Sky'], 'Blue')).toBe(false);
  expect(pieces('HandTrigger')).toHaveLength(4);
  expect(custom.isDestroyed()).toBe(false);
});

test('all sixteen colors reversed', () => {
  const colors = [...setTable(16, false)].reverse();
  expect(table().prepareHands(colors)).toBe(true);
  setColors(colors);
  expectChairs(colors);
  table().privacy(colors);
  expectChairs(colors, true);
});
