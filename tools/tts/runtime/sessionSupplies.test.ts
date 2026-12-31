import { expect, test } from 'vite-plus/test';

import { assetPath, chooseStorm } from './sessionSupplies';

test('catalogue paths allow digits only in the slug and reject separators and empty names', () => {
  expect(assetPath({ type: 'token-disc', slug: 'Spice-2' })).toBe('assets/token-disc/Spice-2');
  for (const [type, slug] of [
    ['', 'a'],
    ['deck', ''],
    ['card2', 'a'],
    ['deck', 'a_b'],
    ['deck', '../a'],
  ]) {
    expect(() => assetPath({ type, slug })).toThrow('Invalid asset reference.');
  }
});

const custom = { slot: 'custom', asset: { type: 'deck', slug: 'weather' } };
const storm = { slot: 'storm', asset: { type: 'deck', slug: 'forecast', name: 'Forecast' } };
const card = { asset: { type: 'card-storm' } };
const other = { asset: { type: 'card-spice' } };
const data = { [assetPath(custom.asset)]: { members: [card] } };

test('an explicit storm deck beats an earlier custom deck even when publication checks still need to run', () => {
  for (const publication of [
    undefined,
    { members: [] },
    { members: [other], membersTruncated: true },
    { members: [card] },
  ]) {
    const issues: string[] = [];
    expect(chooseStorm([custom, storm], { ...data, [assetPath(storm.asset)]: publication }, issues)).toBe(storm);
    expect(issues).toEqual([]);
  }
});

test('a mixed storm deck yields to the first complete custom storm deck', () => {
  const mixed = { members: [card, other] };
  const partial = { slot: 'custom', asset: { type: 'deck', slug: 'incomplete' } };
  const publications = {
    ...data,
    [assetPath(partial.asset)]: { members: [card], membersTruncated: true },
    [assetPath(storm.asset)]: mixed,
  };
  const issues: string[] = [];
  expect(chooseStorm([partial, custom, storm, { ...custom }], publications, issues)).toBe(custom);
  expect(issues).toEqual(['Skipped Forecast. The storm deck needs storm cards only.']);
  expect(chooseStorm([partial, storm], publications, [])).toBeUndefined();
});
