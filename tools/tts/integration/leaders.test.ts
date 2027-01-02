/* Ported from test-leaders.py: real leader tiles are dealt and return to their private wells. */
import { afterEach, expect, test } from 'vite-plus/test';

import { finishSetup } from './battle';
import type { FakeObject } from './fakeTable';
import { createLeaderTable, distance, point, SIZES } from './leaders';
import type { LeaderTable } from './leaders';
import { staticUrl } from './session';

let t: LeaderTable | undefined;

afterEach(() => {
  t?.s.uninstall();
  t = undefined;
});

function deal(count = 4, options: Parameters<typeof createLeaderTable>[1] = {}) {
  t?.s.uninstall();
  t = createLeaderTable(count, options);
  return t;
}

const at = (x: number, y: number, z: number) => ({ x, y, z });

function behindShield(zone: FakeObject, scale: number, x: number, depth: number): [number, number] {
  const target = zone.positionToWorld(
    at((x * scale) / zone.getScale().x, 0, 0.5 - ((5.7 - depth) * scale) / zone.getScale().z)
  ) as number[];
  return [target[0]!, target[2]!];
}

function expectRoster(table: LeaderTable, seat: number, owner: string, size: number) {
  const zone = table.zones[owner]!;
  const scale = table.scale();
  const yaw = zone.getRotation().y;
  const portraits = table.faces[owner]!;
  expect(portraits).toHaveLength(size);
  const pitch = Math.min(2, 10 / size);
  portraits.forEach((face, index) => {
    const i = index + 1;
    const [tile, well] = [table.tiles[face]!, table.well(seat, i)];
    table.expectPrivate(well, owner);
    expect(tile.getGMNotes()).toBe(`dz:leader:${seat}`);
    expect(well.data.CustomMesh.DiffuseURL).toBeFalsy();
    expect(well.data.Tooltip).toBeFalsy();
    expect(well.data.CustomMesh.ColliderURL).toBe(staticUrl('/obj/copperplate/collider.obj'));
    expect(tile.getScale().x).toBeCloseTo(0.45 * pitch * scale, 7);
    expect(tile.getScale().x).toBeLessThan(well.getScale().x);
    expect(well.getScale().x * 2).toBeLessThan(pitch * scale);
    const x = (i - (size + 1) / 2) * pitch;
    const target = behindShield(zone, scale, x, 3.48);
    for (const part of [tile, well]) {
      expect(distance(point(part), target)).toBeCloseTo(0, 7);
      expect(part.getRotation().y % 360).toBeCloseTo((180 + yaw) % 360, 7);
    }
  });
}

const seatCounts = Array.from({ length: 15 }, (_, i) => i + 2);

test.each(seatCounts)('blank wells at every chair with %i seats', (count) => {
  const table = deal(count);
  expect(table.wells()).toHaveLength(Object.keys(table.tiles).length);
  table.colors.forEach((owner, i) => expectRoster(table, i + 1, owner, SIZES[i % SIZES.length]!));
});

test('a leader from a row of nine grows on pickup and stays full size on the board until returned', () => {
  const table = deal(16, { sizes: [9, 5] });
  const tile = table.tiles[table.faces.White![4]!]!;
  const scale = table.scale();
  const pickup = () => {
    tile.held_by_color = 'Red';
    table.g.onObjectPickUp('Red', tile);
    expect(tile.getScale().x).toBeCloseTo(0.9 * scale, 7);
    expect(tile.getScale().z).toBeCloseTo(0.9 * scale, 7);
    tile.held_by_color = undefined;
  };
  tile.zones = [table.zones.White];
  expect(tile.getScale().x).toBeCloseTo(0.5 * scale, 7);
  pickup();
  tile.zones = [];
  tile.setPosition(at(7, 1, 12));
  table.g.onObjectDrop('Red', tile);
  table.s.flush();
  expect(point(tile)).toEqual([7, 12]);
  expect(tile.getScale().x).toBeCloseTo(0.9 * scale, 7);

  pickup();
  tile.zones = [table.zones.White];
  table.s.dropOn(tile, table.zones.White!, 'Red');
  expectRoster(table, 1, 'White', 9);
});

