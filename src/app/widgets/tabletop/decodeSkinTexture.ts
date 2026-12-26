import type { DecodedTexture } from '@shared/boards/skins/bakeCustomSkinPixels';

/**
 * How long an image may take to arrive and decode before it counts as failed.
 * Without one, an image whose host never answers would hold every skin preview queued behind it, and a table drawing that skin, forever.
 */
const SKIN_TEXTURE_DEADLINE_MS = 15_000;

/** Waits for the image to decode, or throws once the deadline passes, dropping its download. */
async function decoded(image: HTMLImageElement) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      image.src = '';
      reject(new Error(`The texture did not load within ${SKIN_TEXTURE_DEADLINE_MS / 1000} s`));
    }, SKIN_TEXTURE_DEADLINE_MS);
  });
  try {
    await Promise.race([image.decode(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * One texture image as RGBA bytes, read back off a canvas.
 * Our stored images allow cross-origin reads, so the canvas stays readable;
 * one that does not, fails to load, or takes longer than SKIN_TEXTURE_DEADLINE_MS, throws.
 * Kept apart from drawCustomSkinPixels so the skin preview on public pages shares it without the board geometry library.
 */
export async function decodeSkinTexture(url: string): Promise<DecodedTexture> {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  image.src = url;
  await decoded(image);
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
