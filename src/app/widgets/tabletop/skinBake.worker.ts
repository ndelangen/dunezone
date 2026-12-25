import { bakeCustomSkinPixels } from '@shared/boards/skins/bakeCustomSkinPixels';
import type { DecodedTexture } from '@shared/boards/skins/bakeCustomSkinPixels';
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

/** A whole custom skin: the board's terrain grid and each terrain's decoded image (bakeCustomSkinPixels). */
export type CustomSkinRequest = Readonly<{
  fields: Pick<SkinFields, 'size' | 'types'>;
  textures: Readonly<{
    sand: DecodedTexture;
    rock: DecodedTexture;
    stronghold: DecodedTexture;
    polar?: DecodedTexture;
  }>;
}>;

/* Draws one band of a built-in skin's rows, or a whole custom skin, off the page's thread. */
self.onmessage = (event: MessageEvent<SkinBandRequest | CustomSkinRequest>) => {
  const request = event.data;
  const pixels =
    'textures' in request
      ? bakeCustomSkinPixels(request.fields, request.textures)
      : bakeSkinPixels(request.fields, request.skin, { boardRadius: request.boardRadius, rows: request.rows });
  self.postMessage(pixels, [pixels.buffer]);
};
