import { z } from 'zod';

import { assetCaptureStatusSchema } from '../../src/shared/asset-publishing/captureStatus';
import { publishedPath } from '../../src/shared/asset-publishing/publicationTargets';
import { sectorRim, sectorSegments } from '../../src/shared/boards/geometry';
import { BOARD_FRAME_SIZE } from '../../src/shared/boards/markup';
import { BoardAsset, propertyId } from '../../src/shared/boards/schema';
import type { Point } from '../../src/shared/boards/schema';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import { boardTerritories } from '../../src/shared/boards/territories';
import { assetSupplySchema } from '../../src/shared/play/capture';
import { TABLE_SECTOR_COUNT } from '../../src/shared/play/tableSettings';
import { sha256Hex } from './media-upload';
import { labelAnchor } from './tts-anchors';
import type { TtsQuery } from './tts-data';
import { terrainDetail } from './tts-linework';
import { terrainPlacement } from './tts-terrain';

const page = z
  .object({
    asset: assetSupplySchema.shape.asset,
    assetPublishing: z
      .object({
        status: z.literal('current').nullable(),
        captureStatus: assetCaptureStatusSchema.nullable(),
        publicationHref: z.string().nullable(),
        lastPublishedAt: z.number().nullable(),
      })
      .nullable(),
  })
  .nullable();
const drawing = BoardAsset.pick({ board: true }).strip();

/* The JPEG includes the narrow margin outside the rim. Coordinates start at its top left. */
function normalized([x, y]: Point): Point {
  return [x / BOARD_FRAME_SIZE, y / BOARD_FRAME_SIZE];
}

type BoardPage = NonNullable<z.infer<typeof page>>;

/* Saving new linework queues a replacement while the old JPEG remains public.
 * Assigning a Group changes updated_at but leaves the published drawing intact. */
function publishedImage(publication: BoardPage['assetPublishing']) {
  if (publication?.status !== 'current' || publication.captureStatus !== null) {
    return null;
  }
  const { publicationHref, lastPublishedAt } = publication;
  if (!publicationHref || lastPublishedAt === null) {
    return null;
  }
  return { front: publicationHref, revision: String(lastPublishedAt) };
}

function checkBoard(asset: BoardPage['asset'], slug: string, front: string) {
  const matchesAsset = asset.type === 'board' && asset.slug === slug;
  if (!matchesAsset || front.split('?')[0] !== publishedPath('board', asset.id)) {
    throw new Error('The board does not match the request.');
  }
}

export async function publishedBoard(query: TtsQuery, slug: string) {
  const result = page.parse(await query('assets:page', { type: 'board', slug }));
  if (!result) {
    return null;
  }
  const image = publishedImage(result.assetPublishing);
  if (!image) {
    return null;
  }
  const { asset } = result;
  checkBoard(asset, slug, image.front);
  const { board } = drawing.parse(asset.data);
  return { asset, image, board };
}

export async function ttsBoard(query: TtsQuery, slug: string) {
  const found = await publishedBoard(query, slug);
  if (!found) {
    return null;
  }
  const { asset, image, board } = found;
  const faces = boardTerritories(board);
  const polar = faces.filter((face) => board.properties[face.key].type === 'polar').flatMap((face) => face.rings);
  const segments = Array.from({ length: TABLE_SECTOR_COUNT }, (_, index) =>
    sectorSegments(sectorRim(index), polar)
  ).flat();
  const sectors = segments.map(([from, to]): [Point, Point] => [normalized(from), normalized(to)]);
  const labels = faces.map((face) => ({
    ...labelAnchor(board, face, segments),
    key: propertyId(board.properties[face.key]),
  }));
  /* A saved game needs the same mesh after a rename or redraw. Only polygon coordinates go into its file. */
  const bytes = new TextEncoder().encode(JSON.stringify(faces.map((face) => face.rings)));
  const hash = await sha256Hex(bytes);
  const territories = faces.map((face, index) => ({
    ...terrainPlacement(face.rings),
    type: board.properties[face.key].type,
    name: labels[index]!.name,
    model: `boards/${hash}/${index}.obj`,
  }));
  return {
    id: asset.id,
    name: asset.name,
    slug,
    front: image.front,
    skinFingerprint: skinFingerprint(skinOutline(board)),
    sectors,
    labels,
    details: faces.map((face) => terrainDetail(board, face)),
    territories,
    revision: image.revision,
    geometry: { hash, bytes },
  };
}
