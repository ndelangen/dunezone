import { readFileSync } from 'node:fs';

import { DOMParser } from 'linkedom';
import { Vector2 } from 'three';
import { beforeAll, expect, test, vi } from 'vite-plus/test';

import { normalizeSvg } from '../../src/shared/vectorNormalize';
import { linkedomDom } from '../generate-vectors';
import { outlineShapes } from './outlines';

beforeAll(() => {
  vi.stubGlobal('DOMParser', DOMParser);
  return () => vi.unstubAllGlobals();
});

test('both sides of an off-centre spire get the same stroke as the base', () => {
  const svg = '<svg viewBox="0 0 100 100"><path d="M5 80H20V10H24V80H95V90H5Z"/></svg>';
  const [outline] = outlineShapes(svg, 6);
  const corners = outline!.getPoints();
  for (const [x, y] of [
    [17.65, 10],
    [26.35, 10],
    [20, 7.65],
    [5, 92.35],
    [95, 92.35],
  ]) {
    expect(Math.min(...corners.map((p) => p.distanceTo(new Vector2(x, y))))).toBeLessThan(0.03);
  }
});

test('overlapping strokes form one surface and the opening inside the symbol stays clear', () => {
  const svg =
    '<svg viewBox="0 0 100 100"><path fill-rule="evenodd" d="M5 5H65V95H5Z M15 15V85H55V15Z"/><path d="M68 5H95V95H68Z"/></svg>';
  const shapes = outlineShapes(svg, 2);
  expect(shapes).toHaveLength(1);
  expect(shapes[0]!.holes).toHaveLength(1);
  const inner = shapes[0]!.holes[0]!.getPoints();
  expect(Math.min(...inner.map((p) => p.x))).toBeCloseTo(17.35);
  expect(Math.max(...inner.map((p) => p.x))).toBeCloseTo(52.65);
});

test.each(['icon/city', 'icon/seitch', 'decal/metro', 'icon/diamond'])(
  'builds the outline from the authored %s',
  (symbol) => {
    const source = readFileSync(new URL('../../media/vector/' + symbol + '.svg', import.meta.url), 'utf8');
    const shapes = outlineShapes(normalizeSvg(source, linkedomDom), symbol.startsWith('decal/') ? 2 : 6);
    expect(shapes).toHaveLength(1);
    expect(shapes[0]!.holes).toHaveLength(symbol === 'icon/diamond' ? 1 : 0);
  }
);
