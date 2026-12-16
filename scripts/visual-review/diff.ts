/*
 * Compares two screenshots pixel by pixel.
 * A pixel counts as changed when any channel moved by more than CHANNEL_TOLERANCE, which absorbs the last-bit noise of software WebGL and font hinting.
 * Screenshots of different sizes are compared on the larger canvas, and the area only one of them covers counts as changed.
 */
import sharp from 'sharp';

const CHANNEL_TOLERANCE = 8;
/*
 * A difference this small is noise: on identical builds, twinkling stars and text antialiasing moved one to ten pixels between captures.
 * The smallest real change worth a look, such as a one pixel border along a button, is wider than this.
 */
export const MIN_CHANGED_PIXELS = 16;

type Raw = { data: Buffer; width: number; height: number };

async function decode(png: Buffer): Promise<Raw> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

export type PixelDiff = {
  changedPixels: number;
  width: number;
  height: number;
  /* A transparent PNG the size of the larger canvas with every changed pixel drawn in magenta, or null when nothing changed. */
  mask: Buffer | null;
};

const MAGENTA = Buffer.from([255, 0, 200, 255]);

function covers(image: Raw, x: number, y: number): boolean {
  return x < image.width && y < image.height;
}

/* A pixel only one screenshot covers has changed; one both cover has changed when any channel moved past the tolerance. */
function pixelChanged(left: Raw, right: Raw, x: number, y: number): boolean {
  if (!covers(left, x, y) || !covers(right, x, y)) {
    return covers(left, x, y) !== covers(right, x, y);
  }
  const l = (y * left.width + x) * 4;
  const r = (y * right.width + x) * 4;
  return [0, 1, 2, 3].some((channel) => Math.abs(left.data[l + channel] - right.data[r + channel]) > CHANNEL_TOLERANCE);
}

export async function diffScreenshots(before: Buffer, after: Buffer): Promise<PixelDiff> {
  if (before.equals(after)) {
    const { width, height } = await sharp(after).metadata();
    return { changedPixels: 0, width: width ?? 0, height: height ?? 0, mask: null };
  }
  const [left, right] = await Promise.all([decode(before), decode(after)]);
  const width = Math.max(left.width, right.width);
  const height = Math.max(left.height, right.height);
  const mask = Buffer.alloc(width * height * 4);
  let changedPixels = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (pixelChanged(left, right, x, y)) {
        changedPixels += 1;
        MAGENTA.copy(mask, (y * width + x) * 4);
      }
    }
  }
  if (changedPixels < MIN_CHANGED_PIXELS) {
    return { changedPixels: 0, width, height, mask: null };
  }
  const png = await sharp(mask, { raw: { width, height, channels: 4 } })
    .png({ compressionLevel: 9, palette: true })
    .toBuffer();
  return { changedPixels, width, height, mask: png };
}
