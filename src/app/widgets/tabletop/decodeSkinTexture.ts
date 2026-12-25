import type { DecodedTexture } from '@shared/boards/skins/bakeCustomSkinPixels';

/**
 * One texture image as RGBA bytes, read back off a canvas.
 * Our stored images allow cross-origin reads, so the canvas stays readable;
 * one that does not, or fails to load, throws.
 * Kept apart from drawCustomSkinPixels so the skin preview on public pages shares it without the board geometry library.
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
