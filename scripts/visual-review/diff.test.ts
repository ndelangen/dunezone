import sharp from 'sharp';
import { describe, expect, test } from 'vite-plus/test';

import { diffScreenshots, MIN_CHANGED_PIXELS } from './diff';

async function square(width: number, height: number, paint: Array<[number, number]> = []): Promise<Buffer> {
  const pixels = Buffer.alloc(width * height * 4, 255);
  for (const [x, y] of paint) {
    pixels.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
  }
  return sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();
}

describe('visual review pixel diff', () => {
  test('finds nothing between identical screenshots', async () => {
    const image = await square(20, 20);
    expect(await diffScreenshots(image, image)).toMatchObject({ changedPixels: 0, mask: null });
  });

  test('treats a few moved pixels as noise', async () => {
    const few = Array.from({ length: MIN_CHANGED_PIXELS - 1 }, (_, x) => [x, 0] as [number, number]);
    expect((await diffScreenshots(await square(20, 20), await square(20, 20, few))).changedPixels).toBe(0);
  });

  test('counts a real change and draws it on the mask', async () => {
    const row = Array.from({ length: 20 }, (_, x) => [x, 5] as [number, number]);
    const diff = await diffScreenshots(await square(20, 20), await square(20, 20, row));
    expect(diff.changedPixels).toBe(20);
    expect(diff.mask).not.toBeNull();
  });

  test('counts the area only the taller screenshot covers', async () => {
    const diff = await diffScreenshots(await square(20, 20), await square(20, 30));
    expect(diff).toMatchObject({ changedPixels: 200, width: 20, height: 30 });
  });
});
