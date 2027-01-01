/* Ported from test-tank-sorting.py: casualty placement and sorting in the Tanks. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createReserveTable } from './reserves';
import type { ReserveTable } from './reserves';

let t: ReserveTable;

beforeEach(() => {
  t = createReserveTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const tagged = (tag: string) => t.s.objects().filter((o) => o.getGMNotes() === tag);

function expectTankLayout(count: number, troops: number, leaders: number) {
  const nearest = t.fillTanks(count, troops, leaders);
  const [inner, outer, halfAngle] = t.tankBounds() as [number, number, number];
  expect(inner).toBeGreaterThan(16.5 + 1.3);
  expect(outer).toBeLessThan(nearest);
  const discs: [number, number, number][] = [];
  for (const o of t.s.objects()) {
    if (o.type !== 'Custom_Tile') {
      continue;
    }
    const [p, radius] = [o.getPosition(), o.getScale().x as number];
    const distance = Math.hypot(p.x, p.z);
    expect(distance - radius).toBeGreaterThan(inner + 0.12);
    expect(distance + radius).toBeLessThan(outer - 0.12);
    expect(Math.abs(Math.atan2(p.x, -p.z)) + Math.asin(radius / distance)).toBeLessThan(halfAngle);
    for (const [x, z, other] of discs) {
      expect(Math.hypot(x - p.x, z - p.z)).toBeGreaterThan(radius + other);
    }
    discs.push([p.x, p.z, radius]);
  }
  expect(discs).toHaveLength(count * (troops + leaders));
}

test.each(Array.from({ length: 15 }, (_, i) => i + 2))(
  'the Tanks fit between board crests and player stations on a table of %i',
  (count) => {
    for (const [troops, leaders] of [
      [1, 0],
      [2, 5],
      [5, 8],
    ] as const) {
      expectTankLayout(count, troops, leaders);
    }
  }
);

test.each([false, true])('a reload moves the old front row once (covered %s)', (covered) => {
  t.fillTanks(6, 1, 1);
  const label = t.g.spawnObjectData({ data: { Name: 'BlockSquare', GMNotes: 'dz:tanks:label' } }) as FakeObject;
  label.setPosition([0, 0.55, -20.4]);
  const troop = find('dz:troop:1:1');
  troop.setPosition([0, 0.6, -17.9]);
  t.reloadTanks(covered);
  if (covered) {
    t.reloadTanks(true);
    expect(label.getPosition().y).toBeLessThan(-3);
    expect(troop.getPosition().z).toBe(-17.9);
    t.revealTanks();
  }
  expect(label.isDestroyed()).toBe(true);
  const p = troop.getPosition();
  expect(Math.hypot(p.x, p.z) - troop.getScale().x).toBeGreaterThan(18);
  troop.setPosition([0, 0.6, -17.9]);
  t.reloadTanks();
  expect(troop.getPosition().z).toBe(-17.9);
});

function expectLeaderRows(n: number, radii: Set<number>) {
  const rows: Record<number, number> = {};
  const arcRows: Record<number, number> = {};
  const round = (v: number) => Math.round(v * 1e5) / 1e5;
  for (const leader of tagged('dz:leader:1')) {
    const p = leader.getPosition();
    const r = round(Math.hypot(p.x, p.z));
    const z = round(-p.z);
    rows[z] = (rows[z] ?? 0) + 1;
    arcRows[r] = (arcRows[r] ?? 0) + 1;
    if (n <= 6) {
      radii.add(round(leader.getScale().x));
    }
  }
  const expected = Array.from({ length: Math.ceil(n / 3) }, (_, i) => Math.min(3, n - 3 * i));
  const layouts = [rows, arcRows].map((layout) =>
    Object.keys(layout)
      .map(Number)
      .sort((a, b) => a - b)
      .map((k) => layout[k])
  );
  expect(layouts).toContainEqual(expected);
}

test('leaders wrap at three and keep a common size through six', () => {
  for (const seats of [2, 6, 16]) {
    const radii = new Set<number>();
    for (let n = 1; n <= 8; n += 1) {
      t.fillTanks(seats, 1, n);
      expectLeaderRows(n, radii);
    }
    expect(radii.size).toBe(1);
  }
});

test('troops center on the symbol with leaders directly below', () => {
  for (const seats of [2, 6, 16]) {
    t.fillTanks(seats, 1, 0);
    for (let seat = 1; seat <= seats; seat += 1) {
      const mark = find(`dz:tanks:${seat}`).getPosition();
      const troop = find(`dz:troop:${seat}:1`).getPosition();
      expect(troop.x).toBeCloseTo(mark.x, 7);
      expect(troop.z).toBeCloseTo(mark.z, 7);
    }
  }
  t.fillTanks(6, 1, 3);
  for (let seat = 1; seat <= 6; seat += 1) {
    const mark = find(`dz:tanks:${seat}`).getPosition();
    const troop = find(`dz:troop:${seat}:1`).getPosition();
    const portraits = tagged(`dz:leader:${seat}`).map((o) => o.getPosition() as Data);
    expect(troop.x).toBeCloseTo(mark.x, 7);
    expect(portraits.reduce((sum, p) => sum + p.x, 0) / 3).toBeCloseTo(mark.x, 7);
    expect(portraits.every((p) => p.z < mark.z && mark.z < troop.z)).toBe(true);
  }
});

test('reloaded Tanks align both faces to board north', () => {
  t.fillTanks(6, 1, 1);
  const troop = find('dz:troop:2:1');
  const leader = find('dz:leader:3');
  const marker = find('dz:tanks:2');
  const oldYaw = marker.getRotation().y;
  troop.setRotation([0, 45, 0]);
  leader.setRotation([0, 315, 180]);
  t.reloadTanks();
  expect([troop.getRotation().y, leader.getRotation().y]).toEqual([180, 180]);
  expect(leader.is_face_down).toBe(true);
  expect(troop.is_face_down).toBeFalsy();
  expect(marker.getRotation().y).toBe(oldYaw);
});

test('the Tanks merge matching faces after a reload mid-sort', () => {
  t.fillTanks(16, 0, 0);
  const marker = find('dz:tanks:7');
  t.g.Time = { time: 1 };
  const casualties = [3, 1, 2, 4].map((n) => t.casualty('dz:troop:1:1', n));
  casualties.at(-1)!.setRotation([0, 0, 180]);
  const other = t.casualty('dz:troop:2:1', 2);
  for (const piece of [...casualties, other]) {
    t.s.dropOn(piece, marker, 'White', 0);
  }
  t.s.flush(2);
  expect(casualties.every((o) => o.getLock())).toBe(true);
  t.resumeTanks();
  const quantities = () =>
    tagged('dz:troop:1:1')
      .map((o) => o.getQuantity() as number)
      .sort((a, b) => a - b);
  expect(quantities()).toEqual([4, 6]);
  expect(other.getQuantity()).toBe(2);
  t.s.flip(casualties.at(-1)!);
  expect(quantities()).toEqual([10]);
  expect(find('dz:troop:1:1').getLock()).toBeFalsy();
});

test('a native flip resorts only after the face settles', () => {
  t.fillTanks(6, 0, 0);
  const [first, second] = [t.casualty('dz:troop:1:1', 3), t.casualty('dz:troop:1:1', 4)];
  second.setRotation([0, 0, 180]);
  t.reloadTanks();
  second.resting = false;
  t.g.onObjectRotate(second, 0, 0, 'White', 0, 180);
  t.s.flush(4);
  second.setRotation([0, 0, 0]);
  t.s.flush(20);
  expect([first.getQuantity(), second.getQuantity()]).toEqual([3, 4]);
  second.resting = true;
  t.s.flush();
  expect(find('dz:troop:1:1').getQuantity()).toBe(7);
});

test('a drop during a flip does not merge with the old face', () => {
  t.fillTanks(6, 0, 0);
  const [first, second] = [t.casualty('dz:troop:1:1', 3), t.casualty('dz:troop:1:1', 4)];
  t.g.onObjectRotate(second, 0, 180, 'White', 0, 0);
  t.s.dropOn(first, find('dz:tanks:1'), 'White', 8);
  expect(first.isDestroyed()).toBe(false);
  second.setRotation([0, 0, 180]);
  t.s.flush();
  expect([first.getQuantity(), second.getQuantity()]).toEqual([3, 4]);
  expect(first.getPosition().x).not.toBe(second.getPosition().x);
});

test('sorting by hand, and legacy untyped casualties', () => {
  t.fillTanks(6, 0, 0);
  t.manualTanks(true);
  const first = t.casualty('dz:troop:3', 3);
  const second = t.casualty('dz:troop:3', 2);
  t.s.dropOn(second, find('dz:tanks:4'));
  expect(first.getPosition().z).toBe(-19);
  expect([first.getQuantity(), second.getQuantity()]).toEqual([3, 2]);
  t.manualTanks(false);
  expect(find('dz:troop:3').getQuantity()).toBe(5);
});

test('a native stack replacement stops after the last merge', () => {
  t.fillTanks(6, 0, 0);
  /* TTS can replace both handles when it stacks two loose tiles. */
  let merges = 0;
  const spawnPile = (n: number): FakeObject => {
    const pile = t.casualty('dz:troop:3:1', n);
    t.g.onObjectSpawn(pile);
    pile.putObject = (other: FakeObject) => {
      const total = n + Math.max(1, other.getQuantity());
      const position = pile.getPosition();
      pile.destruct();
      other.destruct();
      const merged = spawnPile(total);
      merged.setPosition([position.x, position.y, position.z]);
      merges += 1;
      return merged;
    };
    return pile;
  };
  for (let i = 1; i <= 5; i += 1) {
    spawnPile(i);
  }
  const scan = t.g.getObjects;
  let scans = 0;
  t.g.getObjects = () => {
    scans += 1;
    if (scans >= 20) {
      throw new Error('The tank layout is still running.');
    }
    return scan();
  };
  t.s.flush();
  expect(merges).toBe(4);
  expect(find('dz:troop:3:1').getQuantity()).toBe(15);
});

