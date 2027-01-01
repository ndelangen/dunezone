import { expect } from 'vite-plus/test';

import type { FakeObject } from './fakeTable';
/*
 * The two battle wheels parked at their private stations for a battle, ported from WheelPairTest
 * in test-wheel-pair.py. Both plans are on their wheels, so each side can ready and the pair can
 * launch to the two reveal spots.
 */
import { playState } from './fixtures';
import { createWheelTable, editable, frozenPiece } from './wheels';

type Spot = { x: number; y: number; z: number };
type Vec = Spot | number[];

const xz = (p: Vec) => (Array.isArray(p) ? [p[0]!, p[2]!] : [p.x, p.z]);
export const hiddenFrom = (piece: FakeObject) => Object.values((piece.hidden ?? {}) as object) as string[];

export type WheelPair = ReturnType<typeof createWheelPair>;

export function createWheelPair() {
  const t = createWheelTable(false);
  const { s, w, r, wl, wc, rl, rc, shields, seatPoint } = t;
  const play = () => t.play();
  Object.assign(play(), {
    battle: { id: 31, sides: { left: { seat: 1 }, right: { seat: 2 } } },
    phases: [{ id: 'battle' }],
    phaseStep: 0,
  });
  const left: Spot = { x: -2.6, y: 0.93, z: 6.2 };
  const right: Spot = { x: 2.6, y: 0.93, z: 6.2 };

  function station(wheel: FakeObject, owner: string, seat: number, yaw: number) {
    const center = seatPoint(seat, 0, 0);
    const home = seatPoint(seat, 4.6, -1.6);
    const zone = shields[owner]!;
    zone.data.Name = 'FogOfWarTrigger';
    zone.setPosition({ x: center.x, y: 5.75, z: center.z });
    zone.setScale({ x: 16, y: 10.48, z: 11.4 });
    zone.setRotation({ x: 0, y: yaw, z: 0 });
    const move = wheel.setPosition;
    /* The wheel is inside its shield only while it stays near the station. */
    wheel.setPosition = (p: Vec) => {
      move(p);
      const [x, z] = xz(p);
      wheel.zones = (center.x - x!) ** 2 + (center.z - z!) ** 2 < 5.7 ** 2 ? [zone] : [];
    };
    wheel.setPositionSmooth = wheel.setPosition;
    wheel.setLock(true);
    wheel.setPosition({ x: home.x, y: 0.75, z: home.z });
    wheel.setRotation({ x: 0, y: yaw, z: 0 });
    return home;
  }

  const whiteHome = station(w, 'White', 1, 0);
  const redHome = station(r, 'Red', 2, 270);
  const Wheel = () => t.Wheel();

  const pair = {
    ...t,
    left,
    right,
    whiteHome,
    redHome,
    placePlans() {
      for (const owner of ['White', 'Red']) {
        const wheel = owner === 'White' ? w : r;
        for (const item of owner === 'White' ? [wl, wc] : [rl, rc]) {
          item.zones = wheel.zones;
          s.dropOn(item, wheel, owner);
        }
        expect(play().plans[owner], owner).toHaveLength(2);
      }
    },
    released() {
      for (const item of [wc, rc, wl, rl]) {
        expect(editable(item), item.getGMNotes()).toBe(true);
        expect(item.getScale().x).toBeLessThan(1);
      }
    },
    disclosed() {
      for (const item of [wc, rc, wl, rl]) {
        expect(t.g.getObjectFromGUID(item.getGUID())).toBeTruthy();
        expect(item.isDestroyed()).toBe(false);
        expect(item.getPosition().z).toBeGreaterThan(0);
        expect(item.getPosition().z).toBeLessThan(15);
      }
      expect(play().plans.White).toBeUndefined();
      expect(play().plans.Red).toBeUndefined();
    },
    ready() {
      expect(Wheel().ready(playState(play()), 'White', true)).toBe(true);
      expect(Wheel().ready(playState(play()), 'Red', true)).toBe(true);
    },
    launch: () => Wheel().launch(playState(play()), 'White', 'Red', left, right) as boolean,
    stations() {
      expect(w.getPosition().z).toBe(whiteHome.z);
      expect(r.getPosition().x).toBe(redHome.x);
      expect(w.getRotation().y).toBe(0);
      expect(r.getRotation().y).toBe(270);
      expect(w.getLock() && r.getLock()).toBe(true);
      expect(w.interactable || r.interactable).toBeFalsy();
      expect(hiddenFrom(w)).toContain('Red');
      expect(hiddenFrom(w)).not.toContain('White');
      expect(hiddenFrom(r)).toContain('White');
      expect(hiddenFrom(r)).not.toContain('Red');
      return [s.find('dz:reveal:White:advanced'), s.find('dz:reveal:Red:kiss')] as const;
    },
    intact() {
      expect(play().plans.White).toHaveLength(2);
      expect(play().plans.Red).toHaveLength(2);
      expect(wc.getPosition().z).toBeLessThan(-25);
      expect(rc.getPosition().x).toBeGreaterThan(25);
      expect(wc.getScale().x).toBeLessThan(1);
      expect(rc.getScale().x).toBeLessThan(1);
      expect(play().wheels.White?.revealed || play().wheels.Red?.revealed).toBeFalsy();
    },
  };
  pair.placePlans();
  return pair;
}

export { editable, frozenPiece };
