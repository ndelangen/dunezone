import { outlineBoard, skinFields } from '@shared/boards/skins/boardFields';
import { SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { Skin } from '@shared/boards/skins/skinBasics';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';

import type { CustomSkinRequest, SkinBandRequest } from './skinBake.worker';

/** Workers to split one skin across: every core but one for the page, and never more than eight. */
function workerCount() {
  const cores = navigator.hardwareConcurrency ?? 1;
  return Math.min(Math.max(cores - 1, 1), 8);
}

/**
 * Runs one drawing in a worker of its own, which goes once it answers, fails or the signal aborts.
 * Buffers named in `transfer` are handed to the worker rather than copied, and are empty here afterwards.
 */
export function drawInWorker(
  request: SkinBandRequest | CustomSkinRequest,
  signal: AbortSignal,
  transfer: Transferable[] = []
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./skinBake.worker.ts', import.meta.url), { type: 'module' });
    const stop = () => {
      worker.terminate();
      reject(signal.reason);
    };
    signal.addEventListener('abort', stop, { once: true });
    worker.onmessage = (event: MessageEvent<Uint8Array>) => {
      signal.removeEventListener('abort', stop);
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (error) => {
      signal.removeEventListener('abort', stop);
      worker.terminate();
      reject(new Error(error.message || 'Skin drawing failed'));
    };
    worker.postMessage(request, transfer);
  });
}

/**
 * Draws a skin's RGBA bytes (bakeSkinPixels) in bands across several workers, so the page stays responsive and the cores share the work.
 * The publisher's capture page draws the published images this way, and the table draws a skin this way when no image has been published for its board yet.
 */
export async function drawSkinPixels(outline: SkinOutline, skin: Skin, signal: AbortSignal): Promise<Uint8Array> {
  signal.throwIfAborted();
  /* The board's fields are worked out here once; each worker gets a copy and draws its band from it. */
  const fields = skinFields(outlineBoard(outline), SKIN_IMAGE_SIZE, BOARD_RADIUS);
  const count = workerCount();
  const rowsPerBand = Math.ceil(SKIN_IMAGE_SIZE / count);
  const bands = await Promise.all(
    Array.from({ length: count }, (_, band) => {
      const first = band * rowsPerBand;
      const rows = [first, Math.min(first + rowsPerBand, SKIN_IMAGE_SIZE)] as const;
      return drawInWorker({ fields, skin, boardRadius: BOARD_RADIUS, rows }, signal);
    })
  );
  const pixels = new Uint8Array(SKIN_IMAGE_SIZE * SKIN_IMAGE_SIZE * 4);
  let offset = 0;
  for (const band of bands) {
    pixels.set(band, offset);
    offset += band.length;
  }
  return pixels;
}
