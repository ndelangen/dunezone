/* Ported from test-strike.py: the two halves of the public battle pointer. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { axes } from './fakeTable';
import type { Data, FakeObject } from './fakeTable';
import { createTestSession, staticUrl } from './session';
import type { TestSession } from './session';

type Point = [number, number, number];

let s: TestSession;
let strike: Data;

beforeEach(() => {
  s = createTestSession(undefined, { host: false });
  s.game.Time = {
    get time() {
      return s.now() / 60;
    },
  };
  /* The shared table models flat tokens. A pointer also pitches and rolls, and its imported colliders
   * must be off before it leaves the loading area. */
  const spawn = s.game.spawnObjectData;
  s.game.spawnObjectData = (params: Data) => {
    const o = spawn(params) as FakeObject;
    if (o.getGMNotes() !== 'dz:battle:pointer') {
      return o;
    }
    const t = o.data.Transform;
    if (!(t.posY < 0)) {
      throw new Error('pointer spawned above the table');
    }
    const collider = () => {
      const c: Data = { enabled: true };
      c.set = (key: string, value: unknown) => {
        if (key === 'enabled' && value === false && c.enabled && !(t.posY < 0)) {
          throw new Error('pointer was already above the table when collisions were disabled');
        }
        c[key] = value;
      };
      return c;
    };
    o.colliders = [collider(), collider()];
    o.getComponentsInChildren = (kind: string) => {
      if (kind !== 'Collider') {
        throw new Error(`Unexpected component ${kind}`);
      }
      return o.colliders;
    };
    o.setPosition = (v: Data) => {
      const [x, y, z] = axes(v);
      if (y >= 0) {
        if (o.loading_custom || o.spawning) {
          throw new Error('pointer moved before its mesh loaded');
        }
        if ((o.colliders as Data[]).some((c) => c.enabled)) {
          throw new Error('pointer moved with a live collider');
        }
      }
      [t.posX, t.posY, t.posZ] = [x, y, z];
    };
    o.setRotation = (v: Data) => {
      [t.rotX, t.rotY, t.rotZ] = axes(v);
    };
    o.getRotation = () => ({ x: t.rotX, y: t.rotY, z: t.rotZ });
    o.setPositionSmooth = o.setPosition;
    o.setRotationSmooth = o.setRotation;
    return o;
  };
  strike = fresh();
});

afterEach(() => {
  s.uninstall();
});

function fresh() {
  s.start();
  return s.modules().Strike;
}

const dist = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/* After TTS mirrors OBJ X, Unity scales, rotates about Z, X, Y, then translates. */
function worldVertices(piece: FakeObject, side: number): Point[] {
  const t = piece.data.Transform;
  const [rx, ry, rz] = [t.rotX, t.rotY, t.rotZ].map(radians);
  return (
    [
      [0, 0, 0],
      [0, 0, 1],
      [side, 0, 0],
    ] as Point[]
  ).map(([x0, y0, z0]) => {
    let [x, y, z] = [x0 * t.scaleX, y0 * t.scaleY, z0 * t.scaleZ];
    [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
    [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
    [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), z * Math.cos(ry) - x * Math.sin(ry)];
    return [x + t.posX, y + t.posY, z + t.posZ];
  });
}

function battle(x: number, z: number, above: boolean): Data {
  return {
    point: { x, y: 0.679, z },
    center: { x: 2.3, y: 0.93, z: above ? 6.2 : -6.2 },
    above,
    stage: 'preparing',
  };
}

function pieces() {
  const parts = s.objects().filter((o) => o.getGMNotes() === 'dz:battle:pointer');
  expect(parts).toHaveLength(2);
  const byMesh = new Map(parts.map((obj) => [obj.data.CustomMesh.MeshURL as string, obj]));
  const meshes = ['left', 'right'].map((side) => staticUrl(`/obj/battle/pointer-${side}.obj`));
  expect(new Set(byMesh.keys())).toEqual(new Set(meshes));
  for (const obj of parts) {
    expect(obj.getLock()).toBeTruthy();
    expect(obj.interactable).toBe(false);
    expect(obj.data.DragSelectable).toBe(false);
    expect(obj.data.Hands).toBe(false);
  }
  return meshes.map((mesh) => byMesh.get(mesh)!);
}

const ids = () => pieces().map((o) => o.getGUID());

function corners(): Point[] {
  const [left, right] = pieces();
  for (const obj of [left, right]) {
    for (const collider of obj.colliders as Data[]) {
      expect(collider.enabled).toBe(false);
    }
  }
  const [foot, ...a] = worldVertices(left, -1);
  const [other, ...b] = worldVertices(right, 1);
  expect(dist(foot, other)).toBeLessThan(1e-6);
  const pairs = [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ];
  const [i, j] = pairs.reduce((best, pair) =>
    dist(a[pair[0]], b[pair[1]]) < dist(a[best[0]], b[best[1]]) ? pair : best
  );
  const [apex, start, end] = [a[i], a[1 - i], b[1 - j]];
  expect(dist(apex, b[j])).toBeLessThan(1e-6);
  /* Both right angles lie at the same point on the longest side. */
  const length = dist(start, end);
  expect(length + 1e-6).toBeGreaterThanOrEqual(Math.max(dist(start, apex), dist(end, apex)));
  expect(dist(start, foot) + dist(foot, end)).toBeCloseTo(length, 6);
  const dot = apex.reduce((sum, x, k) => sum + (x - foot[k]) * (end[k] - start[k]), 0);
  expect(dot).toBeCloseTo(0, 6);
  return [start, end, apex];
}

function permutations<T>(items: T[]): T[][] {
  if (items.length <= 1) {
    return [items];
  }
  return items.flatMap((item, i) =>
    permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [item, ...rest])
  );
}

