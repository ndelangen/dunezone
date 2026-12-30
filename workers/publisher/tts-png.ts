import { crc32, deflateSync } from 'node:zlib';

import { PNG } from 'pdf-lib/es/utils/png';

import { PUBLICATION_TARGETS } from '../../src/shared/asset-publishing/publicationTargets';
import { pngDimensions } from './image-inspection';
import { sameDimensions } from './tts-media';

/* PNG types 0 and 6 encode 8-bit grey and RGBA respectively. Each row starts with its filter byte. */
export function encodePngRows(rows: Uint8Array, width: number, height: number, type: 0 | 6) {
  const data = deflateSync(rows, { level: 2 });
  const result = new Uint8Array(8 + 3 * 12 + 13 + data.byteLength);
  const view = new DataView(result.buffer);
  result.set([137, 80, 78, 71, 13, 10, 26, 10]);
  let offset = 8;
  function chunk(type: string, bytes: Uint8Array) {
    view.setUint32(offset, bytes.length);
    result.set(new TextEncoder().encode(type), offset + 4);
    result.set(bytes, offset + 8);
    const end = offset + 8 + bytes.length;
    view.setUint32(end, crc32(result.subarray(offset + 4, end)));
    offset = end + 4;
  }
  const header = new Uint8Array(13);
  const fields = new DataView(header.buffer);
  fields.setUint32(0, width);
  fields.setUint32(4, height);
  header[8] = 8;
  header[9] = type;
  chunk('IHDR', header);
  chunk('IDAT', data);
  chunk('IEND', new Uint8Array());
  return result;
}

export function planImageSize(disc: boolean) {
  const size = PUBLICATION_TARGETS[disc ? 'faction-leader' : 'card-treachery'].capture;
  if (size.output !== 'image') {
    throw new Error('Expected published battle pieces.');
  }
  return size;
}

function cornerAlpha(alpha: number, dx: number, dy: number, radius: number) {
  if (dy <= 0 || dx <= 0) {
    return alpha;
  }
  const coverage = radius + 0.5 - Math.hypot(dx, dy);
  return Math.round(alpha * Math.min(1, Math.max(0, coverage)));
}

/* Only the corners fade. Keeping the original ink under the transparent pixels prevents dark
 * fringes when TTS filters the image as a player zooms out. */
export function roundedPlanCard(bytes: Uint8Array, disc = false) {
  const expected = planImageSize(disc);
  const { widthPx: width, heightPx: height } = expected;
  if (!sameDimensions(pngDimensions(bytes), expected)) {
    throw new Error('Unexpected battle piece dimensions.');
  }
  const { rgbChannel, alphaChannel } = PNG.load(bytes);
  const stride = 4 * width + 1;
  const rows = new Uint8Array(stride * height);
  const radius = disc ? width / 2 : Math.round(width * 0.06);
  let source = 0;
  let target = 0;
  for (let y = 0; y < height; y++) {
    rows[target++] = 0;
    const dy = radius - Math.min(y, height - 1 - y) - 0.5;
    for (let x = 0; x < width; x++) {
      rows[target++] = rgbChannel[source++]!;
      rows[target++] = rgbChannel[source++]!;
      rows[target++] = rgbChannel[source++]!;
      const alpha = alphaChannel?.[y * width + x] ?? 255;
      const dx = radius - Math.min(x, width - 1 - x) - 0.5;
      rows[target++] = cornerAlpha(alpha, dx, dy, radius);
    }
  }
  return encodePngRows(rows, width, height, 6);
}
