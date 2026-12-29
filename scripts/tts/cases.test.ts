import { readFileSync } from 'node:fs';

import { DOMParser } from 'linkedom';
import { Box3, Raycaster, Vector3 } from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { beforeAll, expect, test, vi } from 'vite-plus/test';

import { svgToObj } from '../../src/shared/svgToObj';
import { normalizeSvg } from '../../src/shared/vectorNormalize';
import { linkedomDom } from '../generate-vectors';
import { caseSymbol } from './cases';

beforeAll(() => {
  vi.stubGlobal('DOMParser', DOMParser);
  return () => vi.unstubAllGlobals();
});

test.each(['worthless', 'spice'])('the %s symbol fits the case and keeps its original shape', (name) => {
  const svg = readFileSync(new URL('../../media/vector/icon/' + name + '.svg', import.meta.url), 'utf8');
  const depth = 10;
  const obj = svgToObj(normalizeSvg(svg, linkedomDom), {
    depth,
    curveSegments: 6,
    precision: 3,
    includeNormals: false,
  });
  const normalized = caseSymbol(obj, depth);
  const loader = new OBJLoader();
  const original = new Box3().setFromObject(loader.parse(obj)).getSize(new Vector3());
  const symbol = loader.parse(normalized);
  const bounds = new Box3().setFromObject(symbol);
  const size = bounds.getSize(new Vector3());

  expect(bounds.getCenter(new Vector3()).length()).toBeLessThan(0.000001);
  expect(Math.max(size.x, size.z)).toBe(2);
  expect(size.y).toBe(1);
  expect(size.z / size.x).toBeCloseTo(original.z / original.x, 5);
  expect(normalized.match(/^f .+$/gm)).toEqual(obj.match(/^f .+$/gm));

  const pick = (x: number) => new Raycaster(new Vector3(x, 1, 0), new Vector3(0, -1, 0)).intersectObject(symbol)[0];
  expect(pick(0.7)?.point.y).toBeCloseTo(0.5);
  expect(pick(0) === undefined).toBe(name === 'spice');
});
