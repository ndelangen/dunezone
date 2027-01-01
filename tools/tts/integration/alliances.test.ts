/* Ported from test-alliances.py: offer, accept and break alliances with the physical cards and crests. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createAllianceTable } from './alliances';
import type { AllianceTable } from './alliances';
import { staticUrl } from './session';

let t: AllianceTable | undefined;

function table(...args: Parameters<typeof createAllianceTable>) {
  t = createAllianceTable(...args);
  return t;
}

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

test('the shield faces a spice well on the left and a movable stand on the right', () => {
  const { s, ...a } = table();
  const [radius] = a.dimensions();
  const stand = s.find('dz:alliance:1');
  const base = stand.data;
  expect(stand.getLock()).toBeFalsy();
  expect(base.Hands).toBeFalsy();
  expect(base.CustomMesh.DiffuseURL).toBe(s.find('dz:faction:1').data.CustomImage.ImageURL);
  expect(stand.getPosition().x).toBeCloseTo(-5.4, 7);
  expect(stand.getPosition().z + radius).toBeCloseTo(7.91, 7);
  expect(stand.getRotation().y).toBe(0);
  const face = base.ChildObjects[0];
  expect(face.Name).toBe('CardCustom');
  expect(face.Transform.rotX).toBe(90);
  expect(face.Transform.scaleY).toBeCloseTo(0.082, 7);
  expect(face.Transform.scaleX * base.Transform.scaleX).toBeCloseTo(0.9, 7);
  const deck = Object.values(face.CustomDeck)[0] as { FaceURL: string; BackURL: string };
  expect(deck.FaceURL).toContain('/alliance-cards/1/');
  expect(deck.BackURL).toContain('/faction-tokens/1/');
  const well = s.find('dz:bribes:1');
  const plate = s.find('dz:alliancePlate:1');
  expect(plate.getLock()).toBe(true);
  expect(plate.data.DragSelectable).toBe(false);
  expect(plate.data.ChildObjects[1].CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/alliance.obj'));
  expect(plate.getScale().x).toBe(well.getScale().x);
  expect(plate.getPosition().x).toBe(stand.getPosition().x);
  expect(plate.getPosition().z).toBe(stand.getPosition().z);
  expect(plate.getPosition().z).toBe(well.getPosition().z);
  expect(plate.getPosition().z).toBe(s.find('dz:reserve:1:1').getPosition().z);
  expect(well.getPosition().x).toBeCloseTo(5.4, 7);
  expect(well.getPosition().z + radius).toBeCloseTo(7.91, 7);
  expect(s.objects().some((o) => o.getGMNotes().startsWith('dz:receive:'))).toBe(false);
  stand.setRotation([0, 45, 0]);
  s.dropOn(stand, s.find('dz:faction:2'), a.seatColor(1), 0);
  a.expect([[1, 2, 1]]);
  a.expectHovering(1, 2);
  s.flush(601);
  a.expectHovering(1, 2);
  a.reload();
  a.expectHovering(1, 2);
  a.dropStand(1, 'dz:map', 2);
  a.expectDocked(1, 1);
});

test.each([
  [1, 2],
  [2, 1],
])('the recipient can pick up either stand to accept (%i)', (source, target) => {
  const a = table();
  a.offer(1, 2);
  a.touch(source, target, 2);
  a.expect([], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test.each([
  [1, 2],
  [2, 1],
])("either stand can accept at the other faction's plate (%i)", (source, target) => {
  const a = table();
  a.offer(1, 2);
  a.offer(3, 2);
  a.dropStand(source, `dz:alliancePlate:${target}`, 2);
  a.expect([[3, 2, 2]], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.expectHovering(3, 2);
});

test('accepting at a plate occupied by the previous partner', () => {
  const a = table();
  a.touch(2, 3, 2);
  a.offer(1, 2);
  a.expectDocked(3, 2);
  a.dropStand(1, 'dz:alliancePlate:2', 2);
  a.expect([], [[1, 2, 2]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
  a.expectDocked(3, 3);
});

test.each([
  [2, 3],
  [3, 2],
])('a low drop targets the plate owner and a high drop the visiting stand (%i)', (target, former) => {
  const a = table();
  const { s, g } = a;
  a.touch(2, 3, 2);
  a.expectDocked(3, 2);
  if (target === 2) {
    const p = s.find('dz:alliancePlate:2').getPosition();
    const stand = s.find('dz:alliance:1');
    stand.setPosition([p.x, p.y + 0.4, p.z]);
    g.onObjectDrop(a.seatColor(1), stand);
    s.flush();
  } else {
    a.touch(1, 3, 1);
  }
  a.expect([], [[1, target, 2]]);
  a.expectDocked(1, target);
  a.expectDocked(target, 1);
  a.expectDocked(former, former);
});

test('an empty plate can pair directly when its stand is away', () => {
  const a = table();
  a.offer(2, 3);
  a.dropStand(1, 'dz:alliancePlate:2', 1);
  a.expect([], [[1, 2, 2]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test('a missing stand cannot be exchanged at its plate or offered to', () => {
  const a = table();
  a.s.find('dz:alliance:2').destruct();
  for (const target of ['dz:alliancePlate:2', 'dz:faction:2']) {
    a.dropStand(1, target, 1);
    a.expect();
    a.expectDocked(1, 1);
  }
});

test('only hovering stands rotate twelve degrees per second', () => {
  const a = table();
  const { s, g } = a;
  a.offer(1, 2);
  const stand = s.find('dz:alliance:1');
  g.Time = { delta_time: 1 / 60 };
  const rotationInOneSecond = () => {
    const before = stand.getRotation().y as number;
    for (let i = 0; i < 60; i += 1) {
      g.onUpdate();
    }
    return (((stand.getRotation().y - before) % 360) + 360) % 360;
  };
  expect(rotationInOneSecond()).toBeCloseTo(12, 7);
  a.pickUp(stand, 1);
  expect(rotationInOneSecond()).toBe(0);
  stand.held_by_color = undefined;
  a.offer(1, 2);
  expect(rotationInOneSecond()).toBeCloseTo(12, 7);
  a.touch(2, 1, 2);
  expect(rotationInOneSecond()).toBe(0);
  a.expectDocked(1, 2);
});

test('each offer expires after its own minute despite group reflow', () => {
  const a = table();
  const { s } = a;
  a.startRing();
  a.offer(1, 2);
  a.advance(25);
  a.offer(3, 2);
  a.advance(34);
  a.expect([
    [1, 2, 1],
    [3, 2, 2],
  ]);
  s.dropOn(s.find('dz:faction:4'), s.find('dz:faction:2'), a.seatColor(4));
  a.advance(1);
  a.expect([[3, 2, 2]]);
  a.expectDocked(1, 1);
  a.expectHovering(3, 2);
  a.advance(24);
  a.expect([[3, 2, 2]]);
  a.advance(1);
  a.expect();
  a.expectDocked(3, 3);
});

test('a simultaneous expiry returns every due stand and centers the newer offer', () => {
  const a = table();
  a.offer(1, 2);
  a.offer(3, 2);
  a.offer(4, 5);
  a.advance(10);
  a.offer(6, 2);
  a.advance(50);
  a.expect([[6, 2, 4]]);
  a.expectHovering(6, 2);
  for (const seat of [1, 3, 4]) {
    a.expectDocked(seat, seat);
  }
});

test('destroying an offer recenters the other stand without extending its minute', () => {
  const a = table();
  a.offer(1, 2);
  a.advance(20);
  a.offer(3, 2);
  a.advance(39);
  a.s.find('dz:alliance:3').destruct();
  a.expect([[1, 2, 1]]);
  a.s.flush();
  a.expectHovering(1, 2);
  a.advance(1);
  a.expect();
  a.expectDocked(1, 1);
});

test.each([true, false])('destroying a held or flying offer removes it before the next tick (held %s)', (held) => {
  const a = table();
  const { s, g } = a;
  const stand = s.find('dz:alliance:1');
  if (held) {
    a.offer(1, 2);
    a.pickUp(stand, 2);
  } else {
    g.Time = { time: 0 };
    stand.isSmoothMoving = () => true;
    a.dropStand(1, 'dz:faction:2', 1, 0);
    expect(stand.getLock()).toBe(true);
  }
  a.expect([[1, 2, 1]]);
  stand.destruct();
  a.expect();
  a.advance(61);
  a.expect();
});

test('destroying an exchanged stand returns the surviving partner home', () => {
  const a = table();
  a.touch(1, 2, 1);
  a.s.find('dz:alliance:1').destruct();
  a.expect();
  a.s.flush();
  a.expectDocked(2, 2);
});

test('destroying a stray stand clears its pending return', () => {
  const a = table();
  a.dropStand(1, 'dz:map', 1, 0);
  expect(a.state().returning).toHaveProperty(['dz:alliance:1']);
  a.s.find('dz:alliance:1').destruct();
  expect(Object.keys(a.state().returning ?? {})).toEqual([]);
  a.s.flush();
  a.expect();
});

test("deleting a copy does not cancel the real stand's offer", () => {
  const a = table();
  a.offer(1, 2);
  a.g.spawnObjectData({ data: { Name: 'Custom_Model', GMNotes: 'dz:alliance:1' } }).destruct();
  a.s.flush();
  a.expect([[1, 2, 1]]);
  a.expectHovering(1, 2);
});

test('holding an offer stops its timer and dropping it back starts a full minute', () => {
  const a = table();
  const { s } = a;
  a.offer(1, 2);
  a.advance(55);
  const stand = s.find('dz:alliance:1');
  a.pickUp(stand, 1);
  stand.setPosition([3, 4, 5]);
  a.advance(120);
  a.expect([[1, 2, 1]]);
  expect(stand.getPosition().x).toBe(3);
  stand.held_by_color = undefined;
  s.dropOn(stand, s.find('dz:faction:2'), a.seatColor(1));
  a.advance(59);
  a.expectHovering(1, 2);
  a.advance(1);
  a.expect();
  a.expectDocked(1, 1);
});

test('accepting an offer cancels the return even at the last second', () => {
  const a = table();
  a.offer(1, 2);
  a.advance(59);
  a.touch(2, 1, 2);
  a.advance(120);
  a.expect([], [[1, 2, 1]]);
  a.expectDocked(1, 2);
  a.expectDocked(2, 1);
});

test('a reload preserves the remaining seconds of an offer', () => {
  const a = table();
  a.offer(1, 2);
  a.advance(39);
  a.reload();
  a.advance(20);
  a.expectHovering(1, 2);
  a.advance(1);
  a.expect();
  a.expectDocked(1, 1);
});

test('a displaced stand resumes hovering without extending its offer', () => {
  const a = table();
  a.offer(1, 2);
  a.advance(58);
  const stand = a.s.find('dz:alliance:1');
  stand.use_gravity = true;
  stand.setPosition([19, 1, 6]);
  a.advance(1);
  a.expectHovering(1, 2);
  a.advance(1);
  a.expect();
  a.expectDocked(1, 1);
});
