import type { SkinFields } from './boardFields';
import { SKIN_IMAGE_SIZE, TERRAIN_TYPES } from './skinBasics';

/*
 * A custom skin's painting, apart from the skin's schema (customSkin.ts),
 * so a worker or a public page that only paints loads this arithmetic and nothing else.
 */

/** One thing per terrain a skin paints; polar may be left out, and is then painted as sand. */
export type PerTerrain<T> = Readonly<{ sand: T; rock: T; stronghold: T; polar?: T }>;

/** The texture each terrain is painted with, in TERRAIN_TYPES order, polar falling back to sand. */
export function terrainTextures<T>(textures: PerTerrain<T>): readonly T[] {
  return TERRAIN_TYPES.map((terrain) => textures[terrain] ?? textures.sand);
}

/** One decoded texture: RGBA bytes, row 0 at the image's top, as a canvas's ImageData or a decoder hands them over. */
export type DecodedTexture = Readonly<{ width: number; height: number; pixels: Uint8Array | Uint8ClampedArray }>;

/**
 * Paints each pixel of the board's fields with its terrain's texture, as RGBA bytes in the fields' own layout (row 0 the map's top).
 * Textures tile from the top-left corner of the board's SKIN_IMAGE_SIZE square, one texture pixel to one board pixel at that size;
 * a smaller field samples the same layout more coarsely, so a preview and the published image agree.
 * A pixel outside every territory is left transparent, for the board underneath to show.
 * Pure arithmetic over decoded bytes, so the publisher and the browser can both run it.
 */
export function bakeCustomSkinPixels(
  { size, types }: Pick<SkinFields, 'size' | 'types'>,
  textures: PerTerrain<DecodedTexture>
): Uint8Array {
  const byTerrain = terrainTextures(textures);
  const out = new Uint8Array(size * size * 4);
  const scale = SKIN_IMAGE_SIZE / size;
  for (let row = 0; row < size; row++) {
    const boardRow = Math.floor((row + 0.5) * scale);
    for (let column = 0; column < size; column++) {
      const index = row * size + column;
      const type = types[index];
      if (type < 0) {
        continue;
      }
      const { width, height, pixels } = byTerrain[type];
      const source = ((boardRow % height) * width + (Math.floor((column + 0.5) * scale) % width)) * 4;
      out[index * 4] = pixels[source];
      out[index * 4 + 1] = pixels[source + 1];
      out[index * 4 + 2] = pixels[source + 2];
      out[index * 4 + 3] = 255;
    }
  }
  return out;
}
