/* Ported from test-revealspace.py: where the physical cards land when the wheels reveal both plans. */
import { afterEach, describe, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { playState } from './fixtures';
import { createWheelPair, frozenPiece } from './wheelPair';
import type { WheelPair } from './wheelPair';

type Shape = readonly [kind: string, width: number, depth: number];
type Point = { x: number; y: number; z: number };

const TILE: Shape = ['Custom_Tile', 1, 1];

let table: WheelPair | undefined;

afterEach(() => {
  table?.s.uninstall();
  table = undefined;
});

function obstacle(t: WheelPair, tag: string, [x, y, z]: readonly number[], [kind, width, depth]: Shape = TILE) {
  const piece = t.spawn({ Name: kind, GMNotes: tag, Locked: true, Transform: { posX: x, posY: y, posZ: z } });
  const center = { ...piece.getPosition() };
  piece.getBounds = () => ({ center, size: { x: width, z: depth } });
  return piece;
}

function pairs<T>(items: T[]) {
  return items.flatMap((a, i) => items.slice(i + 1).map((b) => [a, b] as const));
}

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
