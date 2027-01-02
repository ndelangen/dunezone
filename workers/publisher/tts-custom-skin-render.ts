import mozjpegWasm from '@jsquash/jpeg/codec/dec/mozjpeg_dec.wasm';
import decode, { init } from '@jsquash/jpeg/decode.js';

import { paintCustomSkinPixels, terrainTextures } from '../../src/shared/boards/skins/bakeCustomSkinPixels';
import { boardTerrainTypeGrid, outlineBoard } from '../../src/shared/boards/skins/boardFields';
import type { CustomSkinLook } from '../../src/shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE } from '../../src/shared/boards/skins/skinBasics';
import type { SkinOutline } from '../../src/shared/boards/skins/skinOutline';
import {
  USER_IMAGE_BOARD_SKIN_TEXTURE_EDGE_PX,
  USER_IMAGE_MAX_SOURCE_BYTES,
} from '../../src/shared/user-images/contract';
import { jpegProfile } from './image-inspection';
import { boundedBytes, publicJpeg } from './tts-images';
import type { TtsImages } from './tts-images';
import { cancelBody } from './tts-media';
import { encodePngRows } from './tts-png';

const size = SKIN_IMAGE_SIZE;
let ready: Promise<void> | undefined;

async function readTexture(url: string, original: TtsImages['original'], signal: AbortSignal) {
  const response = await original(new Request(url, { signal }));
  if (!response || !publicJpeg(response)) {
    await cancelBody(response);
    throw new Error('Missing board texture.');
  }
  const jpeg = await boundedBytes(response, USER_IMAGE_MAX_SOURCE_BYTES);
  const { widthPx, heightPx } = jpegProfile(jpeg);
  if (Math.min(widthPx, heightPx) < 1 || Math.max(widthPx, heightPx) > USER_IMAGE_BOARD_SKIN_TEXTURE_EDGE_PX) {
    throw new Error('Unexpected board texture size.');
  }
  return { jpeg, widthPx, heightPx };
}

async function decodeTexture(url: string, original: TtsImages['original'], signal: AbortSignal) {
  const { jpeg, widthPx, heightPx } = await readTexture(url, original, signal);
  signal.throwIfAborted();
  /**
   * Decode straight to pixels.
   * A PNG round trip would keep several full-size buffers live per texture.
   */
  const pending = (ready ??= init(mozjpegWasm));
  let decoded: { width: number; height: number; data: Uint8ClampedArray };
  try {
    await pending;
    decoded = await decode(jpeg.byteLength === jpeg.buffer.byteLength ? jpeg.buffer : jpeg.slice().buffer);
  } catch (error) {
    if (pending === ready) {
      ready = undefined;
    }
    throw error;
  }
  if (decoded.width !== widthPx || decoded.height !== heightPx) {
    throw new Error('Decoding changed the board texture dimensions.');
  }
  return { width: widthPx, height: heightPx, pixels: decoded.data };
}

/** Reuse Play's terrain grid and tiling for a board and skin that no ruleset has published together. */
export async function renderCustomSkin(
  outline: SkinOutline,
  textures: CustomSkinLook,
  source: TtsImages['original'],
  signal: AbortSignal
) {
  signal.throwIfAborted();
  const types = boardTerrainTypeGrid(outlineBoard(outline), size);
  const urls = terrainTextures(textures).map((texture) => texture.url);
  const stride = size * 4;
  const rows = new Uint8Array((stride + 1) * size);
  /**
   * Four full textures alone would occupy 64 MiB.
   * Decode each distinct image once and release it.
   */
  for (const url of new Set(urls)) {
    signal.throwIfAborted();
    const texture = await decodeTexture(url, source, signal);
    const layers = urls.map((layer) => (layer === url ? texture : undefined));
    paintCustomSkinPixels({ size, types }, layers, rows);
  }
  signal.throwIfAborted();
  /* Make space for each scanline's filter byte in place, starting at the bottom. */
  for (let y = size - 1; y >= 0; y--) {
    const start = y * stride;
    rows.copyWithin(start + y + 1, start, start + stride);
    rows[start + y] = 0;
  }
  return encodePngRows(rows, size, size, 6);
}
