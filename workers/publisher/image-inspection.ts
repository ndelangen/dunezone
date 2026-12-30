/** Inspect capture headers and JPEG scan boundaries without decoding pixels. */

export class ImageInspectionError extends Error {}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export type ImageDimensions = { widthPx: number; heightPx: number };

export function sameDimensions(first: ImageDimensions, second: ImageDimensions) {
  return first.widthPx === second.widthPx && first.heightPx === second.heightPx;
}

/** Width and height straight out of IHDR, which the PNG spec requires to be the first chunk. */
export function pngDimensions(bytes: Uint8Array): ImageDimensions {
  if (bytes.byteLength < 24 || PNG_SIGNATURE.some((byte, index) => bytes[index] !== byte)) {
    throw new ImageInspectionError('Captured image is not a PNG');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') {
    throw new ImageInspectionError('PNG does not open with IHDR');
  }
  return { widthPx: view.getUint32(16), heightPx: view.getUint32(20) };
}

/**
 * Markers that carry no length field, so the scan steps past them by one byte rather than by a segment.
 * `FF01` is TEM and `FFD0`–`FFD7` are restart markers.
 */
function isStandaloneMarker(marker: number): boolean {
  return marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7);
}

/**
 * Start-of-frame markers.
 * `FFC4`, `FFC8` and `FFCC` sit inside the same range but are Huffman tables, a JPEG extension, and arithmetic-coding conditioning, so they are segments rather than frames.
 */
function isStartOfFrame(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
}

export type JpegProfile = ImageDimensions & {
  /**
   * True for `FFC2`, the progressive start-of-frame.
   * This is the whole external contract in one bit: a published card has to render in passes, and the encoder is the only thing that decides whether it does.
   */
  progressive: boolean;
  /** The raw start-of-frame marker, so a failure can say which one it actually got. */
  startOfFrame: string;
};

function opensJpeg(bytes: Uint8Array) {
  return bytes.byteLength >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8;
}

function firstFrame(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 1 < bytes.byteLength) {
    if (bytes[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = bytes[offset + 1] ?? 0;
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (isStandaloneMarker(marker)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) {
      break;
    }
    if (offset + 3 >= bytes.byteLength) {
      break;
    }
    const length = view.getUint16(offset + 2);
    if (isStartOfFrame(marker)) {
      if (offset + 9 > bytes.byteLength) {
        break;
      }
      return {
        marker,
        offset,
        length,
        view,
        heightPx: view.getUint16(offset + 5),
        widthPx: view.getUint16(offset + 7),
      };
    }
    if (length < 2) {
      break;
    }
    offset += 2 + length;
  }
  return null;
}

export function jpegProfile(bytes: Uint8Array): JpegProfile {
  if (!opensJpeg(bytes)) {
    throw new ImageInspectionError('Encoded image is not a JPEG');
  }
  const frame = firstFrame(bytes);
  if (!frame) {
    throw new ImageInspectionError('JPEG has no start-of-frame marker');
  }
  const { marker, heightPx, widthPx } = frame;
  return {
    progressive: marker === 0xc2,
    startOfFrame: `FF${marker.toString(16).toUpperCase().padStart(2, '0')}`,
    heightPx,
    widthPx,
  };
}

/* Each scan names one to four frame components, each with a table selector. */
function validScanHeader(bytes: Uint8Array, offset: number, length: number, components: Set<number>) {
  const count = bytes[offset + 4];
  if (!count || count > 4 || length !== 6 + 2 * count) {
    return false;
  }
  const remaining = new Set(components);
  for (let i = 0; i < count; i++) {
    if (!remaining.delete(bytes[offset + 5 + 2 * i])) {
      return false;
    }
  }
  return true;
}

/* A marker can have extra FF bytes before its prefix, including the final EOI. */
function skipMarkerFill(bytes: Uint8Array, start: number) {
  let offset = start;
  while (bytes[offset] === 0xff && bytes[offset + 1] === 0xff) {
    offset++;
  }
  return offset;
}

/* FF00 encodes a literal FF. Restart markers also belong to the scan. */
function nextScanMarker(bytes: Uint8Array, start: number) {
  let marker = bytes.indexOf(0xff, start);
  if (marker === start && bytes[marker + 1] !== 0) {
    return -1;
  }
  while (marker >= 0) {
    marker = skipMarkerFill(bytes, marker);
    const code = bytes[marker + 1];
    if (code !== 0 && !isStandaloneMarker(code)) {
      return marker;
    }
    marker = bytes.indexOf(0xff, marker + 2);
  }
  return -1;
}

function readSegment(bytes: Uint8Array, view: DataView, start: number) {
  const offset = skipMarkerFill(bytes, start);
  if (bytes[offset] !== 0xff || offset + 4 > bytes.length - 2) {
    return null;
  }
  const marker = bytes[offset + 1];
  if (marker === 0xd9 || marker === 0xd8 || isStartOfFrame(marker)) {
    return null;
  }
  const length = view.getUint16(offset + 2);
  const end = offset + 2 + length;
  if (length < 2 || end > bytes.length - 2) {
    return null;
  }
  return { marker, offset, length, end };
}

function hasCompleteScans(bytes: Uint8Array, view: DataView, start: number, components: Set<number>) {
  let offset = start;
  let scanned = false;
  while (offset < bytes.length - 2) {
    const segment = readSegment(bytes, view, offset);
    if (!segment) {
      return false;
    }
    if (segment.marker !== 0xda) {
      offset = segment.end;
      continue;
    }
    if (!validScanHeader(bytes, segment.offset, segment.length, components)) {
      return false;
    }
    offset = nextScanMarker(bytes, segment.end);
    if (offset <= segment.end) {
      return false;
    }
    scanned = true;
  }
  return scanned;
}

/** A size probe can stop at the frame. Publishing also requires a scan with data before EOI. */
export function completeJpeg(bytes: Uint8Array, expected: ImageDimensions) {
  if (!opensJpeg(bytes) || bytes.at(-2) !== 0xff || bytes.at(-1) !== 0xd9) {
    return false;
  }
  const frame = firstFrame(bytes);
  if (!frame || !sameDimensions(frame, expected)) {
    return false;
  }
  const count = bytes[frame.offset + 9];
  const offset = frame.offset + 2 + frame.length;
  if (!count || frame.length !== 8 + 3 * count || offset >= bytes.length - 2) {
    return false;
  }
  const components = new Set<number>();
  for (let i = 0; i < count; i++) {
    components.add(bytes[frame.offset + 10 + 3 * i]);
  }
  return components.size === count && hasCompleteScans(bytes, frame.view, offset, components);
}

/** Accept 8-bit YCbCr with 4:4:4 or 4:2:0 sampling. Check progression separately. */
export function hasMatchingChroma(bytes: Uint8Array): boolean {
  if (!opensJpeg(bytes)) {
    return false;
  }
  const frame = firstFrame(bytes);
  if (!frame || frame.length !== 17 || frame.offset + 2 + frame.length > bytes.length) {
    return false;
  }
  const { offset, view } = frame;
  if (
    bytes[offset + 4] !== 8 ||
    !view.getUint16(offset + 5) ||
    !view.getUint16(offset + 7) ||
    bytes[offset + 9] !== 3
  ) {
    return false;
  }
  for (let id = 1; id <= 3; id++) {
    const component = offset + 10 + (id - 1) * 3;
    const sampling = view.getUint8(component + 1);
    if (bytes[component] !== id || view.getUint8(component + 2) > 3) {
      return false;
    }
    if (sampling !== 0x11 && (id !== 1 || sampling !== 0x22)) {
      return false;
    }
  }
  return true;
}
