import { z } from 'zod';

import { canonicalJson } from '../../canonicalJson';
import { sha256Hex } from '../../sha256';
import { isUserImageDeliveryOriginUrl } from '../../user-images/contract';
import { boardSkinTextureSchema } from '../skinTexture';
import type { SkinFields } from './boardFields';
import { CUSTOM_SKIN_BAKE_REVISION, SKIN_IMAGE_SIZE, TERRAIN_TYPES } from './skinBasics';

/*
 * A custom board skin: a creator's own image for each terrain, which the board takes its colours from.
 * Unlike the built-in skins, which only shade the board's own colours, the image IS the texture.
 */

/** A texture as a skin stores it: only ever one we rehosted and serve ourselves, never the address the creator pasted. */
const storedTextureSchema = boardSkinTextureSchema.extend({
  url: boardSkinTextureSchema.shape.url.refine(
    isUserImageDeliveryOriginUrl,
    'Store the texture image before saving the skin'
  ),
});

/** Polar is optional: a skin without one paints polar territories with its sand. */
const customSkinTexturesSchema = z.strictObject({
  sand: storedTextureSchema,
  rock: storedTextureSchema,
  stronghold: storedTextureSchema,
  polar: storedTextureSchema.optional(),
});

export type CustomSkinTextures = z.infer<typeof customSkinTexturesSchema>;

/** The stored data of a `skin` Asset. */
export const CustomSkinAsset = z.strictObject({
  name: z.string().trim().min(1).max(128),
  textures: customSkinTexturesSchema,
});

export type CustomSkin = z.infer<typeof CustomSkinAsset>;

/** The texture each terrain is painted with, in TERRAIN_TYPES order, polar falling back to sand. */
function terrainTextures<T>(textures: Readonly<{ sand: T; rock: T; stronghold: T; polar?: T }>): readonly T[] {
  return TERRAIN_TYPES.map((terrain) => textures[terrain] ?? textures.sand);
}

/**
 * Names a skin's look: two skins painting every terrain with the same images share it, and any change of image gives a new one.
 * The skin's name and the addresses the creator pasted are left out, since neither changes a pixel.
 * Delivery URLs are content-addressed, so the URL alone stands for the image.
 */
export function customSkinLookHash(textures: CustomSkinTextures): string {
  return sha256Hex(JSON.stringify(terrainTextures(textures).map(({ url }) => url)));
}

/**
 * Names the published image of one custom skin on one board: the board's skin fingerprint (skinFingerprint) with the skin's look.
 * Boards with equal outlines and skins with equal images share it, and a new outline, image or bake gives a new one, so the image is published under it and never overwritten, as a built-in skin's is under its fingerprint.
 */
export function customSkinImageId(fingerprint: string, lookHash: string): string {
  return sha256Hex(canonicalJson({ revision: CUSTOM_SKIN_BAKE_REVISION, fingerprint, look: lookHash }));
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
  textures: Readonly<{ sand: DecodedTexture; rock: DecodedTexture; stronghold: DecodedTexture; polar?: DecodedTexture }>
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
