import { CENTER, RADIUS } from '../boardFrame';
import type { Point } from '../schema';
import { TERRAIN_TYPES } from './skinBasics';

/*
 * Territories as a grid of pixels, from their rings alone.
 * Working the rings out of a board takes the geometry library; filling them does not, so a page that already has the rings draws a board without it.
 * Pixel (i, j) of a grid of `size` covers the board's square from its top-left corner, row j going down the map.
 */

/** A territory's outline: its outer ring and the rings of what it encloses. */
export type GridTerritory = Readonly<{ rings: readonly (readonly Point[])[] }>;

/**
 * Each pixel's territory, as an index into `faces` plus one (0 outside every territory), sampled at the pixel's centre.
 * Rings fill even-odd, and a later territory paints over an earlier one, as a canvas fill in order would.
 */
export function territoryLabels(faces: readonly GridTerritory[], size: number, atCorners = false): Int32Array {
  const labels = new Int32Array(size * size);
  /* At corners, the `size` samples sit on the pixel corners of a grid one smaller. */
  const scale = (atCorners ? size - 1 : size) / (RADIUS * 2);
  const offset = atCorners ? -0.5 : 0;
  const crossings: number[] = [];
  faces.forEach((face, index) => {
    const label = index + 1;
    const { rings } = face;
    let top = Infinity;
    let bottom = -Infinity;
    for (const ring of rings) {
      for (const [, y] of ring) {
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    const firstRow = Math.max(0, Math.floor((top - (CENTER[1] - RADIUS)) * scale - 0.5 - offset));
    const lastRow = Math.min(size - 1, Math.ceil((bottom - (CENTER[1] - RADIUS)) * scale - 0.5 - offset));
    for (let row = firstRow; row <= lastRow; row++) {
      const y = CENTER[1] - RADIUS + (row + 0.5 + offset) / scale;
      crossings.length = 0;
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [ax, ay] = ring[i];
          const [bx, by] = ring[j];
          if (ay > y !== by > y) {
            crossings.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
          }
        }
      }
      crossings.sort((a, b) => a - b);
      for (let k = 0; k + 1 < crossings.length; k += 2) {
        /* Pixel centres x with crossings[k] <= x < crossings[k + 1]. */
        const from = Math.max(0, Math.ceil((crossings[k] - (CENTER[0] - RADIUS)) * scale - 0.5 - offset));
        const to = Math.min(size - 1, Math.ceil((crossings[k + 1] - (CENTER[0] - RADIUS)) * scale - 0.5 - offset) - 1);
        labels.fill(label, row * size + from, row * size + to + 1);
      }
    }
  });
  return labels;
}

/**
 * Each pixel's terrain type as an index into TERRAIN_TYPES, or -1 outside every territory.
 * The territories are in the board's own order, since a later one paints over an earlier one.
 */
export function terrainTypeGrid(
  territories: readonly (GridTerritory & Readonly<{ type: (typeof TERRAIN_TYPES)[number] }>)[],
  size: number
): Int8Array {
  const labels = territoryLabels(territories, size);
  const typeOfLabel = Int8Array.from([-1, ...territories.map(({ type }) => TERRAIN_TYPES.indexOf(type))]);
  /* TypedArray.from with a callback materialises all four million labels as JS values on V8. */
  const types = new Int8Array(labels.length);
  for (let i = 0; i < labels.length; i++) {
    types[i] = typeOfLabel[labels[i]];
  }
  return types;
}
