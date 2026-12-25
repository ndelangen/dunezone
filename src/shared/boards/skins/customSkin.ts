import { z } from 'zod';

import { canonicalJson } from '../../canonicalJson';
import { sha256Hex } from '../../sha256';
import { isUserImageDeliveryOriginUrl } from '../../user-images/contract';
import { boardSkinTextureSchema } from '../skinTexture';
import { terrainTextures } from './bakeCustomSkinPixels';
import { CUSTOM_SKIN_BAKE_REVISION } from './skinBasics';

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

/** The stored data of a `skin` Asset. */
export const CustomSkinAsset = z.strictObject({
  name: z.string().trim().min(1).max(128),
  textures: customSkinTexturesSchema,
});

export type CustomSkin = z.infer<typeof CustomSkinAsset>;

/** The address of each terrain's image: all of a skin that naming or painting its look reads, and what a game keeps of it. */
export type CustomSkinLook = Readonly<{
  sand: { url: string };
  rock: { url: string };
  stronghold: { url: string };
  polar?: { url: string };
}>;

/**
 * Names a skin's look: two skins painting every terrain with the same images share it, and any change of image gives a new one.
 * The skin's name and the addresses the creator pasted are left out, since neither changes a pixel.
 * Delivery URLs are content-addressed, so the URL alone stands for the image.
 */
export function customSkinLookHash(textures: CustomSkinLook): string {
  return sha256Hex(JSON.stringify(terrainTextures(textures).map(({ url }) => url)));
}

/**
 * Names the published image of one custom skin on one board: the board's skin fingerprint (skinFingerprint) with the skin's look.
 * Boards with equal outlines and skins with equal images share it, and a new outline, image or bake gives a new one, so the image is published under it and never overwritten, as a built-in skin's is under its fingerprint.
 */
export function customSkinImageId(fingerprint: string, lookHash: string): string {
  return sha256Hex(canonicalJson({ revision: CUSTOM_SKIN_BAKE_REVISION, fingerprint, look: lookHash }));
}
