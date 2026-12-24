/// <reference lib="webworker" />
import type { Board } from '@shared/boards/schema';
import { bakeSkinPixels } from '@shared/boards/skins/bakeSkinPixels';
import type { Skin } from '@shared/boards/skins/skinLayers';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';

/* Draws a skin the way the server will, off the page's thread, and reports how long it took. */
self.onmessage = (event: MessageEvent<{ board: Board; skin: Skin }>) => {
  const started = performance.now();
  const pixels = bakeSkinPixels(event.data.board, event.data.skin, { size: 2048, boardRadius: BOARD_RADIUS });
  const seconds = (performance.now() - started) / 1000;
  self.postMessage({ pixels, seconds }, [pixels.buffer]);
};