test('a blocked position does not repeat the sort forever', () => {
  t.fillTanks(6, 0, 0);
  const piece = t.casualty('dz:troop:3:1', 1);
  const place = piece.setPosition;
  let attempts = 0;
  piece.setPosition = (p: Data) => {
    attempts += 1;
    if (attempts > 3) {
      throw new Error('The sort should pause until the obstruction clears.');
    }
    place([0, Array.isArray(p) ? p[1] : p.y, -19]);
  };
  t.g.onObjectSpawn(piece);
  t.s.flush();
  piece.setPosition = place;
  t.g.onObjectDrop('White', piece);
  t.s.flush();
  expect(find('dz:troop:3:1').getPosition().x).not.toBe(0);
});

test('the Tanks ignore held, locked, private, unknown and mixed pieces', () => {
  t.plates({ count: 6, seat: 1, kinds: 1, amount: 17 });
  const marker = t.revival();
  const [held, locked, hidden, card, mixed] = [0, 1, 2, 3, 4].map(() => t.casualty('dz:troop:1:1', 2)) as FakeObject[];
  held!.held_by_color = 'White';
  locked!.setLock(true);
  hidden!.zones = [t.reserve('dz:private')];
  card!.type = 'Card';
  mixed!.data.ContainedObjects = [{ GMNotes: 'dz:troop:1:2' }];
  const pieces = [
    held!,
    locked!,
    hidden!,
    card!,
    mixed!,
    t.casualty('dz:troop:1:9', 1),
    t.casualty('dz:troop:2:1', 1),
    t.casualty('dz:spice', 1),
  ];
  for (const piece of pieces) {
    t.s.dropOn(piece, marker, 'White', 0);
  }
  t.s.flush();
  expect(t.freeRevival(2)[1]).toContain('no troops');
  for (const piece of pieces) {
    expect(piece.isDestroyed()).toBe(false);
    expect(piece.getPosition().z).toBe(marker.getPosition().z);
    expect(piece.getScale().x).toBe(0.5);
  }
});

