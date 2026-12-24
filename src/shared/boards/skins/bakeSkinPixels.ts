import type { Board } from '../schema';
import { boardEdgeFieldBytes, EDGE_FIELD_SIZE, terrainTypeGrid } from './boardFields';
import type { Skin, Surface } from './skinLayers';
import { skinSurface } from './skinLayers';

/*
 * A board skin drawn on the CPU into RGBA bytes the table's paint material reads (boardSkins.ts):
 * red is the shading over two (so mid-grey is "no change"), green and blue the tilted normal's x and z around a half.
 * Row 0 is the board's far side (the map's top), as the table reads the texture.
 */

/** How the bake writes shading: over two, so 1 is mid-grey (SHADE_RANGE in boardSkins.ts). */
const SHADE_RANGE = 2;
/* The finite-difference step and the key light's direction and reach. */
const STEP = 0.006;
const TO_LIGHT_X = -0.62 * 0.02;
const TO_LIGHT_Z = 0.78 * 0.02;

export type SkinBakeOptions = Readonly<{
  /** Pixels along each side; the table bakes 2048. */
  size: number;
  /** The board's radius in table units (BOARD_RADIUS). */
  boardRadius: number;
  /** Only these rows, first included and last not, so several workers can each draw a band; the whole image by default. */
  rows?: readonly [number, number];
}>;

const toByte = (value: number) => Math.round((value < 0 ? 0 : value > 1 ? 1 : value) * 255);

export function bakeSkinPixels(
  board: Board,
  skin: Skin,
  { size, boardRadius, rows = [0, size] }: SkinBakeOptions
): Uint8Array {
  const types = terrainTypeGrid(board, size);
  const edges = boardEdgeFieldBytes(board, boardRadius);
  const n = EDGE_FIELD_SIZE;
  /* The edge field read as a linearly filtered texture, clamped at its edges, at a point of the board plane. */
  let typeEdge = 0;
  let territoryEdge = 0;
  const sampleEdges = (x: number, z: number) => {
    const u = Math.min(Math.max((x / (2 * boardRadius) + 0.5) * n - 0.5, 0), n - 1);
    const v = Math.min(Math.max((z / (2 * boardRadius) + 0.5) * n - 0.5, 0), n - 1);
    const i0 = Math.floor(u);
    const j0 = Math.floor(v);
    const i1 = Math.min(i0 + 1, n - 1);
    const j1 = Math.min(j0 + 1, n - 1);
    const fu = u - i0;
    const fv = v - j0;
    const at = (field: Uint8Array) =>
      ((field[j0 * n + i0] * (1 - fu) + field[j0 * n + i1] * fu) * (1 - fv) +
        (field[j1 * n + i0] * (1 - fu) + field[j1 * n + i1] * fu) * fv) /
      255;
    typeEdge = at(edges.type);
    territoryEdge = at(edges.territory);
  };

  const [firstRow, endRow] = rows;
  const out = new Uint8Array((endRow - firstRow) * size * 4);
  const surface: Surface = { shade: 1, height: 0 };
  const pixel = (2 * boardRadius) / size;
  for (let row = firstRow; row < endRow; row++) {
    const z = -boardRadius + (row + 0.5) * pixel;
    for (let column = 0; column < size; column++) {
      const type = types[row * size + column];
      const index = (row - firstRow) * size + column;
      if (type < 0) {
        /* Mid-grey: no change under the shading and a flat normal, where no territory lies. */
        out.fill(128, index * 4, index * 4 + 3);
        out[index * 4 + 3] = 255;
        continue;
      }
      const t = type as 0 | 1 | 2 | 3;
      const x = -boardRadius + (column + 0.5) * pixel;
      const heightAt = (dx: number, dz: number) => {
        sampleEdges(x + dx, z + dz);
        skinSurface(surface, skin, t, x + dx, z + dz, typeEdge, territoryEdge, false);
        return surface.height;
      };
      const hx = heightAt(STEP, 0);
      const hz = heightAt(0, STEP);
      const hLight = heightAt(TO_LIGHT_X, TO_LIGHT_Z);
      sampleEdges(x, z);
      skinSurface(surface, skin, t, x, z, typeEdge, territoryEdge, true);
      const { shade, height } = surface;
      const dx = (hx - height) / STEP;
      const dz = (hz - height) / STEP;
      const length = Math.hypot(dx, 1, dz);
      const shadow = smoothstep(0.003, 0.015, hLight - height);
      out[index * 4] = toByte((shade * (1 - shadow * 0.4)) / SHADE_RANGE);
      out[index * 4 + 1] = toByte((-dx / length) * 0.5 + 0.5);
      out[index * 4 + 2] = toByte((-dz / length) * 0.5 + 0.5);
      out[index * 4 + 3] = 255;
    }
  }
  return out;
}

function smoothstep(low: number, high: number, x: number) {
  const t = Math.min(Math.max((x - low) / (high - low), 0), 1);
  return t * t * (3 - 2 * t);
}
