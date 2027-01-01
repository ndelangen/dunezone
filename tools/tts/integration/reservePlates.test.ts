/* Ported from test-reserve-plates.py: public reserve plates, shipments and troop returns on planets. */
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';

import type { Data, FakeObject } from './fakeTable';
import { createReserveTable } from './reserves';
import type { ReserveTable } from './reserves';
import { staticUrl } from './session';

let t: ReserveTable;

beforeEach(() => {
  t = createReserveTable();
});

afterEach(() => {
  t.s.uninstall();
});

const find = (tag: string) => t.s.find(tag);
const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
const others = (pile: FakeObject) =>
  t.s.objects().filter((o) => o.getGMNotes() === pile.getGMNotes() && o.getGUID() !== pile.getGUID());
const typed = (piece: FakeObject, color: PlayerColor, n: number) => t.g.onObjectNumberTyped(piece, color, n);

test('a native stack sits on a matching relief, with a plain fallback', () => {
  t.plates({ count: 6, seat: 1, kinds: 2, amount: 17 });
  const [first, second] = [find('dz:reserve:1:1'), find('dz:reserve:1:2')];
  const emblem = first.data.ChildObjects[1];
  expect(emblem.CustomMesh.MeshURL).toBe(staticUrl('/obj/troop/atreides.obj'));
  expect(emblem.ColorDiffuse.r).toBeCloseTo(141 / 255, 7);
  expect(second.data.ChildObjects).toHaveLength(1);
  [first, second].forEach((plate, i) => {
    const pile = find(`dz:troop:1:${i + 1}`);
    expect(pile.getQuantity()).toBe(17);
    expect(pile.data.ContainedObjects).toBeUndefined();
    expect(plate.data.Name).toBe('Custom_Model');
    expect(plate.getLock() && !pile.getLock()).toBe(true);
    expect(plate.data.CustomMesh.MeshURL).toBe(staticUrl('/obj/medal/reserve.obj'));
    expect(plate.data.ColorDiffuse.r).toBeCloseTo(24 / 255, 7);
    const trim = plate.data.ChildObjects[0];
    expect(trim.CustomMesh.MeshURL).toBe(staticUrl('/obj/medal/reserve-inlay.obj'));
    expect(trim.ColorDiffuse.r).toBeCloseTo(128 / 255, 7);
    for (const layer of plate.data.ChildObjects as Data[]) {
      expect(layer.CustomMesh.DiffuseURL).toBeUndefined();
      expect(layer.CustomMesh.ColliderURL).toBe(staticUrl('/obj/copperplate/collider.obj'));
      expect(layer.CustomMesh.CustomShader.SpecularIntensity).toBe(0);
      expect(layer.CustomMesh.CastShadows).toBeFalsy();
    }
    expect(plate.getPosition().y).toBeLessThan(pile.getPosition().y);
    expect(plate.getPosition().x).toBe(pile.getPosition().x);
    expect(pile.data.CustomImage.ImageURL).not.toBe(pile.data.CustomImage.ImageSecondaryURL);
  });
  expect(first.data.ChildObjects).toHaveLength(2);
});

test.each(range(2, 17))('spice uses the troop well with a spice relief on a table of %i', (seats) => {
  t.plates({ count: seats, seat: seats, kinds: 1, amount: 3 });
  const troop = find(`dz:reserve:${seats}:1`);
  const well = find(`dz:bribes:${seats}`);
  expect(well.data.CustomMesh.MeshURL).toBe(troop.data.CustomMesh.MeshURL);
  expect(well.getScale().x).toBe(troop.getScale().x);
  expect(well.getRotation().y).toBe(troop.getRotation().y);
  expect(well.data.ChildObjects).toHaveLength(2);
  const [trim, symbol] = well.data.ChildObjects as Data[];
  expect(trim!.CustomMesh.MeshURL).toBe(staticUrl('/obj/medal/reserve-inlay.obj'));
  expect(symbol!.CustomMesh.MeshURL).toBe(staticUrl('/obj/icon/spice.obj'));
  expect(well.data.Tooltip || well.data.DragSelectable).toBeFalsy();
  const p = well.getPosition();
  expect(t.spiceSpot(1)!.x).toBeCloseTo(p.x, 7);
  expect(t.spiceSpot(1)!.z).toBeCloseTo(p.z, 7);
  for (const index of range(2, 8)) {
    const q = t.spiceSpot(index)!;
    expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(well.getScale().x + 0.4);
  }
});

