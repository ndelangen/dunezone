import mozjpegWasm from '@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm';
import encode, { init } from '@jsquash/jpeg/encode.js';
import { PNG } from 'pdf-lib/es/utils/png';

import { jpegProfile, pngDimensions } from './image-inspection';
import { sameDimensions } from './tts-media';

let ready: Promise<void> | undefined;

/* The Images binding produces progressive JPEGs. Use it for resizing and give TTS a
 * sequential JPEG with full chroma resolution so coloured text keeps its edges. */
export async function tableJpeg(bytes: Uint8Array, size: { widthPx: number; heightPx: number }) {
  if (!sameDimensions(pngDimensions(bytes), size)) {
    throw new Error('Unexpected TTS texture dimensions.');
  }
  const { rgbChannel } = PNG.load(bytes);
  const { widthPx: width, heightPx: height } = size;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, j = 0; i < rgbChannel.length; i += 3, j += 4) {
    data[j] = rgbChannel[i]!;
    data[j + 1] = rgbChannel[i + 1]!;
    data[j + 2] = rgbChannel[i + 2]!;
    data[j + 3] = 255;
  }
  /* The encoder defers part of its setup until the first encode. Allow a retry if either step fails. */
  const pending = (ready ??= init(mozjpegWasm));
  let encoded: ArrayBuffer;
  try {
    await pending;
    encoded = await encode(
      { data, width, height, colorSpace: 'srgb' },
      { baseline: true, progressive: false, auto_subsample: false, chroma_subsample: 1, quality: 85 }
    );
  } catch (error) {
    if (pending === ready) {
      ready = undefined;
    }
    throw error;
  }
  const jpeg = new Uint8Array(encoded);
  const profile = jpegProfile(jpeg);
  if (profile.startOfFrame !== 'FFC0' || !sameDimensions(profile, size)) {
    throw new Error('Expected a baseline TTS JPEG.');
  }
  return jpeg;
}
