/*
 * The few names the rest of the app needs about board skins, with no imports of their own,
 * so the publication targets and renderer revisions can name skins without pulling the drawing code into the startup bundle.
 */

export const SKINS = ['gf9', 'fancy', 'treachery'] as const;
export type Skin = (typeof SKINS)[number];

/** The terrain types a skin tells apart, in the order the drawing indexes them. */
export const TERRAIN_TYPES = ['sand', 'rock', 'stronghold', 'polar'] as const;

/**
 * The version of the skin drawing: bump it whenever the drawn pixels change for the same board.
 * It is part of every fingerprint, so a bump gives every board new image addresses and the old images are never mistaken for new ones.
 */
export const SKIN_DRAWING_REVISION = 1;

/**
 * The version of a custom skin's bake (bakeCustomSkinPixels): bump it whenever it paints other pixels from the same textures.
 * It is part of every custom skin image's id (customSkinImageId), so a bump gives every image a new address.
 */
export const CUSTOM_SKIN_BAKE_REVISION = 1;

/** Pixels along each side of a skin image, which is the size the table has always baked. */
export const SKIN_IMAGE_SIZE = 2048;
