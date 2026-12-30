import mozjpegWasm from '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm';
import encode, { init } from '@jsquash/jpeg/encode.js';
import { PNG } from 'pdf-lib/es/utils/png';

import type { ImageDimensions } from './image-inspection';
import {
  ImageInspectionError,
  hasMatchingChroma,
  jpegProfile,
  pngDimensions,
  sameDimensions,
} from './image-inspection';

export type PieceEncoding = ImageDimensions & { jpegQuality: number; flatQuantization?: true };

function opaquePixels(bytes: Uint8Array) {
  const { rgbChannel, alphaChannel, width, height } = PNG.load(bytes);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, j = 0; i < rgbChannel.length; i += 3, j += 4) {
    /* Composite transparent cover artwork over the same white paper as the print. */
    const alpha = (alphaChannel?.[j / 4] ?? 255) / 255;
    for (let channel = 0; channel < 3; channel++) {
      data[j + channel] = 255 + (rgbChannel[i + channel]! - 255) * alpha;
    }
    data[j + 3] = 255;
  }
  return { data, width, height, colorSpace: 'srgb' as const };
}

let ready: Promise<void> | undefined;

/* The encoder defers part of its setup until the first encode. Allow a retry if either step fails. */
async function encodePixels(pixels: ReturnType<typeof opaquePixels>, options: PieceEncoding) {
  const pending = (ready ??= init(mozjpegWasm));
  try {
    await pending;
    return await encode(pixels, {
      baseline: false,
      progressive: true,
      auto_subsample: false,
      chroma_subsample: 1,
      quant_table: options.flatQuantization ? 1 : 3,
      quality: options.jpegQuality,
    });
  } catch (error) {
    if (pending === ready) {
      ready = undefined;
    }
    throw error;
  }
}

/* Cards and counters share one progressive file. Keep all three channels at full
 * resolution so coloured lettering stays sharp and both clients can decode it. */
export async function encodePieceJpeg(bytes: Uint8Array, size: PieceEncoding) {
  if (!sameDimensions(pngDimensions(bytes), size)) {
    throw new ImageInspectionError('Unexpected piece dimensions.');
  }
  const jpeg = new Uint8Array(await encodePixels(opaquePixels(bytes), size));
  const profile = jpegProfile(jpeg);
  if (!sameDimensions(profile, size)) {
    throw new ImageInspectionError('JPEG encoding changed the piece dimensions.');
  }
  if (!profile.progressive || !hasMatchingChroma(jpeg)) {
    throw new ImageInspectionError('Expected a progressive piece JPEG with matching colour channels.');
  }
  return jpeg;
}
