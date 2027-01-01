/* Ported from test-wheel-gestures.py: players drop the troop and spice discs on a private wheel. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import { dealCommitments } from './commitments';
import type { CommitmentTable } from './commitments';
import type { FakeObject } from './fakeTable';

let t: CommitmentTable;
let wheel: FakeObject;
let zones: Record<string, FakeObject[]>;
let home: Record<string, number[]>;

beforeEach(() => {
  t = dealCommitments('advanced', {
    twoSided: true,
    configure: (definition) => {
      definition.data.troops[0].faces[0].supportCost = 3;
    },
  });
  wheel = t.s.find('dz:wheel:White:advanced');
  zones = Object.fromEntries(
    t.s
      .objects()
      .filter((o) => o.getGMNotes() === 'dz:private')
      .map((o) => [o.data.FogColor, [o]])
  );
  wheel.zones = zones.White;
  home = t.state().dials.White.spots;
});

afterEach(() => {
  t.s.uninstall();
});

/* Drops a disc on the wheel; it always returns to its own spot. */
function drop(index: number, color: PlayerColor = 'White', offset = 0) {
  const disc = t.disc(index);
  const p = wheel.getPosition();
  disc.setPosition({ x: p.x + offset, y: p.y + 1, z: p.z });
  t.g.onObjectDrop(color, disc);
  t.s.flush();
  const q = disc.getPosition();
  expect([q.x, q.y, q.z, disc.getRotation().y]).toEqual(home[disc.getGMNotes() as string]);
}

test('counting advances to the next reachable cost', () => {
  drop(1);
  expect(t.dial().counts).toEqual([1, 0, 0]);
  drop(0);
  expect(t.dial().spice).toBe(3);
  drop(0);
  expect(t.dial().spice).toBe(3);
  drop(2);
  expect(t.dial().counts).toEqual([1, 1, 0]);
  t.number(1, 7);
  drop(2);
  expect(t.dial().counts).toEqual([7, 1, 0]);
  expect(t.private.at(-1)![0]).toContain('Both faces');
  expect(t.public).toHaveLength(0);
});

test('only the owner can count on a private face-up wheel', () => {
  t.number(1, 1);
  drop(1, 'Red');
  wheel.zones = [];
  drop(1);
  wheel.zones = zones.Red;
  drop(1);
  wheel.zones = zones.White;
  wheel.held_by_color = 'White';
  drop(1);
  wheel.held_by_color = '';
  wheel.setRotation({ x: 0, y: 0, z: 180 });
  drop(1);
  wheel.setRotation({ x: 0, y: 0, z: 0 });
  wheel.data.Transform.scaleX = 0.79;
  drop(1, 'White', 1.8);
  expect(t.dial().counts).toEqual([1, 0, 0]);
  drop(1, 'White', 1.7);
  expect(t.dial().counts).toEqual([2, 0, 0]);
});
