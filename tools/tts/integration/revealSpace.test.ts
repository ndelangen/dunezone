/* Ported from test-revealspace.py: where the physical cards land when the wheels reveal both plans. */
import { afterEach, describe, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { createWheelPair, frozenPiece } from './wheelPair';
import type { WheelPair } from './wheelPair';
import { createWheelTable, editable } from './wheels';
import type { WheelTable } from './wheels';

type Shape = readonly [kind: string, width: number, depth: number];
type Point = { x: number; y: number; z: number };

const TILE: Shape = ['Custom_Tile', 1, 1];
const CARD: Shape = ['CardCustom', 2.1, 3.2];
const STACK: Shape = ['Stack', 1, 1];

let table: WheelTable | undefined;

afterEach(() => {
  table?.s.uninstall();
  table = undefined;
});

const at = (x: number, y: number, z: number) => ({ x, y, z });

function obstacle(t: WheelTable, tag: string, [x, y, z]: readonly number[], [kind, width, depth]: Shape = TILE) {
  const piece = t.spawn({ Name: kind, GMNotes: tag, Locked: true, Transform: { posX: x, posY: y, posZ: z } });
  const center = { ...piece.getPosition() };
  piece.getBounds = () => ({ center, size: { x: width, z: depth } });
  return piece;
}

function pairs<T>(items: T[]) {
  return items.flatMap((a, i) => items.slice(i + 1).map((b) => [a, b] as const));
}

describe('a single table', () => {
  let t: WheelTable;
  let centers: [number, number, number][];
  let cards: string[];

  const start = () => {
    t = table = createWheelTable();
    centers = [];
    cards = [];
  };

  function prepare(owner: string, [x, z]: readonly number[], count: number, scale = 0.907) {
    const dial = owner === 'White' ? t.w : t.r;
    const tr = dial.data.Transform;
    Object.assign(tr, { posX: x, posZ: z, rotY: 0, scaleX: scale, scaleY: scale, scaleZ: scale });
    centers.push([x!, z!, 2.25 * scale]);
    const plan = t.play().plans[owner] as Data[];
    for (const entry of plan) {
      if (entry.kind === 'card') {
        (t.g.getObjectFromGUID(entry.guid) as FakeObject).destruct();
      }
    }
    plan.splice(1, 1);
    t.addPiece(owner, 'spice', 'dz:spice');
    for (let i = 0; i < count; i += 1) {
      const name = `${owner} ${i}`;
      cards.push(name);
      t.addPiece(owner, 'card', name);
    }
    return dial;
  }

  function reveal(reload = false) {
    if (centers.length === 1) {
      t.r.setPosition(at(15, 1, 0));
    }
    expect(t.flipWheel(t.w, 'White')).toBe(true);
    if (centers.length === 2) {
      expect(t.flipWheel(t.r, 'Red')).toBe(true);
    }
    if (reload) {
      t.s.flush(15);
      t.reload();
    }
    t.s.flush();
  }

  function expectLayout() {
    const placed: [number, number, number][] = [];
    for (const name of cards) {
      const card = t.s.find(name);
      const [p, rotation] = [card.getPosition(), card.getRotation()];
      expect(rotation.z, name).toBe(0);
      expect(Math.hypot(p.x, p.z) + Math.hypot(1.06, 1.625), name).toBeLessThanOrEqual(t.publicRadius() + 1e-5);
      const a = (rotation.y * Math.PI) / 180;
      placed.push([p.x, p.z, a]);
      for (const [x, z, radius] of centers) {
        /* The closest point on the card must be outside either wheel. */
        const u = Math.abs((p.x - x) * Math.cos(a) - (p.z - z) * Math.sin(a));
        const v = Math.abs((p.x - x) * Math.sin(a) + (p.z - z) * Math.cos(a));
        expect(Math.hypot(Math.max(0, u - 1.06), Math.max(0, v - 1.625)) + 0.0001, name).toBeGreaterThanOrEqual(radius);
      }
    }
    for (const [[x, z, a], [ox, oz, b]] of pairs(placed)) {
      expect(Math.sin(a - b)).toBeCloseTo(0, 7);
      const u = Math.abs((x - ox) * Math.cos(a) - (z - oz) * Math.sin(a));
      const v = Math.abs((x - ox) * Math.sin(a) + (z - oz) * Math.cos(a));
      expect(u >= 2.1199 || v >= 3.2499, `${x} ${z} ${ox} ${oz}`).toBe(true);
    }
    return placed;
  }

  test('a tangent pair keeps both cards clear after a reload', () => {
    start();
    const edge = t.publicRadius() - 2.25 * 0.907 - 0.01;
    prepare('White', [0, edge], 2);
    prepare('Red', [0, edge - 4.1], 2);
    reveal(true);
    const placed = expectLayout();
    for (const [first, second] of [placed.slice(0, 2), placed.slice(2)]) {
      expect(Math.abs(first![1] - second![1])).toBeCloseTo(2.12, 7);
    }
  });

  test('rotated compact wheels near the boundary', () => {
    start();
    const angle = (37 * Math.PI) / 180;
    const edge = t.publicRadius() - 2.25 * 0.714 - 0.01;
    for (const [owner, radius, count] of [
      ['White', edge, 5],
      ['Red', edge - 3.25, 4],
    ] as const) {
      const dial = prepare(owner, [radius * Math.sin(angle), radius * Math.cos(angle)], count, 0.714);
      dial.data.Transform.rotY = 118;
    }
    reveal();
    expectLayout();
  });

  test('an ordinary single wheel keeps its rows in front', () => {
    start();
    /* A manually placed wheel may already sit on loose pieces. */
    obstacle(t, 'dz:troop:1:1', [0, 0.8, 0]);
    for (const tag of ['dz:terrain:1', 'dz:map', 'dz:letters:1', 'dz:table:6', 'dz:storm']) {
      obstacle(t, tag, [0, 0.8, 0], ['Custom_Tile', 60, 60]);
    }
    obstacle(t, 'dz:parked:order:1', [0, -2, 4], ['Custom_Tile', 5, 5]);
    t.w.type = 'Custom_Model';
    t.w.getBounds = () => {
      throw new Error('A wheel must not block its own cards');
    };
    prepare('White', [0, 0], 3, 1);
    reveal();
    const placed = expectLayout();
    const expected = [
      [-1.06, 3.97],
      [1.06, 3.97],
      [0, 7.22],
    ];
    placed.forEach(([x, z], i) => {
      expect(x).toBeCloseTo(expected[i]![0]!, 7);
      expect(z).toBeCloseTo(expected[i]![1]!, 7);
    });
  });

  test('an existing card and a locked stack block extra rows', () => {
    start();
    prepare('White', [0, 0], 3, 1);
    const card = obstacle(t, '', [1.8, 0.8, 7.42], CARD);
    /* Use the collider center and extents, even when the origin is elsewhere. */
    card.setPosition(at(8, 1, 7.42));
    const stack = obstacle(t, 'dz:troop:2:1', [0, 0.8, -3.97], STACK);
    reveal();
    const [first, second, last] = expectLayout();
    expect(first![1]).toBeCloseTo(3.97, 7);
    expect(second![1]).toBeCloseTo(3.97, 7);
    expect(Math.abs(last![1] - 7.42)).toBeGreaterThan(3.2);
    expect(Math.abs(last![1] + 3.97)).toBeGreaterThan(2);
    expect(stack.getPosition().z).toBe(-3.97);
    expect(stack.getLock()).toBe(true);
  });

  test('the destination of a card still moving is reserved', () => {
    start();
    prepare('White', [0, 0], 1, 1);
    const card = obstacle(t, 'dz:treachery', [11, 0.8, 0], CARD);
    card.getPositionSmooth = () => ({ x: 0, y: 0.8, z: 3.97 });
    reveal(true);
    const placed = expectLayout();
    expect(placed).toHaveLength(1);
    expect(Math.abs(placed[0]![1] - 3.97)).toBeGreaterThan(3.2);
  });

  test('an impossible spread keeps all pieces private', () => {
    start();
    prepare('White', [-2.6, 0], 2);
    prepare('Red', [2.6, 0], 500);
    reveal();
    for (const [owner, count] of [
      ['White', 4],
      ['Red', 502],
    ] as const) {
      const plan = t.play().plans[owner] as Data[];
      expect(plan).toHaveLength(count);
      for (const entry of plan) {
        const item = t.g.getObjectFromGUID(entry.guid) as FakeObject;
        expect(editable(item)).toBe(true);
        expect((item.zones as FakeObject[])[0]!.data.FogColor).toBe(owner);
      }
      expect(t.play().wheels[owner]?.revealed).toBeFalsy();
    }
  });
});

describe('a battle reveal', () => {
  let t: WheelPair;
  let spot: Data;

  function fillPlan(owner: string, cards: number, leaders: number) {
    const [seat, dial] = owner === 'White' ? [1, t.w] : [2, t.r];
    for (let i = 2; i <= leaders; i += 1) {
      t.s.dropOn(t.physical(owner, 'leader', `dz:leader:${seat}`, seat), dial, owner);
    }
    const names = [owner + ' card'];
    for (let index = 2; index <= cards; index += 1) {
      names.push(`${owner} card ${index}`);
      t.s.dropOn(t.physical(owner, 'card', names.at(-1)!, seat), dial, owner);
    }
    return names;
  }

  function expectFrozenPlan(owner: string, count: number) {
    const plan = t.play().plans[owner] as Data[];
    expect(plan).toHaveLength(count);
    for (const entry of plan) {
      expect(frozenPiece(t.g.getObjectFromGUID(entry.guid) as FakeObject)).toBe(true);
    }
  }

  function launch({ legacy = false, cards = 1, leaders = 1 } = {}) {
    table?.s.uninstall();
    t = createWheelPair();
    table = t;
    const [x, y] = legacy ? [2.6, 0.93] : [3.312, 1.76];
    Object.assign(t.left, { x: -x, y });
    Object.assign(t.right, { x, y });
    const names = [...fillPlan('White', cards, leaders), ...fillPlan('Red', cards, leaders)];
    t.play().battle.center = { x: 0, z: t.left.z };
    t.ready();
    expect(t.launch()).toBe(true);
    t.s.flush(8);
    expect(t.w.getPosition().z).toBe(t.whiteHome.z);
    expect(t.r.getPosition().x).toBe(t.redHome.x);
    expect((t.w.xml as string).includes('SEALED') && (t.r.xml as string).includes('SEALED')).toBe(true);
    for (const owner of ['White', 'Red']) {
      expectFrozenPlan(owner, cards + leaders);
    }
    spot = t.play().wheels.White.opening;
    return names;
  }

  function expectRevealedCard(card: FakeObject, fanned: boolean) {
    if (fanned) {
      expect(card.getPosition().y).toBeGreaterThan(1.45);
      expect(card.getScale().x).toBeLessThan(1);
      expect(card.getLock()).toBeFalsy();
      expect(card.use_gravity).toBe(false);
    } else {
      expect(card.getScale().x).toBeCloseTo(1, 7);
    }
  }

  function settle(names: string[], fanned: boolean) {
    t.s.flush();
    const cards = names.map((name) => t.s.find(name));
    for (const card of cards) {
      expectRevealedCard(card, fanned);
    }
    t.Wheel().settleBattle(playState(t.play()));
    t.s.flush();
    for (const card of cards) {
      expect(card.getLock()).toBeFalsy();
      expect(card.getScale().x).toBeCloseTo(1, 7);
      expect(card.getScale().z).toBeCloseTo(1, 7);
      if (fanned) {
        expect(card.use_gravity).toBe(true);
      }
    }
    return cards.map((card) => ({ ...card.getPosition() }) as Point);
  }

  test('two card fans restore full rows after a reload', () => {
    const names = launch({ cards: 2 });
    t.s.flush(2);
    const dials = t.stations();
    [t.left, t.right].forEach((target, i) => {
      expect(dials[i]!.getPosition().x).toBeCloseTo(target.x, 7);
      expect(dials[i]!.getPosition().z).toBeCloseTo(target.z, 7);
    });
    for (const name of names) {
      t.s.find(name).use_gravity = true;
    }
    t.reload();
    const positions = settle(names, true);
    for (const [cards, target] of [
      [positions.slice(0, 2), t.left],
      [positions.slice(2), t.right],
    ] as const) {
      cards.forEach((card, i) => {
        expect(card.x).toBeCloseTo(target.x + [-1.06, 1.06][i]!, 7);
        expect(card.z).toBeCloseTo(target.z + 3.97, 7);
      });
    }
  });

  test('four cards and three leaders reveal the original pieces after a reload', () => {
    const names = launch({ cards: 4, leaders: 3 });
    const leaders = ['White', 'Red'].flatMap((owner) =>
      (t.play().plans[owner] as Data[])
        .filter((entry) => entry.kind === 'leader')
        .map((entry) => t.g.getObjectFromGUID(entry.guid) as FakeObject)
    );
    expect(leaders).toHaveLength(6);
    t.reload();
    const positions = settle(names, true);
    for (const leader of leaders) {
      expect(leader.isDestroyed()).toBe(false);
      expect(leader.getLock()).toBeFalsy();
      expect(leader.getScale().x).toBeCloseTo(1, 7);
      expect(Math.abs(leader.getPosition().z - spot.z)).toBeLessThan(3);
    }
    expect(new Set(positions.map((p) => `${p.x},${p.z}`)).size).toBe(8);
  });

  test('a troop moved into the first row before the disclosure', () => {
    const names = launch();
    const z = spot.z + 2.25 * spot.sz + 1.72;
    const troop = obstacle(t, 'dz:troop:1:1', [spot.x, 0.8, z]);
    const [white, red] = settle(names, true);
    /* The battle controls occupy the opposite side. */
    expect(white!.z).toBeGreaterThan(z + 2.1);
    expect(red!.z).toBeCloseTo(z, 7);
    expect(troop.getPosition().x).toBeCloseTo(spot.x, 7);
    expect(troop.getPosition().z).toBeCloseTo(z, 7);
    expect(troop.getLock()).toBe(true);
  });

  function expectCardsClear(cards: Point[], [x, z]: number[], [width, depth]: number[]) {
    for (const card of cards) {
      if (Math.abs(card.x - x!) < 1.06 + width!) {
        expect(Math.abs(card.z - z!)).toBeGreaterThanOrEqual(1.625 + depth!);
      }
    }
  }

  test.each([
    [false, 3],
    [false, 4],
    [true, 3],
    [true, 4],
  ])('extra rows clear the controls and one another (legacy %s, %i cards)', (legacy, count) => {
    const names = launch({ legacy, cards: count });
    const troopZ = spot.z + 3.97;
    obstacle(t, 'dz:troop:1:1', [spot.x, 0.8, troopZ]);
    const cards = settle(names, !legacy);
    expectCardsClear(cards, [spot.x, troopZ], [0.5, 0.5]);
    /* Keep the outcome row and the two central buttons accessible. */
    expectCardsClear(cards, [0, spot.z - 3.13], [2.26, 0.45]);
    expectCardsClear(cards, [0, spot.z], [1.24, 1.3]);
    for (const [a, b] of pairs(cards)) {
      if (Math.abs(a.x - b.x) < 2.1199) {
        expect(Math.abs(a.z - b.z)).toBeGreaterThanOrEqual(3.2499);
      }
    }
  });

  test.each([false, true])('a blocked wheel keeps both plans private (legacy %s)', (legacy) => {
    launch({ legacy });
    obstacle(t, 'dz:spice', [spot.x, 0.8, spot.z]);
    t.s.flush();
    t.intact();
    expect(t.w.getPosition().z).toBeCloseTo(spot.home.z, 7);
    expect(t.r.getPosition().x).toBeCloseTo(t.redHome.x, 7);
  });
});
