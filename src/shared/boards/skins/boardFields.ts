import { CENTER, RADIUS } from '../geometry';
import type { Board, Point } from '../schema';
import { boardTerritories } from '../territories';
import { TERRAIN_TYPES } from './skinBasics';
import type { SkinOutline } from './skinOutline';

/*
 * What a skin needs to know about a board, drawn without a canvas so a server can draw it:
 * which territory covers each pixel, and how far each pixel lies from a border.
 * Pixel (i, j) of a grid of `size` covers the board's square from its top-left corner, row j going down the map.
 */

/** The edge field's own size and reach. */
const EDGE_FIELD_SIZE = 512;
/** In board units, where the board's radius is BOARD_RADIUS. */
const EDGE_FIELD_REACH = 0.4;

type Faces = ReturnType<typeof boardTerritories>;

/**
 * Each pixel's territory, as an index into `faces` plus one (0 outside every territory), sampled at the pixel's centre.
 * Rings fill even-odd, and a later territory paints over an earlier one, as a canvas fill in order would.
 */
function territoryLabels(faces: Faces, size: number, atCorners = false): Int32Array {
  const labels = new Int32Array(size * size);
  /* At corners, the `size` samples sit on the pixel corners of a grid one smaller. */
  const scale = (atCorners ? size - 1 : size) / (RADIUS * 2);
  const offset = atCorners ? -0.5 : 0;
  const crossings: number[] = [];
  faces.forEach((face, index) => {
    const label = index + 1;
    const rings: Point[][] = face.rings;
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
 * This is what the table's geometry paints with its vertex colours, which is how the GPU skin tells the types apart.
 */
function terrainTypeGrid(board: Board, size: number): Int8Array {
  const faces = boardTerritories(board);
  const labels = territoryLabels(faces, size);
  const typeOfLabel = Int8Array.from([
    -1,
    ...faces.map((face) => TERRAIN_TYPES.indexOf(board.properties[face.key].type)),
  ]);
  return Int8Array.from(labels, (label) => typeOfLabel[label]);
}

/**
 * Each pixel's territory, matching what an antialiased canvas fill of the territories gives: a pixel wholly inside one territory takes it, one outside every territory is 0, and a pixel a border runs through takes the first labelled neighbour's territory (left, right, up, down), over three passes.
 * Whole coverage is judged from the pixel's four corners, sampled on a grid one larger than the field.
 */
function seamLabels(faces: Faces, n: number): Int32Array {
  const corners = territoryLabels(faces, n + 1, true);
  const labels = new Int32Array(n * n);
  for (let row = 0; row < n; row++) {
    for (let column = 0; column < n; column++) {
      const a = corners[row * (n + 1) + column];
      const same =
        a === corners[row * (n + 1) + column + 1] &&
        a === corners[(row + 1) * (n + 1) + column] &&
        a === corners[(row + 1) * (n + 1) + column + 1];
      labels[row * n + column] = same ? a : -1;
    }
  }
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < n * n; i++) {
      if (labels[i] !== -1) {
        continue;
      }
      const x = i % n;
      const candidates = [
        x > 0 ? i - 1 : -1,
        x < n - 1 ? i + 1 : -1,
        i >= n ? i - n : -1,
        i < n * (n - 1) ? i + n : -1,
      ];
      const found = candidates.find((c) => c >= 0 && labels[c] > 0);
      labels[i] = found === undefined ? -1 : labels[found];
    }
  }
  return labels;
}

/* One row's squared distance transform (Felzenszwalb and Huttenlocher), from f into d. */
function transform1d(f: Float64Array, d: Float64Array, v: Int32Array, z: Float64Array, n: number): void {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) {
      k++;
    }
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** Euclidean distance, in pixels, from each pixel to the nearest marked pixel. */
function distanceField(marked: Uint8Array, n: number): Float64Array {
  const grid = Float64Array.from(marked, (on) => (on ? 0 : 1e12));
  const f = new Float64Array(n);
  const d = new Float64Array(n);
  const v = new Int32Array(n);
  const z = new Float64Array(n + 1);
  for (const [step, stride] of [
    [n, 1],
    [1, n],
  ]) {
    for (let line = 0; line < n; line++) {
      const start = line * stride;
      for (let i = 0; i < n; i++) {
        f[i] = grid[start + i * step];
      }
      transform1d(f, d, v, z, n);
      for (let i = 0; i < n; i++) {
        grid[start + i * step] = d[i];
      }
    }
  }
  return grid.map(Math.sqrt);
}

/**
 * The board's edge field: per pixel, the distance to the nearest border between two terrain types (`type`) and to any territory border (`territory`), each in 0..1 of EDGE_FIELD_REACH and stored as bytes, as the table's texture holds them.
 * The board's rim is not a border.
 */
function boardEdgeFieldBytes(board: Board, boardRadius: number): { type: Uint8Array; territory: Uint8Array } {
  const n = EDGE_FIELD_SIZE;
  const faces = boardTerritories(board);
  const labels = seamLabels(faces, n);
  const typeOf = (label: number) => board.properties[faces[label - 1].key]?.type;
  const typeBorder = new Uint8Array(n * n);
  const territoryBorder = new Uint8Array(n * n);
  const mark = (i: number, other: number) => {
    if (Math.min(labels[i], labels[other]) > 0 && labels[other] !== labels[i]) {
      territoryBorder[i] = territoryBorder[other] = 1;
      if (typeOf(labels[other]) !== typeOf(labels[i])) {
        typeBorder[i] = typeBorder[other] = 1;
      }
    }
  };
  for (let i = 0; i < n * n; i++) {
    if (i % n < n - 1) {
      mark(i, i + 1);
    }
    if (i < n * (n - 1)) {
      mark(i, i + n);
    }
  }
  const pixelSize = (2 * boardRadius) / n;
  const toByte = (distance: number) => Math.round(Math.min(1, (distance * pixelSize) / EDGE_FIELD_REACH) * 255);
  return {
    type: Uint8Array.from(distanceField(typeBorder, n), toByte),
    territory: Uint8Array.from(distanceField(territoryBorder, n), toByte),
  };
}

/** Everything about a board that a skin's pixels read, worked out once so the drawing itself needs no geometry. */
export type SkinFields = Readonly<{
  /** Pixels along each side of `types`. */
  size: number;
  /** Each pixel's terrain type as an index into TERRAIN_TYPES, or -1 outside every territory. */
  types: Int8Array;
  /** The edge field, EDGE_FIELD_SIZE pixels along each side (boardEdgeFieldBytes). */
  edges: Readonly<{ type: Uint8Array; territory: Uint8Array }>;
}>;

export function skinFields(board: Board, size: number, boardRadius: number): SkinFields {
  return { size, types: terrainTypeGrid(board, size), edges: boardEdgeFieldBytes(board, boardRadius) };
}

/** The outline as the board the fields read, with blank territory details they never look at. */
export function outlineBoard(outline: SkinOutline): Board {
  return {
    nodes: outline.nodes,
    edges: outline.edges,
    properties: Object.fromEntries(
      Object.entries(outline.types).map(([key, type]) => [
        key,
        { name: key, id: key, type, insetLine: 'none', decals: [] },
      ])
    ),
  };
}