function expectShape(b: Data, reach = 1) {
  const cx = b.center.x;
  const cz = b.center.z + (b.above ? -3.576 : 2.688);
  const p = b.point;
  const expected: Point[] = [
    [cx - 0.96, 1.55, cz],
    [cx + 0.96, 1.55, cz],
    [cx + (p.x - cx) * reach, 1.55 - 0.84 * reach, cz + (p.z - cz) * reach],
  ];
  const actual = corners();
  const mismatch = Math.min(
    ...permutations(actual).map((order) => Math.max(...order.map((v, k) => dist(v, expected[k]))))
  );
  expect(mismatch, JSON.stringify({ actual, expected })).toBeLessThan(1e-6);
}

test('exact corners and altitude for either side and off-axis targets', () => {
  for (const above of [true, false]) {
    for (const x of [-10, 2.3, 10]) {
      const b = battle(x, above ? -8 : 8, above);
      strike.show(b);
      s.flush();
      expectShape(b);
    }
  }
});

test('a short pointer splits the capsule edge', () => {
  for (const delta of [-0.9, 0, 0.9]) {
    const b = battle(2.3 + delta, 6.2 - 3.576 - 0.02, true);
    strike.show(b);
    s.flush();
    expectShape(b);
  }
});

test('a delayed extension and the same meshes through the reveal', () => {
  const b = battle(2.3, 0, true);
  strike.show(b);
  /* At 60 fps the 140 ms delay ends at frame 8.4. The next 12 frames extend the tip, with the cubic
   * ease-out 7/8 of the way there at six. */
  s.flush(8);
  expect(pieces().every((o) => o.getPosition().y < 0)).toBe(true);
  s.flush(7);
  expectShape(b, 7 / 8);
  s.flush(6);
  expectShape(b);
  const before = ids();
  for (const stage of ['countdown', 'opening', 'revealed']) {
    b.stage = stage;
    strike.show(b);
    expect(ids()).toEqual(before);
    expectShape(b);
  }
});

test('a reposition keeps the tip fixed and pivots through the drop', () => {
  const b = battle(-2, 0.5, false);
  strike.show(b);
  s.flush();
  const before = ids();
  for (const above of [true, false]) {
    b.above = above;
    b.center = { x: above ? -5.4 : 2.3, z: above ? 6.2 : -6.2 };
    strike.show(b);
    for (let frame = 1; frame < 14; frame += 1) {
      s.flush(1);
      expect(ids()).toEqual(before);
      const [tip, a, c] = [...corners()].sort((u, v) => u[1] - v[1]);
      expect(dist(tip, [b.point.x, 0.71, b.point.z])).toBeLessThan(1e-6);
      expect(a[1]).toBeCloseTo(1.55, 7);
      expect(c[1]).toBeCloseTo(1.55, 7);
      expect(a[2]).toBeCloseTo(c[2], 7);
      expect(Math.abs(a[0] - c[0])).toBeCloseTo(1.92, 7);
      if (frame === 6) {
        expect((a[0] + c[0]) / 2).toBeCloseTo(b.point.x, 7);
        expect(a[2]).toBeCloseTo(b.point.z, 7);
      }
    }
    expectShape(b);
  }
});

test('an uncached import stays below the board until its colliders can be disabled', () => {
  const b = battle(1, 7, false);
  strike.show(b);
  const delayed = pieces()[1];
  delayed.loading_custom = true;
  s.flush(30);
  expect(pieces().every((o) => o.getPosition().y < 0)).toBe(true);
  delayed.loading_custom = false;
  s.flush();
  expectShape(b);
});

test('a move before the spawn finishes uses the most recent placement', () => {
  const b = battle(2, 0, false);
  strike.show(b);
  const before = ids();
  const delayed = pieces()[0];
  delayed.spawning = true;
  s.flush(15);
  b.above = true;
  b.center = { x: 2.3, z: 6.2 };
  strike.show(b);
  s.flush(15);
  expect(pieces().every((o) => o.getPosition().y < 0)).toBe(true);
  delayed.spawning = false;
  s.flush();
  expect(ids()).toEqual(before);
  expectShape(b);
});

test('a reload and a cancel mid-animation leave no duplicates', () => {
  const rail = s.spawnObjectData({ data: { GMNotes: 'dz:battle:tray' } }) as FakeObject;
  const b = battle(3, 0.1, false);
  strike.show(b);
  s.flush(10);
  s.discardCallbacks();
  strike = fresh();
  strike.show(b);
  s.flush();
  expectShape(b);
  strike.show(battle(2, 0, true));
  strike.clear();
  s.flush();
  expect(s.objects()).toHaveLength(1);
  expect(rail.isDestroyed()).toBe(false);
});
