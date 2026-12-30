import { describe, expect, test } from 'vite-plus/test';

import { completeJpeg, hasMatchingChroma, ImageInspectionError, jpegProfile, pngDimensions } from './image-inspection';
import { pngBytes } from './test-helpers';

function segment(marker: number, payload: number[]): number[] {
  return [0xff, marker, ((payload.length + 2) >> 8) & 0xff, (payload.length + 2) & 0xff, ...payload];
}

function startOfFrame(marker: number, widthPx: number, heightPx: number): number[] {
  return segment(marker, [8, heightPx >> 8, heightPx & 0xff, widthPx >> 8, widthPx & 0xff, 1, 1, 0x11, 0]);
}

/**
 * A JPEG shaped like one an encoder actually emits: a JFIF header, a quantization table, and a Huffman table all sit ahead of the frame.
 * `FFC4` is the interesting one, since it lives inside the start-of-frame marker range without being a frame.
 */
function realisticJpeg(marker: number, widthPx: number, heightPx: number): Uint8Array {
  return new Uint8Array([
    0xff,
    0xd8,
    ...segment(0xe0, [0x4a, 0x46, 0x49, 0x46, 0x00, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...segment(
      0xdb,
      Array.from({ length: 65 }, () => 3)
    ),
    ...segment(
      0xc4,
      Array.from({ length: 20 }, () => 0)
    ),
    ...startOfFrame(marker, widthPx, heightPx),
    0xff,
    0xda,
  ]);
}

function colourFrame(y: number, cb = 0x11, cr = 0x11) {
  return segment(0xc0, [8, 0, 64, 0, 64, 3, 1, y, 0, 2, cb, 1, 3, cr, 1]);
}

describe('completeJpeg', () => {
  const size = { widthPx: 64, heightPx: 64 };
  const scan = segment(0xda, [1, 1, 0, 0, 63, 0]);
  const jpeg = (payload: number[]) =>
    new Uint8Array([0xff, 0xd8, ...startOfFrame(0xc0, 64, 64), ...payload, 0xff, 0xd9]);

  test('a frame must lead to a scan with data outside any metadata segments', () => {
    for (const payload of [
      [],
      segment(0xe1, [...scan, 0x42]),
      [0xff, 0xda],
      [...scan],
      [...scan, 0xff, 0xff],
      [...scan, 0xff, 0xd0],
      [...scan, 0xff, 0xd9, 0x42],
      [...segment(0xda, [2, 1, 0, 0, 63, 0]), 0x42],
      [...segment(0xda, [1, 7, 0, 0, 63, 0]), 0x42],
    ]) {
      expect(completeJpeg(jpeg(payload), size)).toBe(false);
    }
  });

  test('allows stuffed bytes and restart markers in a scan while checking dimensions', () => {
    const bytes = jpeg([...segment(0xc4, [0xff, 0xda]), ...scan, 0xff, 0, 0xff, 0xd0, 0x42]);
    expect(completeJpeg(bytes, size)).toBe(true);
    expect(completeJpeg(bytes, { ...size, widthPx: 63 })).toBe(false);
  });

  test('allows fill bytes before the end of the image and restart markers', () => {
    expect(completeJpeg(jpeg([...scan, 0x42, 0xff]), size)).toBe(true);
    expect(completeJpeg(jpeg([...scan, 0x42, 0xff, 0xff, 0xff, 0xd0, 0x12, 0xff, 0xff]), size)).toBe(true);
  });
});

describe('hasMatchingChroma', () => {
  test('uses the first frame outside APP data for baseline and progressive images', () => {
    const app = segment(0xe1, colourFrame(0x21));
    const frame = colourFrame(0x22);
    expect(hasMatchingChroma(new Uint8Array([0xff, 0xd8, ...app, ...frame]))).toBe(true);
    const progressive = colourFrame(0x11);
    progressive[1] = 0xc2;
    expect(hasMatchingChroma(new Uint8Array([0xff, 0xd8, ...progressive]))).toBe(true);
  });

  test('reads dimensions from a partial frame but needs the full component table for sampling', () => {
    const jpeg = new Uint8Array([0xff, 0xd8, ...colourFrame(0x22)]);
    expect(jpegProfile(jpeg.subarray(0, 11))).toMatchObject({ widthPx: 64, heightPx: 64 });
    for (let end = 0; end < jpeg.length; end++) {
      expect(hasMatchingChroma(jpeg.subarray(0, end))).toBe(false);
    }
  });

  test('rejects asymmetric sampling, grayscale and malformed components', () => {
    for (const frame of [
      colourFrame(0x21),
      colourFrame(0x12),
      colourFrame(0x22, 0x11, 0x22),
      startOfFrame(0xc0, 64, 64),
    ]) {
      expect(hasMatchingChroma(new Uint8Array([0xff, 0xd8, ...frame]))).toBe(false);
    }
    for (const [index, value] of [
      [3, 16],
      [4, 12],
      [9, 2],
      [10, 82],
      [13, 1],
      [16, 4],
      [18, 5],
    ] as const) {
      const frame = colourFrame(0x11);
      frame[index] = value;
      expect(hasMatchingChroma(new Uint8Array([0xff, 0xd8, ...frame]))).toBe(false);
    }
  });
});

describe('image inspection', () => {
  test('finds a progressive start-of-frame past the segments that precede it', () => {
    expect(jpegProfile(realisticJpeg(0xc2, 900, 1263))).toEqual({
      progressive: true,
      startOfFrame: 'FFC2',
      widthPx: 900,
      heightPx: 1263,
    });
  });

  test('reports a baseline start-of-frame as not progressive', () => {
    expect(jpegProfile(realisticJpeg(0xc0, 500, 500))).toMatchObject({ progressive: false, startOfFrame: 'FFC0' });
  });

  test('reads PNG dimensions off IHDR', () => {
    expect(pngDimensions(pngBytes(900, 1263))).toEqual({ widthPx: 900, heightPx: 1263 });
  });

  test('refuses bytes that are not the format they are read as', () => {
    expect(() => pngDimensions(new Uint8Array(32))).toThrow(ImageInspectionError);
    expect(() => jpegProfile(pngBytes(10, 10))).toThrow(ImageInspectionError);
  });
});
