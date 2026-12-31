import { expect, test } from 'vite-plus/test';

import { createInlay } from './inlay';

const inlay = createInlay({
  version: 'test',
  seats: () => ['Red', 'Blue'],
  table: { scale: () => 1, station: () => ({ x: 0, z: 0 }) },
  pieces: {
    model: (path) => path,
    tint: (color) => ({ r: color === 'dark' ? 0.085 : 1, g: 0, b: 0, a: 1 }),
  },
});

test('a kit can override the colour and the emblem independently', () => {
  const variant = { emblemObj: '/obj/generic/choam.obj', color: '#b11b20' };
  const crest = '/obj/emblem/test_2-A.obj';
  expect(
    inlay.prepare([
      { seat: 4, variant, definition: { data: { themeColor: '#ffffff' }, emblemObj: '/obj/table/2.obj' } },
      { seat: 1, variant, definition: { data: {}, emblemObj: crest } },
      { seat: 3, variant: {}, definition: { data: {}, emblemObj: '/obj/generic/../bad.obj' } },
    ])
  ).toEqual([
    { seat: 4, emblemObj: variant.emblemObj, color: '#ffffff' },
    { seat: 1, emblemObj: crest, color: variant.color },
  ]);
});

test('felt limits bright colours and preserves contrast between dark ones', () => {
  const emblemObj = '/obj/emblem/atreides.obj';
  expect(inlay.model({ emblemObj, color: 'dark' }, 5)?.ColorDiffuse.r).toBeCloseTo(0.178);
  expect(inlay.model({ emblemObj, color: 'bright' }, 5)?.ColorDiffuse.r).toBeCloseTo(0.248);
});

test.each([
  undefined,
  false,
  '/obj/emblem/.obj',
  '/obj/icon/spice.obj',
  '/obj/table/2.obj',
  '/obj/emblem/atreides.obj?x',
  'https://example.com/obj/emblem/atreides.obj',
])('the inlay rejects %s as an emblem', (emblemObj) => {
  expect(inlay.model({ emblemObj }, 5)).toBeUndefined();
});
