import { describe, expect, it } from 'vite-plus/test';

import { cappedPixelRatio, MAX_CANVAS_PIXELS, pixelRatioCeiling } from './canvasSizeLimit';

describe('the canvas size limit', () => {
  it('leaves ordinary windows at full sharpness', () => {
    expect(cappedPixelRatio([1, 2], pixelRatioCeiling(2560, 1440))).toEqual([1, 2]);
    expect(cappedPixelRatio([1, 2], pixelRatioCeiling(4096, 2304))).toEqual([1, 2]);
  });

  it('keeps a very wide window within the largest texture every GPU accepts', () => {
    /* The window that asked for an 8,196-pixel canvas. */
    const [, highest] = cappedPixelRatio([1, 2], pixelRatioCeiling(4098, 2568));
    expect(Math.floor(4098 * highest)).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
    expect(highest).toBeGreaterThan(1.99);
  });

  it('measures by the longest side, so a tall window is capped too', () => {
    const [, highest] = cappedPixelRatio([1, 2], pixelRatioCeiling(1440, 5000));
    expect(Math.floor(5000 * highest)).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
  });

  it('lowers the floor as well on a window wider than the limit itself', () => {
    const [lowest, highest] = cappedPixelRatio([1, 2], pixelRatioCeiling(10_000, 3000));
    expect(lowest).toBe(highest);
    expect(Math.floor(10_000 * lowest)).toBeLessThanOrEqual(MAX_CANVAS_PIXELS);
  });
});