test('published stars clear the figure on the sixteen-seat table', () => {
  for (const [side, hue] of [
    ['right', '#403a24'],
    ['left', undefined],
    ['right-red', '#b21c16'],
  ] as const) {
    const path = `/obj/troop_modifier/star-${side}.obj`;
    t.plates({ count: 16, seat: 16, kinds: 2, amount: 3, star: path, hue });
    const plate = find('dz:reserve:16:1').data;
    const [emblem, outline, star] = [1, 2, 3].map((i) => plate.ChildObjects[i]) as [Data, Data, Data];
    expect(star.CustomMesh.MeshURL).toBe(staticUrl(path));
    expect(outline.CustomMesh.MeshURL).toBe(staticUrl(`/obj/outline/troop_modifier-star-${side}.obj`));
    if (hue) {
      expect(star.ColorDiffuse.r).toBeCloseTo(parseInt(hue.slice(1, 3), 16) / 255, 7);
    }
    const height = (layer: Data) => (layer.Transform.posY + 10 * layer.Transform.scaleY) * plate.Transform.scaleY;
    expect(height(outline) - height(emblem)).toBeGreaterThan(0.006);
    expect(find('dz:reserve:16:2').data.ChildObjects).toHaveLength(1);
  }
});

test('a stack known by its members returns, then draws from the stack and the plate', () => {
  const spot = t.plates({ count: 6, seat: 1, kinds: 1, amount: 3 });
  find('dz:troop:1:1').destruct();
  const tile = { Name: 'Custom_Tile', GMNotes: 'dz:troop:1:1', Transform: { scaleX: 0.5, scaleZ: 0.5 } };
  const stack = t.g.spawnObjectData({
    data: {
      Name: 'Stack',
      GMNotes: '',
      Transform: { scaleX: 0.5, scaleZ: 0.5 },
      ContainedObjects: [0, 1, 2].map(() => structuredClone(tile)),
    },
  }) as FakeObject;
  t.s.dropOn(stack, find('dz:faction:1'));
  const plate = find('dz:reserve:1:1');
  expect(stack.getPosition().x).toBe(plate.getPosition().x);
  for (const [expected, source] of [
    [2, plate],
    [1, stack],
  ] as const) {
    expect(typed(source, 'White', 1)).toBe(true);
    expect(stack.getQuantity()).toBe(expected);
    const drawn = find('dz:troop:1:1');
    expect(drawn.getPosition().x).toBeCloseTo(spot.x, 7);
    drawn.destruct();
  }
});

test('a number preserves the face and a typed draw returns to the plate', () => {
  const spot = t.plates({ count: 6, seat: 1, kinds: 2, amount: 17 });
  const pile = find('dz:troop:1:1');
  pile.setRotation([0, 180, 180]);
  expect(typed(pile, 'Red', 5)).toBe(true);
  expect(typed(pile, 'White', 18)).toBe(true);
  expect(pile.getQuantity()).toBe(17);
  t.g.Player.Red.seated = true;
  expect(typed(pile, 'Red', 5)).toBe(true);
  expect(pile.getQuantity()).toBe(12);
  const shipment = others(pile);
  expect(shipment).toHaveLength(5);
  for (const tile of shipment) {
    expect(tile.is_face_down).toBe(true);
    expect(tile.getPosition().x).toBeCloseTo(spot.x, 7);
    expect(tile.getPosition().z).toBeCloseTo(spot.z, 7);
  }
  for (const tile of shipment.slice(1)) {
    shipment[0]!.putObject(tile);
  }
  t.s.dropOn(shipment[0]!, find('dz:faction:1'), 'Red');
  expect(pile.getQuantity()).toBe(17);
  expect(find('dz:troop:1:2').getQuantity()).toBe(17);
});

test.each(['Shield', 'Hand', 'FogOfWar'])('a public plate cannot draw a stack in a private %s', (kind) => {
  t.g.Player.Red.seated = true;
  t.plates({ count: 6, seat: 1, kinds: 1, amount: 8 });
  const pile = find('dz:troop:1:1');
  const tag = kind === 'Shield' ? 'dz:private' : '';
  pile.zones = [{ type: kind, getGMNotes: () => tag }];
  for (const piece of [pile, find('dz:reserve:1:1')]) {
    expect(typed(piece, 'Red', 3)).toBe(true);
    expect(pile.getQuantity()).toBe(8);
  }
});

test.each([false, true])('only the home stack faces the seat (planet %s)', (planet) => {
  t.plates({ count: 6, seat: 3, kinds: 1, amount: 10, planet });
  const pile = find('dz:troop:3:1');
  expect(pile.getRotation().y).toBe(60);
  typed(pile, t.color!, 1);
  t.s.flush();
  const loose = others(pile);
  expect(loose).toHaveLength(1);
  expect(loose[0]!.getRotation().y).toBe(180);
  for (const [x, z, expected] of [
    [2, 3, 180],
    [pile.getPosition().x, pile.getPosition().z, 60],
  ] as const) {
    loose[0]!.setPosition([x, 1, z]);
    loose[0]!.setRotation([0, 37, 180]);
    t.g.onObjectDrop(t.color!, loose[0]!);
    t.s.flush();
    expect(loose[0]!.getRotation().y).toBe(expected);
    expect(loose[0]!.is_face_down).toBe(true);
  }
});

