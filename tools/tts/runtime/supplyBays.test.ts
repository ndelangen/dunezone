import { afterEach, expect, test, vi } from 'vite-plus/test';

import { createSupplyBays } from './supplyBays';
import { dealSpot, stage, treacherySpot } from './supplyLayout';
import type { Shared, SupplyStage } from './supplyLayout';

afterEach(() => {
  vi.unstubAllGlobals();
});

function data(tag: string, x = 0, z = 0): GObjectData {
  return {
    Name: 'Deck',
    GMNotes: tag,
    Transform: { posX: x, posY: 1.15, posZ: z, rotX: 0, rotY: 180, rotZ: 180, scaleX: 1, scaleY: 1, scaleZ: 1 },
  };
}

function fixture() {
  let visible: SupplyStage = 'none';
  const bays = createSupplyBays({
    bankX: 10,
    bankZ: 11,
    bankData: () => data('dz:bank'),
    case: (contents) => ({ ...data('dz:case', 0, 7), ContainedObjects: contents }),
    model: (path) => path,
    url: (path) => path,
    tint: () => ({ r: 0, g: 0, b: 0, a: 1 }),
    ink: '#123456',
    onlyFor: vi.fn(),
    update: vi.fn(),
    sync: vi.fn(),
    shown: () => visible,
    publicDraw: (piece) => piece?.is_face_down === true,
    drawOccupied: () => false,
  });
  return {
    ...bays,
    show: (next: SupplyStage) => {
      visible = next;
    },
  };
}

test('the first deck in each slot wins even when an expansion shares its weather tag', () => {
  const { plan } = fixture();
  const expansion = { ...data('dz:supply:spice|{}'), supplySlot: 'spiceExtras' };
  const main = data('dz:supply:spice|{}');
  const duplicate = data('dz:supply:spice');
  const draw = { ...data('dz:supply:treachery'), ContainedObjects: [data('old')] };
  const fate = { ...data('dz:supply:fate'), ContainedObjects: [data('old')] };
  const queue: GObjectData[] = [];
  plan(queue, [expansion, main, duplicate, draw, fate], { front: 'spice' }, (target, piece, x, z) => {
    piece.Transform.posX = x;
    piece.Transform.posZ = z;
    target.push(piece);
  });
  expect(queue.map((piece) => [piece.GMNotes, piece.Transform.posX, piece.Transform.posZ])).toEqual([
    [main.GMNotes, 19.03, 6.68],
    [draw.GMNotes, -19.03, 3.34],
    ['dz:case', 0, 7],
    ['dz:bank', 10, 11],
  ]);
  expect(queue[0]).toBe(main);
  expect(queue[2].ContainedObjects).toEqual([expansion, duplicate, fate]);
  expect(expansion).not.toHaveProperty('supplySlot');
  expect(draw.ContainedObjects[0].GMNotes).toBe(draw.GMNotes);
  expect(fate.ContainedObjects[0].GMNotes).toBe(fate.GMNotes);
});

test('discovery draws still need an empty case', () => {
  const shared: Shared = [];
  shared.draws = {};
  const queue: GObjectData[] = [];
  fixture().plan(queue, shared, { front: 'spice' }, (target, piece) => target.push(piece));
  expect(queue[0]).toMatchObject({ GMNotes: 'dz:case', ContainedObjects: [] });
});

test('the deal reveals only treachery until the next step, including an inserted prediction', () => {
  const steps = [
    { kind: 'traitors' },
    { kind: 'forces', before: 'forces' },
    { kind: 'treachery' },
    { kind: 'prediction', before: 'forces' },
    { kind: 'forces' },
  ];
  expect([1, 2, 3, 4, 5, 6].map((index) => stage({ opening: { steps, index } }))).toEqual([
    'none',
    'none',
    'treachery',
    'all',
    'all',
    'all',
  ]);
  expect(stage({ opening: { steps: [{ kind: 'forces' }, { kind: 'treachery' }], index: 2 } })).toBe('all');
  expect(stage({ opening: { steps: [{ kind: 'storm' }] } })).toBe('all');
  expect(stage({})).toBe('all');
});

test('a ninth crest shifts both deals and Fate leaves room to the left', () => {
  const players = Array.from({ length: 8 }, (_, i) => ({ seat: i + 1, count: 1 }));
  const opening = { players, steps: [{ kind: 'treachery' }], index: 1, fate: true };
  expect(treacherySpot({ opening })).toEqual([-1.38, 1.15, 4]);
  players.push({ seat: 9, count: 1 });
  expect(dealSpot(opening, 1.38)).toEqual([1.38, 1.15, 5.25]);
  expect(treacherySpot({ opening })).toEqual([-1.38, 1.15, 5.25]);
  opening.index++;
  expect(treacherySpot({ opening })).toEqual([-19.03, 0.96, 3.34]);
});

test('only hidden supplies at their home positions wait under the felt', () => {
  const { show, defer } = fixture();
  const play = { opening: {} };
  const draw = data('dz:supply:treachery', -19.03, 3.34);
  const spice = data('dz:supply:spice|{}', 19.04, 6.74);
  expect(defer(play, draw)).toBe(true);
  expect(defer({}, draw)).toBeUndefined();
  expect(defer(play, data('dz:supply:storm', 19.03, -3.24))).toBe(false);
  expect(defer(play, data('dz:supply:fate', -19.03, 3.34))).toBeUndefined();
  show('treachery');
  expect(defer(play, draw)).toBe(false);
  expect(defer(play, spice)).toBe(true);
  show('all');
  expect(defer(play, spice)).toBe(false);
});

test('restoring an interrupted deal shuffles the public deck once at its destination', () => {
  const { landed } = fixture();
  const deck = { type: 'Deck', is_face_down: true, getPosition: () => ({ x: -19.03, z: 3.34 }), shuffle: vi.fn() };
  vi.stubGlobal('getObjectFromGUID', () => deck);
  const opening = { shuffleOnArrival: 'draw' };
  landed(opening);
  landed(opening);
  expect(opening.shuffleOnArrival).toBeUndefined();
  deck.is_face_down = false;
  landed({ shuffleOnArrival: 'draw' });
  deck.is_face_down = true;
  deck.getPosition = () => ({ x: 0, z: 4 });
  landed({ shuffleOnArrival: 'draw' });
  expect(deck.shuffle).toHaveBeenCalledTimes(1);
});