test.each(seatCounts)('a stolen leader fits behind nine leaders at a table with %i seats', (count) => {
  const table = deal(count, { sizes: [9] });
  const [owner, host] = [table.colors[0]!, table.colors[1]!];
  const tile = table.tiles[table.faces[owner]![8]!]!;
  const zone = table.zones[host]!;
  const scale = table.scale();
  const target = behindShield(zone, scale, 0, 1.48);
  function expectCaptured(faceDown: boolean) {
    expect(tile.getGMNotes()).toBe('dz:leader:1');
    expect(tile.getLock()).toBe(false);
    expect(tile.is_face_down).toBe(faceDown);
    expect(tile.getScale().x).toBeCloseTo(0.9 * scale, 7);
    expect(tile.getRotation().y).toBeCloseTo(table.well(2, 5).getRotation().y, 7);
    expect(distance(point(tile), target)).toBeCloseTo(0, 7);
    expect(table.wells()).toHaveLength(count * 9);
    expectRoster(table, 2, host, 9);
  }

  tile.zones = [zone];
  tile.setRotation(at(0, 71, 180));
  table.s.dropOn(tile, zone, owner);
  expectCaptured(true);
  table.load(table.s.state());
  expectCaptured(true);
  table.s.rotate(tile, 45, true, host);
  expectCaptured(false);

  tile.zones = [table.zones[owner]];
  table.s.dropOn(tile, table.zones[owner]!, host);
  expectRoster(table, 1, owner, 9);
  expectRoster(table, 2, host, 9);
});

test('a second capture leaves room for a leader still moving into place', () => {
  const table = deal(4, { sizes: [6, 5] });
  const first = table.tiles[table.faces.White![0]!]!;
  const second = table.tiles[table.faces.White![1]!]!;
  const zone = table.zones.Red!;
  /* Keep the first tile at the drop point until its landing callback runs. */
  table.g.Time = { time: 0 };
  first.isSmoothMoving = () => false;
  first.setPositionSmooth = () => undefined;
  for (const tile of [first, second]) {
    tile.zones = [zone];
    table.s.dropOn(tile, zone, 'White', 0);
    const hidden = Object.values(tile.hiders['dz:landing']);
    expect(hidden).toContain('White');
    expect(hidden).not.toContain('Red');
  }
  table.s.flush();
  expect(first.hiders['dz:landing']).toBeUndefined();
  expect(second.hiders['dz:landing']).toBeUndefined();
  expect(distance(point(first), behindShield(zone, table.scale(), 0, 1.48))).toBeCloseTo(0, 7);
  expect(distance(point(second), behindShield(zone, table.scale(), -2, 1.48))).toBeCloseTo(0, 7);
  expect(first.getScale().x).toBeCloseTo(0.9 * table.scale(), 7);
  expect(distance(point(first), point(second))).toBeGreaterThan(first.getScale().x + second.getScale().x);
  const position = point(second);
  first.zones = [table.zones.White];
  table.s.dropOn(first, table.zones.White!, 'Red');
  expect(point(second)).toEqual(position);
  expect(distance(point(first), point(table.well(1, 1)))).toBeCloseTo(0, 7);
  expect(first.getScale().x).toBeCloseTo(0.75 * table.scale(), 7);
});

test.each(['dz:private', ''])('a capture avoids overlapping fog with notes "%s"', (notes) => {
  const table = deal();
  const zone = table.zones.Red!;
  const tile = table.tiles[table.faces.White![0]!]!;
  const overlap = table.zones.Orange!;
  overlap.setGMNotes(notes);
  overlap.type = 'FogOfWarTrigger';
  overlap.setPosition(zone.getPosition());
  overlap.setRotation(zone.getRotation());
  tile.zones = [zone];
  table.s.dropOn(tile, zone, 'Red');
  expect(point(tile)).toEqual(point(zone));
});

test('leaders snap and reload between batches of wells', () => {
  const table = deal(6, { pauseAtWells: true });
  expect(table.wells()).toHaveLength(4);
  const owner = table.colors.at(-1)!;
  const tile = table.tiles[table.faces[owner]!.at(-1)!]!;
  const home = point(tile);
  tile.zones = [table.zones[owner]];
  table.s.dropOn(tile, table.zones[owner]!, owner, 0);
  expect(distance(point(tile), home)).toBeCloseTo(0, 7);
  table.s.flush(1);
  const existing = new Set(table.wells().map((well) => well.getGUID()));
  expect(existing.size).toBe(8);

  const play = table.s.state();
  table.s.discardCallbacks();
  table.load(play);
  expect(table.wells()).toHaveLength(Object.keys(table.tiles).length);
  const now = new Set(table.wells().map((well) => well.getGUID()));
  for (const guid of existing) {
    expect(now.has(guid)).toBe(true);
  }
  table.expectPrivate(table.well(6, table.faces[owner]!.length), owner);
});

