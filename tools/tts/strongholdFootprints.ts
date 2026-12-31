import { readFileSync } from 'node:fs';

import ConvexHull from 'jsts/org/locationtech/jts/algorithm/ConvexHull.js';
import Coordinate from 'jsts/org/locationtech/jts/geom/Coordinate.js';
import GeometryFactory from 'jsts/org/locationtech/jts/geom/GeometryFactory.js';
import type Polygon from 'jsts/org/locationtech/jts/geom/Polygon.js';
import { DOMParser } from 'linkedom';

import { linkedomDom } from '../../scripts/generate-vectors';
import { outlineShapes } from '../../scripts/tts/outlines';
import { normalizeSvg } from '../../src/shared/vectorNormalize';

/**
 * A bounding square wastes the space above the skyline.
 * Give Lua just the outermost vertices of each printed stronghold, including its pale stroke.
 */
export function strongholdFootprints() {
  Object.assign(globalThis, { DOMParser });
  const result: Record<string, [number, number][]> = {};
  for (const symbol of ['icon/city', 'icon/seitch', 'decal/metro']) {
    const source = readFileSync(new URL('../../media/vector/' + symbol + '.svg', import.meta.url), 'utf8');
    const shapes = outlineShapes(normalizeSvg(source, linkedomDom), symbol.startsWith('decal/') ? 2 : 6);
    const points = shapes.flatMap((shape) => shape.getPoints().map(({ x, y }) => new Coordinate(x, y)));
    const hull = new ConvexHull(points, new GeometryFactory()).getConvexHull() as Polygon;
    const ring: Coordinate[] = hull.getCoordinates();
    result['/obj/' + symbol + '.obj'] = ring.slice(1).map(({ x, y }) => [Math.round(x * 1000) - 50000, 50000 - Math.round(y * 1000)]);
  }
  return result;
}
