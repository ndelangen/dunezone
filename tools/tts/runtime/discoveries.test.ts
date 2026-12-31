import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createDiscoveries, reachedSpice } from './discoveries';
import type { PlacementServices } from './weatherPlacement';

afterEach(() => {
  vi.unstubAllGlobals();
});

function tile(front: string, back: string): GObjectData {
  return {
    Name: 'Custom_Tile',
    CustomImage: { ImageURL: front, ImageSecondaryURL: back, CustomTile: { Type: 2, Stackable: true } },
    Transform: { posX: 0, posY: 0, posZ: 0, rotX: 0, rotY: 180, rotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

function fixture() {
  const random = vi.fn((_count: number) => 1);
  const api = createDiscoveries({
    pieces: {
      printUrl: (path) => 'https://dune.zone/' + path,
      model: (path) => path,
      bag: vi.fn(),
      boardToken: (token, size = 1) => {
        token.Transform.scaleX = size * 0.4;
      },
    },
    medal: {
      case: (_profile, path, _radius, tokens, back) => ({
        ...tile(path ?? '', back),
        Bag: { Order: 1 },
        ContainedObjects: tokens,
      }),
      drawSlot: vi.fn(),
    },
    vats: {
      decksAngle: 0,
      drawStep: 1,
      drawRadius: 20,
      outer: 21,
      pose: (angle, radius) => [angle, 0.5, radius, 0] as LuaMultiReturn<[number, number, number, number]>,
    },
    random,
    matches: vi.fn(),
  }) satisfies PlacementServices['discoveries'];
  const shared: GObjectData[] = [];
  const plan: GObjectData[] = [];
  function disc(front: string, back: string, backKey: string, physicalSize = 1) {
    const supply = { asset: { type: 'token-disc', data: { backKey, physicalSize } }, front, back };
    const token = tile(front, 'resolved/' + back);
    api.collect(shared, token, supply, 'discovery');
    return token;
  }
  return { ...api, disc, random, cases: plan, finish: () => api.plan(plan, shared) };
}

const fremen = '/vector/emblem/fremen.svg';

test('a revised back keeps the original case artwork and reserves space for the largest copy', () => {
  const { disc, random, finish, cases } = fixture();
  const a = disc('a', 'gold?v=1', fremen);
  const b = disc('b', 'gold?v=2', fremen, 2);
  const c = disc('c', 'gold', fremen);
  expect(finish()).toEqual({ [fremen]: { tag: 'dz:draw:discovery:1', radius: 0.8 } });
  expect(random.mock.calls).toEqual([[3], [2]]);
  expect(cases).toHaveLength(1);
  expect(cases[0]).toMatchObject({
    Nickname: 'Hiereg tokens',
    CustomImage: { ImageSecondaryURL: 'resolved/gold?v=1' },
    Bag: { Order: 2 },
  });
  expect(cases[0].ContainedObjects).toEqual([b, c, a]);
});

test('one emblem on three different backs stays ambiguous even after the second collision', () => {
  const { disc, finish, cases } = fixture();
  for (const back of ['gold', 'silver', 'copper']) {
    disc('secret', back, fremen);
  }
  expect(finish()).toEqual({ [fremen]: false });
  expect(cases.map((data) => data.Nickname)).toEqual(['Discovery tokens', 'Discovery tokens', 'Discovery tokens']);
});

test('two keys on the same back point at one unnamed pile and share a reservation count', () => {
  const { disc, finish, cases, reserve } = fixture();
  disc('a', 'gold', fremen);
  disc('b', 'gold', 'homebrew');
  const play = { discoveryCases: finish() };
  const reserved = {};
  const bag = { getGMNotes: () => cases[0].GMNotes, getPosition: () => ({ y: 1 }), getQuantity: () => 2 };
  vi.stubGlobal('$multi', (...values: unknown[]) => values);
  vi.stubGlobal('getObjects', () => [bag]);
  expect(cases[0].Nickname).toBe('Discovery tokens');
  expect(reserve(play, fremen, reserved)).toEqual([bag, 0.4]);
  expect(reserve(play, 'homebrew', reserved)).toEqual([bag, 0.4]);
  expect(reserve(play, fremen, reserved)).toEqual([]);
  expect(reserved).toEqual({ 'dz:draw:discovery:1': 2 });
});

test('legacy loose tokens wait through setup and any phase inserted before the first Spice Blow', () => {
  const steps = [{ kind: 'storm' }];
  const phases = [{ id: 'spice-blow', before: 'storm' }, { id: 'storm' }, { id: 'spice-blow' }];
  expect(reachedSpice({ opening: { steps, index: 1 } })).toBe(false);
  expect(reachedSpice({ opening: { steps, index: 2 } })).toBe(true);
  expect(reachedSpice({ phases, phaseStep: 1 })).toBe(false);
  expect(reachedSpice({ phases, phaseStep: 2 })).toBe(true);
  expect(reachedSpice({ phases: [{ id: 'storm' }] })).toBe(true);
});

test('docking exposes cases while loose legacy tokens still wait for their phase', () => {
  const { defer } = fixture();
  for (const tag of ['dz:draw:tech', 'dz:draw:discovery:01']) {
    expect(defer({}, tag)).toBe(true);
    expect(defer({}, tag, true)).toBe(false);
  }
  const loose = 'dz:discovery:0';
  expect(defer({}, loose, true)).toBe(loose);
  expect(defer({ discoveriesShown: true }, loose)).toBe(false);
  for (const tag of [undefined, 'dz:discovery:', 'dz:draw:discovery:1:2', 'dz:discovery:+1', 'dz:draw-slot:1']) {
    expect(defer({}, tag)).toBeUndefined();
  }
});
