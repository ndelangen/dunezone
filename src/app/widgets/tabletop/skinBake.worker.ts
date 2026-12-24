import { bakeSkinPixels } from '@shared/boards/skins/bakeSkinPixels';
/// <reference lib="webworker" />
import type { SkinFields } from '@shared/boards/skins/boardFields';
import type { Skin } from '@shared/boards/skins/skinBasics';

/* Only types come from the board's geometry, so the worker loads the skin arithmetic and nothing else. */
export type SkinBandRequest = Readonly<{
  fields: SkinFields;
  skin: Skin;
  boardRadius: number;
  rows: readonly [number, number];
}>;

/* Draws one band of a skin's rows off the page's thread. */
self.onmessage = (event: MessageEvent<SkinBandRequest>) => {
  const { fields, skin, boardRadius, rows } = event.data;
  const pixels = bakeSkinPixels(fields, skin, { boardRadius, rows });
  self.postMessage(pixels, [pixels.buffer]);
};
