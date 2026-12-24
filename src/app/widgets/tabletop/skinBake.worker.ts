/// <reference lib="webworker" />
import { bakeSkinPixels } from '@shared/boards/skins/bakeSkinPixels';
import type { Skin } from '@shared/boards/skins/skinLayers';
import { outlineBoard, SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinOutline';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';

export type SkinBandRequest = Readonly<{ outline: SkinOutline; skin: Skin; rows: readonly [number, number] }>;

/* Draws one band of a skin's rows off the page's thread. */
self.onmessage = (event: MessageEvent<SkinBandRequest>) => {
  const { outline, skin, rows } = event.data;
  const pixels = bakeSkinPixels(outlineBoard(outline), skin, {
    size: SKIN_IMAGE_SIZE,
    boardRadius: BOARD_RADIUS,
    rows,
  });
  self.postMessage(pixels, [pixels.buffer]);
};