test('casualties read strongest first across rows and after a reload', () => {
  const table = deal(7);
  const setup = table.s.state().opening;
  for (const step of setup.steps) {
    if (step.kind === 'forces') {
      break;
    }
    table.s.turn(table.s.find('dz:setup:coin'), 15);
  }
  const owner = table.colors[3]!;
  const tiles = table.faces[owner]!.map((url) => table.tiles[url]!);
  for (const i of [0, 6, 5, 1, 7, 2, 4, 3]) {
    table.s.dropOn(tiles[i]!, table.s.find('dz:tanks:4'), owner);
  }
  const verify = (expected: number[]) => {
    const key = (i: number) => [-Math.round(point(tiles[i]!)[1] * 1000) / 1000, point(tiles[i]!)[0]] as const;
    const ordered = [...expected].sort((a, b) => {
      const [ka, kb] = [key(a), key(b)];
      return ka[0] - kb[0] || ka[1] - kb[1];
    });
    expect(ordered).toEqual(expected);
  };
  verify([7, 4, 2, 5, 0, 3, 1, 6]);
  table.load(table.s.state());
  verify([7, 4, 2, 5, 0, 3, 1, 6]);
  table.g.onObjectPickUp(owner, tiles[4]!);
  tiles[4]!.zones = [table.zones[owner]];
  table.s.dropOn(tiles[4]!, table.well(4, 1), owner);
  verify([7, 2, 5, 0, 3, 1, 6]);
  expect(distance(point(tiles[4]!), point(table.well(4, 5)))).toBeCloseTo(0, 7);
});

test('a drop on another slot returns to its own well without turning over', () => {
  const table = deal(16);
  for (const seat of [2, 7, 16]) {
    const owner = table.colors[seat - 1]!;
    const tile = table.tiles[table.faces[owner]!.at(-1)!]!;
    tile.zones = [table.zones[owner]];
    const radius = tile.getScale().x;
    tile.setScale(at(0.25, 1, 0.25));
    for (const flip of [0, 180]) {
      tile.setRotation(at(0, 71, flip));
      table.s.dropOn(tile, table.well(seat, 1), owner);
      const own = table.well(seat, table.faces[owner]!.length);
      expect(distance(point(tile), point(own))).toBeCloseTo(0, 7);
      expect(tile.is_face_down).toBe(flip === 180);
      expect(tile.getRotation().y % 360).toBeCloseTo(own.getRotation().y % 360, 7);
      expect(tile.getScale().x).toBeCloseTo(radius, 7);
      expect(tile.getLock()).toBeFalsy();
    }
  }
});

test('a public drop faces north without moving', () => {
  const table = deal();
  const tile = table.tiles[table.faces.Red![0]!]!;
  for (const flip of [0, 180]) {
    tile.setPosition(at(4, 1, 8));
    tile.setRotation(at(0, 74, flip));
    table.g.onObjectDrop('Red', tile);
    table.s.flush();
    expect(point(tile)).toEqual([4, 8]);
    expect(tile.getRotation().y).toBe(180);
    expect(tile.is_face_down).toBe(flip === 180);
  }
});

test('turn and flip use the seat angle only in the correct well', () => {
  const table = deal();
  const tile = table.tiles[table.faces.Red![0]!]!;
  for (const [target, yaw] of [
    [table.well(2, 1), 90],
    [table.well(2, 2), 180],
  ] as const) {
    const spot = point(target);
    tile.setPosition(at(spot[0], 0.6, spot[1]));
    const before = tile.is_face_down;
    table.s.rotate(tile, 45, true, 'Red');
    expect(tile.getRotation().y).toBe(yaw);
    expect(tile.is_face_down).not.toBe(before);
    expect(point(tile)).toEqual(spot);
  }
});

test('a drop requires the matching zone and artwork', () => {
  const table = deal();
  const [zone, foreign] = [table.zones.Red!, table.zones.White!];
  const tile = table.tiles[table.faces.Red![0]!]!;
  const staysPut = (...zones: FakeObject[]) => {
    tile.zones = zones;
    tile.setPosition(zone.positionToWorld(at(0.35, -0.45, 0)));
    const before = point(tile);
    table.g.onObjectDrop('Red', tile);
    table.s.flush();
    expect(point(tile)).toEqual(before);
  };
  staysPut();
  staysPut(foreign);
  staysPut(zone, foreign);
  const [position, size] = [{ ...foreign.getPosition() }, { ...foreign.getScale() }];
  const destination = table.well(2, 1).getPosition();
  foreign.setPosition(at(destination.x, position.y, destination.z));
  foreign.setScale(at(2, size.y, 2));
  staysPut(zone);
  foreign.setPosition(at(position.x, position.y, position.z));
  foreign.setScale(at(size.x, size.y, size.z));
  for (const [key, invalid] of [
    ['Name', 'ScriptingTrigger'],
    ['FogReverseHiding', true],
    ['FogColor', 'White'],
  ] as const) {
    const original = zone.data[key];
    zone.data[key] = invalid;
    staysPut(zone);
    zone.data[key] = original;
  }
  /* The tile is inside, but the well or the return flight would be exposed. */
  const original = { ...zone.getScale() };
  zone.setScale(at(original.x, original.y, 4));
  staysPut(zone);
  zone.setScale(at(original.x, 6, original.z));
  staysPut(zone);
  zone.setScale(at(original.x, original.y, original.z));
  tile.held_by_color = 'Red';
  staysPut(zone);
  tile.held_by_color = '';
  tile.setLock(true);
  staysPut(zone);
  tile.setLock(false);
  tile.data.CustomImage.ImageURL = table.faces.White![0];
  staysPut(zone);
});

