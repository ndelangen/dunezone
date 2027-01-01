/* Ported from test-alliance-returns.py: when a stand returns home, changes partners or snaps to a plate. */
import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createAllianceTable } from './alliances';
import type { AllianceTable } from './alliances';
import type { Data } from './fakeTable';
import { collision } from './fixtures';

let t: AllianceTable | undefined;

function table(...args: Parameters<typeof createAllianceTable>) {
  t = createAllianceTable(...args);
  return t;
}

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

const vector = (v: Data) => (Array.isArray(v) ? v : [v.x, v.y, v.z]);
const turned = (a: number, b: number) => ((((a - b) % 360) + 540) % 360) - 180;

test.each(
  [1, 2].flatMap((owner) =>
    ['dz:map', `dz:faction:${owner}`, `dz:alliancePlate:${owner}`].map((target) => [owner, target] as const)
  )
)('returning stand %i to %s ends the alliance', (owner, target) => {
  const a = table();
  a.startRing();
  a.touch(1, 2, 1);
  a.dropStand(owner, target, 3, 60);
  a.expect();
  a.expectDocked(1, 1);
  a.expectDocked(2, 2);
});

test.each(['dz:map', 'dz:faction:1', 'dz:alliancePlate:1'])(
  'returning an offer to %s withdraws it and centers the remaining offer',
  (target) => {
    const a = table();
    a.startRing();
    a.offer(1, 2);
    a.offer(3, 2);
    a.dropStand(1, target, 4, 60);
    a.expect([[3, 2, 2]]);
    a.expectDocked(1, 1);
    a.expectHovering(3, 2);
  }
);

test.each([false, true])(
  'a return to its own crest leaves an incoming offer above it unanswered (allied %s)',
  (allied) => {
    const a = table();
    a.startRing();
    a.offer(1, 2);
    if (allied) {
      a.touch(2, 1, 2);
    }
    a.offer(3, 1);
    a.dropStand(1, 'dz:faction:1', 1, 60);
    a.expect([[3, 1, 2]]);
    a.expectDocked(1, 1);
    if (allied) {
      a.expectDocked(2, 2);
    }
    a.expectHovering(3, 1);
    a.touch(1, 3, 1);
    a.expect([], [[3, 1, 2]]);
  }
);

