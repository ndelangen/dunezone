import { outlineBoard, skinFields } from '@shared/boards/skins/boardFields';
import { bakeCustomSkinPixels } from '@shared/boards/skins/customSkin';
import type { CustomSkinTextures, DecodedTexture } from '@shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';

/**
 * One texture image as RGBA bytes, read back off a canvas.
 * Our stored images allow cross-origin reads, so the canvas stays readable;
 * one that does not, or fails to load, throws.
 */
export async function decodeSkinTexture(url: string): Promise<DecodedTexture> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await image.decode();
  const sheet = document.createElement('canvas');
  sheet.width = image.naturalWidth;
  sheet.height = image.naturalHeight;
  const context = sheet.getContext('2d', { willReadFrequently: true });
  if (!context) {
    throw new Error('The texture could not be read');
  }
  context.drawImage(image, 0, 0);
  const { width, height, data } = context.getImageData(0, 0, sheet.width, sheet.height);
  return { width, height, pixels: data };
}

/**
 * A custom skin painted over a board's outline at the published size, as RGBA bytes (bakeCustomSkinPixels).
 * The publisher's capture page draws the published images this way.
 */
export async function drawCustomSkinPixels(
  outline: SkinOutline,
  textures: CustomSkinTextures,
  signal: AbortSignal
): Promise<Uint8Array> {
  const [sand, rock, stronghold, polar] = await Promise.all([
    decodeSkinTexture(textures.sand.url),
    decodeSkinTexture(textures.rock.url),
    decodeSkinTexture(textures.stronghold.url),
    textures.polar ? decodeSkinTexture(textures.polar.url) : undefined,
  ]);
  signal.throwIfAborted();
  const fields = skinFields(outlineBoard(outline), SKIN_IMAGE_SIZE, BOARD_RADIUS);
  return bakeCustomSkinPixels(fields, { sand, rock, stronghold, polar });
}