test.each(range(2, 17))('centered shipments fill four gaps in order, then stop (%i seats)', (seats) => {
  t.plates({ count: seats, seat: seats, kinds: 1, amount: 8, planet: true });
  const pile = find(`dz:troop:${seats}:1`);
  for (const [tag, x] of [
    ['planet', 0],
    ['alliance', -5.4],
    ['alliancePlate', -5.4],
    ['bribes', 5.4],
  ] as const) {
    const p = find(`dz:${tag}:${seats}` + (tag === 'planet' ? ':1' : '')).getPosition();
    const expected = t.point(x, 7.91);
    expect(p.x).toBeCloseTo(expected.x, 7);
    expect(p.z).toBeCloseTo(expected.z, 7);
  }
  let hits: FakeObject[] = [];
  for (const x of [-3.44, -4.75, -6.06, -7.37]) {
    const p = t.point(x, 9.27);
    t.g.spawnObjectData({
      data: { Name: 'Custom_Tile', GMNotes: 'dz:pact:offer:1', Transform: { posX: p.x, posY: 0.6, posZ: p.z } },
    });
    expect(typed(pile, t.color!, 1)).toBe(true);
    const spot = t.point(x);
    hits = t.s
      .objects()
      .filter(
        (o) =>
          o.getGMNotes() === pile.getGMNotes() &&
          Math.hypot(o.getPosition().x - spot.x, o.getPosition().z - spot.z) < 0.01
      );
    expect(hits, String(x)).toHaveLength(1);
  }
  t.notes.notice = undefined;
  expect(typed(pile, t.color!, 2)).toBe(true);
  expect(pile.getQuantity()).toBe(4);
  expect(t.notes.notice).toContain('Clear');
  hits[0]!.destruct();
  typed(pile, t.color!, 2);
  expect(pile.getQuantity()).toBe(2);
});

test('saved off-center reserves keep their own draw spot', () => {
  t.plates({ count: 8, seat: 3, kinds: 2, amount: 5 });
  t.oldPlates();
  const [well, expected] = [find('dz:bribes:3'), t.point(2.28, 7.6)];
  expect(well.getPosition().x).toBeCloseTo(expected.x, 7);
  expect(well.getPosition().z).toBeCloseTo(expected.z, 7);
  expect(well.getRotation().y).toBe(270);
  const pile = find('dz:troop:3:2');
  expect(typed(pile, t.color!, 5)).toBe(true);
  const p = t.point(-4.6, 7.6);
  expect(pile.getPosition().x).toBeCloseTo(p.x, 7);
  expect(pile.getPosition().z).toBeCloseTo(p.z, 7);
});

test.each([1, 3, 7])('a planet accepts returns to each of %i groups without individual plates', (kinds) => {
  const spot = t.plates({ count: 16, seat: 16, kinds, amount: 4, planet: true });
  const planet = find('dz:planet:16:1');
  expect(t.atHome(planet)).toBeFalsy();
  expect(typed(planet, t.color!, 2)).toBeFalsy();
  expect(t.s.objects().some((o) => o.getGMNotes().startsWith('dz:reserve:'))).toBe(false);
  for (let kind = 1; kind <= kinds; kind += 1) {
    const pile = find(`dz:troop:16:${kind}`);
    const home = { ...pile.getPosition() };
    expect(t.atHome(pile)).toBeTruthy();
    expect(typed(pile, t.color!, 4)).toBe(true);
    expect(t.atHome(pile)).toBeFalsy();
    expect(pile.getPosition().x).toBeCloseTo(spot.x, 7);
    expect(pile.getPosition().z).toBeCloseTo(spot.z, 7);
    t.s.dropOn(pile, find('dz:faction:16'), t.color);
    expect(t.atHome(pile)).toBeTruthy();
    expect(pile.getPosition().x).toBeCloseTo(home.x, 7);
    expect(pile.getPosition().z).toBeCloseTo(home.z, 7);
    expect(pile.getQuantity()).toBe(4);
  }
});

test('a revival to a planet with no plate', () => {
  t.plates({ count: 6, seat: 1, kinds: 1, amount: 5, planet: true });
  const pile = find('dz:troop:1:1');
  const marker = t.revival();
  t.s.dropOn(pile.takeObject(), marker);
  expect(pile.getQuantity()).toBe(4);
  t.reviveOne();
  expect(pile.getQuantity()).toBe(5);
});

