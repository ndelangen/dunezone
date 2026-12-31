import { afterEach, expect, test, vi } from 'vite-plus/test';

import { beforeForces, createLayout, reserveTag } from './layout';
import { createLayoutPlan } from './layoutPlan';
import type { PlanServices } from './layoutPlan';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('the first standard forces step reveals the map after any faction instructions', () => {
  const step = { kind: 'forces' };
  const steps = [{ kind: 'forces', before: 'forces' }, step];
  expect(beforeForces({})).toBe(false);
  expect(beforeForces({ assembling: true })).toBe(true);
  expect(beforeForces({ opening: { steps } })).toBe(true);
  expect(beforeForces({ opening: { steps, index: 2 }, queue: [] })).toBe(false);
  expect(beforeForces({ opening: { steps: [step] }, queue: [] })).toBe(true);
  expect(beforeForces({ opening: { steps: [step] } })).toBe(false);
});

test('only troop stacks accept a field after their seat prefix', () => {
  expect(reserveTag('dz:troop:001:2')).toBe('dz:troop:001');
  expect(reserveTag('dz:troop:10')).toBe('dz:troop:10');
  expect(reserveTag('dz:troop:1x')).toBe('dz:troop:1');
  for (const tag of ['dz:planet:01:2', 'dz:reserve:00:03', 'dz:reserves:12']) {
    expect(reserveTag(tag)).toBe(tag);
    expect(reserveTag(tag + ':extra')).toBeUndefined();
  }
  for (const tag of [undefined, 'dz:planet::1', 'dz:troop:+3', 'dz:reserve:01:-2', 'dz:reserves:']) {
    expect(reserveTag(tag)).toBeUndefined();
  }
});

function data(tag: string, name = 'Custom_Tile'): GObjectData {
  return {
    Name: name,
    GMNotes: tag,
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 0, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

function fixture() {
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  const stationsOpen = vi.fn(() => false);
  const services = {
    seats: () => ['White', 'Red', 'Blue', 'Yellow'],
    table: {
      stationsOpen,
      scale: () => 0.5,
      radius: () => 20,
      caseX: 2,
      leaderRail: 4,
      station: vi.fn(),
      onlyFor: vi.fn(),
    },
    pieces: { model: (path: string) => path, tint: vi.fn(), items: vi.fn() },
    vats: { revivalHeight: 1 },
    alliance: { standHeight: vi.fn(), restoreWells: vi.fn() },
    decks: { plan: vi.fn(), placed: vi.fn(), stage: vi.fn(), setup: vi.fn() },
    terrain: { plan: () => [], prepare: vi.fn(), reveal: vi.fn(), paint: vi.fn(), finish: vi.fn() },
    kit: vi.fn(),
    shield: { plan: vi.fn() },
    wheel: { plan: vi.fn() },
    forces: { plan: vi.fn() },
    lettering: { start: vi.fn() },
    tanks: { reveal: vi.fn() },
    storm: { start: vi.fn() },
    sharedCase: { dock: vi.fn() },
    discoveries: { start: vi.fn() },
  } satisfies Parameters<typeof createLayout>[0];
  return { services, stationsOpen };
}

test('terrain loads last while the opening defers traitors and private stations', () => {
  const { services, stationsOpen } = fixture();
  const { batch } = createLayout(services);
  const play: Parameters<typeof batch>[0] = { opening: { index: 1, steps: [{ kind: 'extra', before: 'traitors' }] } };
  const tile = data('dz:terrain:1');
  const bank = data('dz:bank');
  const traitors = data('dz:traitors');
  const wheel = data('dz:wheel:Red:1');
  const mount = data('dz:mount:Red:1');
  const payment = data('dz:bribes:12');
  const user = data('dz:bribes:12:mine');
  expect(batch(play, [tile, wheel, bank, traitors, mount, payment, user])).toEqual([[bank, user, tile], true]);
  expect(play.later).toEqual([wheel, traitors, mount, payment]);
  play.opening = undefined;
  stationsOpen.mockReturnValue(true);
  expect(batch(play, play.later ?? [])).toEqual([[wheel, traitors, mount, payment], false]);
  expect(play.later).toBeUndefined();
});

test('seat zero scales its nested pieces and leaves bank coins stackable', () => {
  const { services } = fixture();
  const { place } = createLayoutPlan(services);
  const cases = data('dz:items:1', 'Custom_Model_Bag');
  const bag = data('dz:case', 'Bag');
  const coin = data('dz:spice');
  const token = data('dz:leader:1');
  cases.ContainedObjects = [bag];
  bag.ContainedObjects = [coin, token];
  place([], cases, 4, 6, 0);
  expect(cases.Transform).toMatchObject({ posX: 2, posZ: -17, posY: 0.76, rotY: 0, scaleY: 0.5 });
  expect(token.Transform).toMatchObject({ scaleX: 0.5, scaleY: 0.5, scaleZ: 0.5 });
  expect(coin.Transform).toMatchObject({ scaleX: 1, scaleY: 1, scaleZ: 1 });
  const shared = data('dz:case');
  shared.Memo = 'dz:shared';
  place([], shared, 4, 6);
  expect(shared.Transform).toMatchObject({ posX: 4, posY: 1.5, posZ: 6, scaleY: 1 });
});

test('every shield precedes the first wheel and the longest station receives its last tile', () => {
  const { services } = fixture();
  const kit: PlanServices['kit'] = (_definition, _variant, extras, _spice, seat) =>
    $multi(
      extras.map((object) => ({ object, x: 0, z: 0 })),
      ['issue ' + seat],
      []
    );
  const { plan } = createLayoutPlan({
    ...services,
    kit,
    shield: { plan: (group, row, place) => place(group, data('shield' + row.seat), 0, 0, row.seat - 1) },
    wheel: { plan: (group, row, place) => place(group, data('wheel' + row.seat), 0, 0, row.seat - 1) },
  });
  const definition = { cardbacks: {}, data: { leaders: [], troops: [], rules: { spiceCount: 0 } } };
  const [pieces, roster, warnings] = plan(
    { name: 'Board', territories: [], sectors: [] },
    [
      { seat: 4, variant: { name: 'A' }, definition, extras: [data('dz:troop:4:1')] },
      { seat: 2, variant: { name: 'B', variantName: 'V' }, definition, extras: [] },
    ],
    [],
    { front: 'coin' }
  );
  expect(pieces.slice(1).map((p) => p.GMNotes)).toEqual(['shield4', 'shield2', 'wheel4', 'wheel2', 'dz:troop:4:1']);
  expect(pieces[5].Transform).toMatchObject({ rotY: 90, posY: 0.65 });
  expect(roster).toEqual(['Yellow   A / Original', 'Red   B / V']);
  expect(warnings).toEqual(['issue 4', 'issue 2']);
});
