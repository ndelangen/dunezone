import type { z } from 'zod';

import {
  boardSkinTextureSourceUrlSchema,
  userImageBoardSkinTextureIngestCallbackSchema,
} from '../user-images/contract';

/**
 * One board skin texture slot as the editor stages it and a skin stores it: our rehosted rendition, its pixel size, and the address the creator pasted.
 * The rendition is the texture itself, tiled from the board's top-left corner.
 */
export const boardSkinTextureSchema = userImageBoardSkinTextureIngestCallbackSchema
  .pick({ url: true, width: true, height: true })
  .extend({ source_url: boardSkinTextureSourceUrlSchema });

export type BoardSkinTexture = z.infer<typeof boardSkinTextureSchema>;
