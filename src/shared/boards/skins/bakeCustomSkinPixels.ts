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

/** The canvas and publisher supply RGBA pixels. Row 0 is the top of the image. */
export type DecodedTexture = Readonly<{ width: number; height: number; pixels: Uint8Array | Uint8ClampedArray }>;

/**
 * Paints each pixel of the board's fields with its terrain's texture, as RGBA bytes in the fields' own layout (row 0 the map's top).
 * Textures tile from the top-left corner of the board's SKIN_IMAGE_SIZE square, one texture pixel to one board pixel at that size;
 * a smaller field samples the same layout more coarsely, so a preview and the published image agree.
 * A pixel outside every territory is left transparent, for the board underneath to show.
 * Pure arithmetic over decoded bytes, so the publisher and the browser can both run it.
 */
export function bakeCustomSkinPixels(
  fields: Pick<SkinFields, 'size' | 'types'>,
  textures: PerTerrain<DecodedTexture>
): Uint8Array {
  const out = new Uint8Array(fields.size * fields.size * 4);
  paintCustomSkinPixels(fields, terrainTextures(textures), out);
  return out;
}

/** Leave missing terrain layers untouched so a Worker can decode and paint one image at a time. */
export function paintCustomSkinPixels(
  { size, types }: Pick<SkinFields, 'size' | 'types'>,
  byTerrain: readonly (DecodedTexture | undefined)[],
  out: Uint8Array
): void {
  const scale = SKIN_IMAGE_SIZE / size;
  for (let row = 0; row < size; row++) {
    const boardRow = Math.floor((row + 0.5) * scale);
    for (let column = 0; column < size; column++) {
      const index = row * size + column;
      const type = types[index];
      if (type < 0 || !byTerrain[type]) {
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
}