test('a pick up restores the original portrait and closes the gap', () => {
  t.fillTanks(16, 1, 2);
  t.reloadTanks();
  const [a, b] = tagged('dz:leader:3') as [FakeObject, FakeObject];
  const [width, x] = [b.getScale().x, b.getPosition().x];
  a.held_by_color = 'White';
  t.g.onObjectPickUp('White', a);
  t.s.flush();
  expect(a.getScale().x).toBeCloseTo(0.9, 7);
  expect(b.getScale().x).toBe(width);
  expect(b.getPosition().x).not.toBe(x);
  t.g.onObjectPickUp('White', b);
  expect(b.getScale().x).toBeCloseTo(0.9, 7);
});

test.each(['destroy', 'container'])('removing a leader without a pick up closes the gap (%s)', (mode) => {
  t.fillTanks(16, 1, 2);
  const [a, b] = tagged('dz:leader:3') as [FakeObject, FakeObject];
  const [width, x] = [b.getScale().x, b.getPosition().x];
  if (mode === 'destroy') {
    a.destruct();
  } else {
    const bag = t.reserve('leaders');
    t.g.onObjectEnterContainer(bag, a);
    bag.putObject(a);
  }
  t.s.flush();
  expect(b.getScale().x).toBe(width);
  expect(b.getPosition().x).not.toBe(x);
});
