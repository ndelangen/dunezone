import { outlineBoard, skinFields } from '@shared/boards/skins/boardFields';
import { bakeCustomSkinPixels } from '@shared/boards/skins/customSkin';
import type { CustomSkinTextures } from '@shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';
import { BOARD_RADIUS } from '@shared/play/tableGeometry';

import { decodeSkinTexture } from '@app/widgets/tabletop/decodeSkinTexture';

/**
 * A custom skin painted over a board's outline at the published size, as RGBA bytes (bakeCustomSkinPixels).
 * The publisher's capture page draws the published images this way.
 */
export async function drawCustomSkinPixels(
  outline: SkinOutline,
  textures: CustomSkinTextures,
  signal: AbortSignal
): Promise<Uint8Array> {
  const [sand, rock, stronghold, polar] = await Promise.all([
    decodeSkinTexture(textures.sand.url),
    decodeSkinTexture(textures.rock.url),
    decodeSkinTexture(textures.stronghold.url),
    textures.polar ? decodeSkinTexture(textures.polar.url) : undefined,
  ]);
  signal.throwIfAborted();
  const fields = skinFields(outlineBoard(outline), SKIN_IMAGE_SIZE, BOARD_RADIUS);
  return bakeCustomSkinPixels(fields, { sand, rock, stronghold, polar });
}
