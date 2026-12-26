import { boardTerrainTypeGrid, outlineBoard } from '@shared/boards/skins/boardFields';
import type { CustomSkinLook } from '@shared/boards/skins/customSkin';
import { SKIN_IMAGE_SIZE } from '@shared/boards/skins/skinBasics';
import type { SkinOutline } from '@shared/boards/skins/skinOutline';

import { decodeSkinTexture } from './decodeSkinTexture';
import { drawInWorker } from './drawSkinPixels';

/**
 * A custom skin painted over a board's outline at the published size, as RGBA bytes (bakeCustomSkinPixels).
 * The images are decoded here, where a canvas can read them, and painted in a worker, so the page stays responsive.
 * The publisher's capture page draws the published images this way, and the table draws a skin this way when no image has been published for its board yet.
 */
export async function drawCustomSkinPixels(
  outline: SkinOutline,
  textures: CustomSkinLook,
  signal: AbortSignal
): Promise<Uint8Array> {
  const [sand, rock, stronghold, polar] = await Promise.all([
    decodeSkinTexture(textures.sand.url),
    decodeSkinTexture(textures.rock.url),
    decodeSkinTexture(textures.stronghold.url),
    textures.polar ? decodeSkinTexture(textures.polar.url) : undefined,
  ]);
  signal.throwIfAborted();
  const fields = { size: SKIN_IMAGE_SIZE, types: boardTerrainTypeGrid(outlineBoard(outline), SKIN_IMAGE_SIZE) };
  /* The decoded images go to the worker whole rather than as copies; one image named for two terrains goes once. */
  const buffers = new Set(
    [sand, rock, stronghold, polar].flatMap((texture) => (texture ? [texture.pixels.buffer] : []))
  );
  return await drawInWorker({ fields, textures: { sand, rock, stronghold, polar } }, signal, [
    ...buffers,
    fields.types.buffer,
  ]);
}
