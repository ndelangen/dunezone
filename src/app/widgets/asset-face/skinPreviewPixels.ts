import { arrakisTerrain } from '@shared/boards/skins/arrakisTerrain';
import { bakeCustomSkinPixels } from '@shared/boards/skins/bakeCustomSkinPixels';
import type { DecodedTexture } from '@shared/boards/skins/bakeCustomSkinPixels';
import type { SkinFields } from '@shared/boards/skins/boardFields';
import { TERRAIN_TYPES } from '@shared/boards/skins/skinBasics';
import { terrainTypeGrid } from '@shared/boards/skins/terrainGrid';

import { decodeSkinTexture } from '@app/widgets/tabletop/decodeSkinTexture';

/*
 * The drawing behind `SkinBoardPreview`, loaded only once a preview is on screen, since it brings Arrakis's outlines with it.
 * It paints with the same `bakeCustomSkinPixels` the published image will use, so the preview and the table agree.
 * It fills Arrakis from its recorded outlines rather than from the board, because working outlines out of a board takes the geometry library, and a skin's face is drawn on pages every visitor loads (`scripts/public-page-closure.test.ts`).
 */

export type SkinTerrain = (typeof TERRAIN_TYPES)[number];

/** The image address each terrain is painted with; a terrain without one is still to be chosen. */
export type SkinPreviewTextures = Readonly<Partial<Record<SkinTerrain, string>>>;

/* What a terrain without an image wears, so a new skin still shows the board's shape: one grey per terrain. */
const EMPTY_SHADE: Record<SkinTerrain, number> = { sand: 86, rock: 58, stronghold: 112, polar: 140 };

function emptyTexture(terrain: SkinTerrain): DecodedTexture {
  const shade = EMPTY_SHADE[terrain];
  return { width: 1, height: 1, pixels: Uint8Array.of(shade, shade, shade, 255) };
}

/* The Arrakis board's terrain grid at each preview size asked for so far. */
type TerrainFields = Pick<SkinFields, 'size' | 'types'>;
const fieldsBySize = new Map<number, TerrainFields>();

function arrakisFields(size: number): TerrainFields {
  let fields = fieldsBySize.get(size);
  if (!fields) {
    fields = { size, types: terrainTypeGrid(arrakisTerrain(), size) };
    fieldsBySize.set(size, fields);
  }
  return fields;
}

/* The last few decoded images, so a change to one slot of the editor does not decode the other three again. */
const DECODED_LIMIT = 4;
const decoded = new Map<string, Promise<DecodedTexture | null>>();

function texture(url: string): Promise<DecodedTexture | null> {
  let arriving = decoded.get(url);
  if (!arriving) {
    /* One that cannot be loaded in time, or whose host does not allow reading it, paints as a terrain still to be chosen, so it never holds up the previews queued behind it. */
    arriving = decodeSkinTexture(url).catch(() => null);
    decoded.set(url, arriving);
    if (decoded.size > DECODED_LIMIT) {
      decoded.delete(decoded.keys().next().value!);
    }
  }
  return arriving;
}

async function paint(size: number, textures: SkinPreviewTextures): Promise<Uint8Array> {
  const [sand, rock, stronghold, polar] = await Promise.all(
    TERRAIN_TYPES.map(async (terrain) => (textures[terrain] ? await texture(textures[terrain]) : null))
  );
  return bakeCustomSkinPixels(arrakisFields(size), {
    sand: sand ?? emptyTexture('sand'),
    rock: rock ?? emptyTexture('rock'),
    stronghold: stronghold ?? emptyTexture('stronghold'),
    /* A skin without a polar image paints polar with its sand; a new skin with neither keeps polar's own grey. */
    polar: polar ?? (sand ? undefined : emptyTexture('polar')),
  });
}

/* One painting at a time, so a page of skins holds a few decoded images at once rather than every skin's. */
let last: Promise<unknown> = Promise.resolve();

/** A skin on the Arrakis board from above, as `size` by `size` RGBA pixels, transparent outside the board. */
export function skinPreviewPixels(size: number, textures: SkinPreviewTextures): Promise<Uint8Array> {
  const painted = last.then(() => paint(size, textures));
  last = painted.catch(() => undefined);
  return painted;
}
