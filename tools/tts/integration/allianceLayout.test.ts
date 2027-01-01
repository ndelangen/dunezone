/* Ported from test-alliance-layout.py: clearance around hovering stands, shipments and spice wells. */
import { afterEach, expect, test } from 'vite-plus/test';

import { createAllianceTable } from './alliances';
import type { AllianceTable, Link } from './alliances';
import type { Data } from './fakeTable';

let t: AllianceTable | undefined;

function table(...args: Parameters<typeof createAllianceTable>) {
  t = createAllianceTable(...args);
  return t;
}

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

function expectSpiceWells(a: AllianceTable, slots: number) {
  const [radius, scale] = a.dimensions();
  const wellRadius = a.s.find('dz:bribes:1').getScale().x as number;
  expect(wellRadius).toBeCloseTo(0.67 * scale, 7);
  const spots = range(1, slots + 1).map((i) => a.spiceSpot(i)!);
  expect(a.spiceSpot(slots + 1)).toBeUndefined();
  expect(a.publicSpots()).toBe(true);
  spots.forEach((p, i) => {
    for (const q of spots.slice(i + 1)) {
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(Math.max(0.95, 2 * wellRadius));
    }
  });
  for (const point of spots) {
    /* The shield and hidden zone, then the shared card wells. */
    expect(point.z + radius - wellRadius).toBeGreaterThan(6.05 * scale);
    expect(Math.hypot(point.x, point.z) - wellRadius).toBeGreaterThan(23.01);
  }
  return [spots, wellRadius] as const;
}

function expectShipmentClearance(a: AllianceTable, point: Data, pieceRadius: number) {
  const [radius, scale] = a.dimensions();
  for (const shipment of [-3.44, -4.75, -6.06, -7.37]) {
    const distance = Math.hypot(point.x - shipment * scale, point.z + radius - 6.74 * scale);
    expect(distance).toBeGreaterThan(pieceRadius + 0.55 * scale);
  }
}

test.each(range(2, 17))('a table of %i leaves room for four shipments and seven spice wells', (count) => {
  const a = table(count);
  const [, scale] = a.dimensions();
  const [spots, wellRadius] = expectSpiceWells(a, 7);
  for (const point of spots) {
    /* Planets and troop wells. */
    expect(point.x - wellRadius).toBeGreaterThan(2.6 * scale);
  }
  for (let index = 1; index <= 7; index += 1) {
    expectShipmentClearance(a, a.spiceSpot(index, count)!, wellRadius);
  }
  const plate = a.s.find('dz:alliancePlate:1');
  expectShipmentClearance(a, plate.getPosition(), plate.getScale().x);
  a.startRing();
  for (const sender of range(2, count + 1)) {
    a.offer(sender, 1);
  }
  a.expect(range(2, count + 1).map((i) => [i, 1, i - 1] as Link));
  a.expectIncomingStands({ 1: range(2, count + 1) });
});

test.each(range(2, 17))('a legacy save of %i keeps six spice wells beside the left-hand plates', (count) => {
  const a = table(count, 3);
  a.offer(2, 1);
  const saved = a.s.state();
  delete saved.tanks[0].centered;
  a.reload(JSON.stringify(saved), count);
  a.expect([[2, 1, 1]]);
  a.expectHovering(2, 1);
  const [, scale] = a.dimensions();
  expect(a.spiceSpot(1)!.x).toBeCloseTo(2.28 * scale, 7);
  const [spots, wellRadius] = expectSpiceWells(a, 6);
  for (const spot of spots) {
    /* The legacy offer strip, then the flat alliance card. */
    expect(spot.x - wellRadius).toBeGreaterThan(1.46 * scale);
    expect(spot.x + wellRadius).toBeLessThan(6 * scale);
  }
});

test('six spinning offers clear each other on neighboring crest sectors', () => {
  const a = table(8);
  const { s, g } = a;
  a.startRing();
  const groups = { 1: [3, 4, 5], 2: [6, 7, 8] };
  for (const [target, senders] of Object.entries(groups)) {
    for (const sender of senders) {
      a.offer(sender, Number(target));
    }
  }
  const angle = (20 * Math.PI) / 180;
  const crest = s.find('dz:faction:2');
  const [x, z] = [16.5 * Math.sin(angle), -16.5 * Math.cos(angle)];
  crest.setPosition([x, 1, z]);
  g.onObjectDrop(a.seatColor(2), crest);
  s.flush();
  expect(crest.getPosition().x).toBeCloseTo(x, 7);
  expect(crest.getPosition().z).toBeCloseTo(z, 7);
  a.expectIncomingStands(groups);
});

test('incoming stands reflow, follow the crest and survive a reload', () => {
  const a = table(16, 3);
  const { s } = a;
  a.startRing();
  a.offer(1, 16);
  const first = s.find('dz:alliance:1').getGUID();
  for (const sender of range(2, 16)) {
    a.offer(sender, 16);
    a.expectIncomingStands({ 16: range(1, sender + 1) });
  }
  const all = { 16: range(1, 16) };
  const old = a.expectIncomingStands(all);
  s.dropOn(s.find('dz:faction:8'), s.find('dz:faction:16'), a.seatColor(8));
  const moved = a.expectIncomingStands(all);
  old.forEach(([x, z], i) => {
    expect(Math.hypot(x - moved[i]![0], z - moved[i]![1])).toBeGreaterThan(10);
  });
  a.reload(s.save(), 16);
  expect(s.find('dz:alliance:1').getGUID()).toBe(first);
  expect(a.expectIncomingStands(all)).toEqual(moved);
  for (let sender = 15; sender > 1; sender -= 1) {
    a.dropStand(sender, 'dz:map', 16);
    a.expectDocked(sender, sender);
    a.expectIncomingStands({ 16: range(1, sender) });
  }
  a.expect([[1, 16, 1]]);
  expect(s.find('dz:alliance:1').getGUID()).toBe(first);
});

test.each([3, 7])('hovering stands clear reserve plates and all private zones (%i troop kinds)', (kinds) => {
  const a = table(16, kinds);
  const { s } = a;
  a.startRing();
  const objects = s.objects();
  const zones = objects.filter((o) => ['dz:hand', 'dz:private'].includes(o.getGMNotes()));
  expect(zones).toHaveLength(32);
  /* A hand or privacy zone faces the centre, so its closest edge is half its depth inwards. */
  let edge = Math.min(...zones.map((o) => Math.hypot(o.getPosition().x, o.getPosition().z) - o.getScale().z / 2));
  const pieces = objects.filter((o) => /^dz:(reserve|troop):/.test(o.getGMNotes()));
  expect(pieces).toHaveLength(16 * kinds * 2);
  const [, scale] = a.dimensions();
  /* A spinning card extends beyond its foot. */
  const radius = 1.08 * scale;
  edge = Math.min(edge, a.publicRadius());
  for (const sender of range(1, 16)) {
    a.offer(sender, 16);
    for (const i of range(1, sender + 1)) {
      const stand = s.find(`dz:alliance:${i}`);
      const p = stand.getPosition();
      expect(Math.hypot(p.x, p.z) + radius).toBeLessThan(edge);
      for (const piece of pieces) {
        const q = piece.getPosition();
        expect(Math.hypot(p.x - q.x, p.z - q.z), `${stand.getGMNotes()} ${piece.getGMNotes()}`).toBeGreaterThan(
          radius + piece.getScale().x
        );
      }
    }
  }
});