test('returning a stand to its partner does not create a new offer', () => {
  const a = table();
  a.touch(1, 2, 1);
  a.offer(1, 2);
  a.expect([], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test('the recipient can accept while their stand hovers over another crest', () => {
  const a = table(16);
  a.offer(2, 3);
  a.offer(1, 2);
  a.expectHovering(2, 3);
  a.expectHovering(1, 2);
  a.touch(1, 2, 2);
  a.expect([], [[1, 2, 2]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test.each([
  [1, 3],
  [3, 1],
])('a drop on a hovering stand is distinct from an offer on the crest below (%i)', (source, target) => {
  const a = table();
  a.offer(1, 2);
  a.touch(source, target, source);
  a.expect([], [[source, target, 2]]);
  a.expectDocked(1, 3);
  a.expectDocked(3, 1);
});

test('two stands over one crest spread out until one returns', () => {
  const a = table();
  a.offer(1, 2);
  a.offer(3, 2);
  a.expect([
    [1, 2, 1],
    [3, 2, 2],
  ]);
  a.expectHovering(1, 2, false);
  a.expectHovering(3, 2, false);
  a.dropStand(3, 'dz:map', 2);
  a.expectHovering(1, 2);
  a.expectDocked(3, 3);
});

test('only a fresh drop can turn a collision into an alliance', () => {
  const a = table();
  const { s, g } = a;
  const stand = s.find('dz:alliance:1');
  const contact = collision(s.find('dz:alliance:2'));
  stand.registerCollisions = () => {
    stand.registered = true;
  };
  stand.unregisterCollisions = () => {
    stand.registered = false;
  };
  s.dropOn(stand, s.find('dz:map'), 'White', 61);
  expect(stand.registered).toBeFalsy();
  g.onObjectCollisionEnter(stand, contact);
  a.expect();
  s.dropOn(stand, s.find('dz:map'), 'White', 1);
  expect(stand.registered).toBe(true);
  g.onObjectCollisionEnter(stand, contact);
  expect(stand.registered).toBe(false);
  g.onObjectCollisionEnter(stand, collision(s.find('dz:alliance:3')));
  s.flush(610);
  a.expect([], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test('direct contact swaps stands and changes their return destination', () => {
  const a = table();
  const { s, g } = a;
  a.touch(1, 2, 1);
  a.expect([], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.reload();
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  const stand = s.find('dz:alliance:1');
  stand.setPosition([19, 1, 6]);
  g.onObjectDrop(a.seatColor(2), stand);
  s.flush(599);
  expect(stand.getPosition().x).toBe(19);
  s.flush(1);
  a.expectDocked(1, 2);
  a.touch(3, 1, 3);
  a.expect([], [[3, 1, 2]]);
  a.expectDocked(1, 3);
  a.expectDocked(3, 1);
  a.expectDocked(2, 2);
});

test('an offer follows its recipient when two crests swap', () => {
  const a = table();
  const { s } = a;
  a.startRing();
  a.offer(1, 2);
  a.expectHovering(1, 2);
  const [red, orange] = [s.find('dz:faction:2'), s.find('dz:faction:3')];
  const original = vector(red.getPosition());
  s.dropOn(orange, red, 'Orange');
  expect(vector(orange.getPosition())).toEqual(original);
  a.expectHovering(1, 2);
  a.expect([[1, 2, 1]]);
});

test('only the matching stand snaps to each plate, before and after a reload', () => {
  const a = table();
  const { s } = a;
  for (const reloading of [false, true]) {
    if (reloading) {
      a.reload();
    }
    for (let seat = 1; seat <= 6; seat += 1) {
      const stand = s.find(`dz:alliance:${seat}`);
      const plate = s.find(`dz:alliancePlate:${seat}`);
      const tag = `dz:snap:alliance:${seat}`;
      expect(stand.use_snap_points).toBe(true);
      expect(stand.hasTag(tag)).toBe(true);
      expect(s.find(`dz:alliance:${(seat % 6) + 1}`).hasTag(tag)).toBe(false);
      const points = Object.values(plate.getSnapPoints()) as Data[];
      expect(points).toHaveLength(1);
      const point = points[0]!;
      expect(Object.values(point.tags)).toEqual([tag]);
      expect(vector(point.position)).toEqual([0, 0.125, 0]);
      expect(point.rotation_snap).toBe(true);
      expect(vector(point.rotation)).toEqual([0, 0, 0]);
    }
  }
});

test('an ordinary drop returns the stand facing its seat after ten seconds', () => {
  const a = table();
  const { s } = a;
  const stand = s.find('dz:alliance:3');
  const plate = s.find('dz:alliancePlate:3');
  stand.setRotation([0, 45, 0]);
  s.dropOn(stand, s.find('dz:map'), a.seatColor(3), 599);
  expect(stand.getPosition().x).toBe(0);
  expect(stand.getRotation().y).toBe(45);
  s.flush(1);
  expect(stand.getPosition().x).toBeCloseTo(plate.getPosition().x, 7);
  expect(stand.getPosition().z).toBeCloseTo(plate.getPosition().z, 7);
  expect(turned(stand.getRotation().y, plate.getRotation().y)).toBeCloseTo(0, 7);
  expect(stand.getLock()).toBeFalsy();
  a.expect();
});

test('picking up a stand cancels the pending return', () => {
  const a = table();
  const { s, g } = a;
  const stand = s.find('dz:alliance:1');
  s.dropOn(stand, s.find('dz:map'), 'White', 300);
  stand.held_by_color = 'White';
  g.onObjectPickUp('White', stand);
  stand.held_by_color = undefined;
  s.flush(300);
  expect(stand.getPosition().x).toBe(0);
});

test('a reload restarts the return for a stand that was dropped', () => {
  const a = table();
  const { s, g } = a;
  const stand = s.find('dz:alliance:1');
  s.dropOn(stand, s.find('dz:map'), 'White', 300);
  const saved = s.save();
  const stale = vi.fn();
  g.Wait.frames(stale, 1);
  a.reload(saved);
  expect(stale).not.toHaveBeenCalled();
  expect(stand.getPosition().x).toBeCloseTo(s.find('dz:alliancePlate:1').getPosition().x, 7);
  expect(Object.keys(a.state().returning ?? {})).toEqual([]);
});

test('a flipped stand on its plate returns upright', () => {
  const a = table();
  const stand = a.s.find('dz:alliance:1');
  stand.setRotation([0, 0, 180]);
  a.g.onObjectDrop('White', stand);
  a.s.flush(600);
  expect(stand.getRotation().z).toBeCloseTo(0, 7);
});

test('a second drop restarts the ten seconds', () => {
  const a = table();
  const { s, g } = a;
  const stand = s.find('dz:alliance:1');
  s.dropOn(stand, s.find('dz:map'), 'White', 300);
  stand.setPosition([2, 1, 3]);
  g.onObjectDrop('White', stand);
  s.flush(599);
  expect(stand.getPosition().x).toBe(2);
  s.flush(1);
  expect(stand.getPosition().x).toBeCloseTo(s.find('dz:alliancePlate:1').getPosition().x, 7);
});

test('a scheduled return leaves held and locked stands alone', () => {
  const a = table();
  const { s } = a;
  const [held, locked] = [s.find('dz:alliance:1'), s.find('dz:alliance:2')];
  s.dropOn(held, s.find('dz:map'), a.seatColor(1), 0);
  held.held_by_color = a.seatColor(1);
  s.dropOn(locked, s.find('dz:map'), a.seatColor(2), 0);
  locked.setLock(true);
  s.flush(600);
  expect(held.getPosition().x).toBe(0);
  expect(locked.getPosition().x).toBe(0);
  expect(locked.getLock()).toBe(true);
});

test('a ringed planet and a second world share the stand and spice axis', () => {
  const a = table(16, 2, [
    { name: 'A', image: '/image/planet/06.png' },
    { name: 'B', image: '/image/planet/01.png' },
  ]);
  const { s } = a;
  const stand = s.find('dz:alliancePlate:1').getPosition();
  const well = s.find('dz:bribes:1').getPosition();
  for (const i of [1, 2]) {
    const world = s.find(`dz:planet:1:${i}`);
    expect(world.getPosition().z).toBeCloseTo(stand.z, 7);
    expect(world.getPosition().z).toBeCloseTo(well.z, 7);
    expect(Math.abs(world.getPosition().x) + world.getScale().x * 50).toBeLessThan(well.x);
  }
});

test('a reload aligns old stands only at their default position', () => {
  const a = table();
  const { s } = a;
  const [radius] = a.dimensions();
  const [old, moved] = [s.find('dz:alliance:1'), s.find('dz:alliance:2')];
  old.setPosition([-5.4, 0.58, 6.75 - radius]);
  moved.setPosition([7, 0.58, 3]);
  s.find('dz:alliancePlate:1').destruct();
  s.find('dz:alliancePlate:2').destruct();
  const saved = s.save();
  for (let i = 0; i < 2; i += 1) {
    a.reload(saved);
    const plates = s.objects().filter((o) => o.getGMNotes().startsWith('dz:alliancePlate:'));
    expect(plates).toHaveLength(6);
    expect(old.getPosition().z + radius).toBeCloseTo(7.91, 7);
    expect(old.getPosition().z).toBe(s.find('dz:alliancePlate:1').getPosition().z);
    expect([moved.getPosition().x, moved.getPosition().z]).toEqual([7, 3]);
  }
});

test('a reload keeps a shipment in the old lane clear of the stand', () => {
  const a = table();
  const { s } = a;
  const [radius] = a.dimensions();
  const stand = s.find('dz:alliance:1');
  stand.setPosition([-5.4, 0.58, 6.75 - radius]);
  s.find('dz:alliancePlate:1').destruct();
  const shipment = s.find('dz:troop:1:1');
  shipment.setPosition([-4.75, 0.65, 7.91 - radius]);
  a.reload();
  expect(stand.getPosition().z + radius).toBeCloseTo(6.75, 7);
  expect(shipment.getPosition().x).toBeCloseTo(-4.75, 7);
  expect(s.objects().map((o) => o.getGMNotes())).not.toContain('dz:alliancePlate:1');
});