test('the upgrade moves only leaders still in the old layout', () => {
  const table = deal();
  const owner = table.colors[2]!;
  const zone = table.zones[owner]!;
  const row = table.faces[owner]!.map((face) => table.tiles[face]!);
  const wells = [1, 2, 3, 4, 5, 6].map((i) => table.well(3, i));
  const targets = wells.map(point);
  for (const well of wells) {
    well.destruct();
  }
  const scale = table.scale();
  const xs = [-4, -2, 0, 2, 4, 4];
  const zs = [3.48, 3.48, 3.48, 3.48, 3.48, -0.46];
  row.forEach((tile, i) => {
    tile.zones = [zone];
    tile.setPosition(
      zone.positionToWorld(
        at((xs[i]! * scale) / zone.getScale().x, -0.45, 0.5 - ((5.7 - zs[i]!) * scale) / zone.getScale().z)
      )
    );
    tile.setScale(at(0.9, 1, 0.9));
  });
  row[1]!.setPosition(at(7, 1, 12));
  row[1]!.zones = [];
  row[2]!.setPosition(zone.positionToWorld(at(-0.2, -0.45, 0)));
  targets.splice(1, 2, point(row[1]!), point(row[2]!));
  table.load(table.s.state());
  row.forEach((tile, i) => {
    expect(distance(point(tile), targets[i]!), String(i)).toBeCloseTo(0, 7);
    if (i !== 1 && i !== 2) {
      expect(tile.getScale().x).toBeCloseTo(0.75, 7);
      expect(tile.getRotation().y).toBeCloseTo(0, 7);
    }
  });
});

test('the wheel holds the original leader across a reload until the owner picks it up', () => {
  const table = deal();
  finishSetup(table.s);
  const planned = () => ((table.s.state().plans?.White ?? []) as { guid: string }[]).map((entry) => entry.guid);
  const wheel = table.s.find('dz:wheel:White:advanced');
  const tile = table.tiles[table.faces.White![1]!]!;
  wheel.zones = [table.zones.White];
  tile.zones = [table.zones.White];
  const [guid, fullSize] = [tile.getGUID(), tile.getScale().x];
  table.s.dropOn(tile, wheel, 'White');

  expect(planned()).toEqual([guid]);
  expect(tile.getScale().x).toBeLessThan(fullSize);
  expect(tile.getPosition().y).toBeGreaterThan(wheel.getPosition().y);
  expect(distance(point(tile), point(table.well(1, 2)))).toBeGreaterThan(0.1);
  const position = point(tile);

  /* A reload with damaged wells rebuilds every private well. */
  table.well(1, 2).destruct();
  for (const well of table.wells()) {
    well.hidden = undefined;
    well.interactable = true;
  }
  table.load(table.s.state());
  expect(table.wells()).toHaveLength(Object.keys(table.tiles).length);
  table.colors.forEach((owner, index) => {
    for (let i = 1; i <= table.faces[owner]!.length; i += 1) {
      const well = table.well(index + 1, i);
      table.expectPrivate(well, owner);
      expect(well.data.CustomMesh.DiffuseURL).toBeFalsy();
    }
  });
  expect(planned()).toEqual([guid]);
  expect(distance(point(tile), position)).toBeCloseTo(0, 7);
  table.g.onObjectPickUp('Red', tile);
  table.s.flush();
  expect(planned()).toEqual([guid]);
  expect(distance(point(tile), position)).toBeCloseTo(0, 7);
  tile.held_by_color = 'White';
  table.g.onObjectPickUp('White', tile);
  expect(planned()).toHaveLength(0);
  expect(tile.getLock()).toBeFalsy();
  expect(tile.getScale().x).toBeCloseTo(fullSize, 7);
  tile.held_by_color = undefined;
  table.s.dropOn(tile, table.well(1, 2), 'White');
  expect(distance(point(tile), point(table.well(1, 2)))).toBeCloseTo(0, 7);
});