test('the setup guide finds only the stack still on the planet', () => {
  t.plates({ count: 6, seat: 1, kinds: 2, amount: 4, planet: true });
  const departing = find('dz:troop:1:1');
  expect(typed(departing, 'White', 4)).toBe(true);
  t.placementGuide();
  expect(departing.highlighted).toBeFalsy();
  expect(find('dz:troop:1:2').highlighted).toBe(true);
  expect(find('dz:planet:1:1').highlighted).toBeFalsy();
});

function returning(amount: number) {
  t.plates({ count: 2, seat: 1, kinds: 1, amount: 17 });
  const pile = find('dz:troop:1:1');
  expect(typed(pile, 'White', amount)).toBe(true);
  t.g.Time = { time: 1 };
  for (const tile of others(pile)) {
    tile.isSmoothMoving = () => false;
    t.s.dropOn(tile, find('dz:faction:1'), 'White', 0);
    expect(tile.getLock()).toBe(true);
  }
  return pile;
}

test('two returns while the first stack is still landing', () => {
  const pile = returning(2);
  expect(pile.getQuantity()).toBe(15);
  t.s.flush();
  expect(pile.getQuantity()).toBe(17);
});

test('a return never chases a stack moved before arrival', () => {
  const pile = returning(1);
  pile.setPosition([0, 0.6, 0]);
  t.s.flush();
  expect(pile.getQuantity()).toBe(16);
  expect(typed(find('dz:reserve:1:1'), 'White', 1)).toBe(true);
  expect(t.notes.notice).toBeUndefined();
  expect(pile.getQuantity()).toBe(16);
});

test('a reload during a return draws across the surviving piles', () => {
  returning(1);
  const [play, moves] = t.saveReturn();
  t.s.discardCallbacks();
  t.rerun();
  t.restoreReturn(play, moves);
  const plate = find('dz:reserve:1:1');
  expect(typed(plate, 'White', 1)).toBe(true);
  expect(t.notes.notice).toBeUndefined();
  t.s.flush();
  const troops = () => t.s.objects().filter((o) => o.getGMNotes() === 'dz:troop:1:1');
  const onPlate = () =>
    troops()
      .filter((o) => t.atHome(o))
      .reduce((sum, o) => sum + Math.max(1, o.getQuantity()), 0);
  expect(onPlate()).toBe(16);
  for (const o of troops()) {
    if (!t.atHome(o)) {
      o.setPosition([0, 1, 0]);
    }
  }
  typed(plate, 'White', 16);
  t.s.flush();
  expect(onPlate()).toBe(0);
});

test('a revival checks the plate before and after a split', () => {
  t.plates({ count: 2, seat: 1, kinds: 1, amount: 17 });
  const reserve = find('dz:troop:1:1');
  const fallen = reserve.takeObject();
  fallen.putObject(reserve.takeObject());
  const marker = t.revival();
  t.s.dropOn(fallen, marker);
  reserve.setLock(true);
  t.reviveOne();
  expect(fallen.getQuantity()).toBe(2);
  expect(t.notes.notice).toContain('unlock');
  t.notes.notice = undefined;
  reserve.setLock(false);
  t.reviveOne(0);
  expect(fallen.getQuantity()).toBe(-1);
  reserve.setLock(true);
  t.s.flush();
  expect(fallen.getQuantity()).toBe(2);
  expect(t.notes.notice).toContain('unlock');
  reserve.setLock(false);
  t.reviveOne();
  expect(reserve.getQuantity()).toBe(16);
});

test('a whole stack and a singleton share the rotated homebrew strip', () => {
  for (const n of [1, 8]) {
    const spot = t.plates({ count: 16, seat: 16, kinds: 7, amount: n });
    const [pile, plate] = [find('dz:troop:16:7'), find('dz:reserve:16:7')];
    expect(typed(plate, t.color!, n)).toBe(true);
    t.s.flush();
    expect(pile.getPosition().x).toBeCloseTo(spot.x, 7);
    expect(pile.getPosition().z).toBeCloseTo(spot.z, 7);
    expect(typed(pile, t.color!, n)).toBeFalsy();
    t.s.dropOn(pile, find('dz:faction:16'), t.color);
    expect(pile.getPosition().x).toBeCloseTo(plate.getPosition().x, 7);
    expect(pile.getPosition().z).toBeCloseTo(plate.getPosition().z, 7);
    expect(pile.getScale().x).toBeLessThan(plate.getScale().x);
    expect(Math.max(1, pile.getQuantity())).toBe(n);
  }
});
