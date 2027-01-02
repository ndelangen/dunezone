import { z } from 'zod';

import { CustomSkinAsset } from '../../src/shared/boards/skins/customSkin';
import type { CustomSkinLook } from '../../src/shared/boards/skins/customSkin';
import { skinFingerprint, skinOutline } from '../../src/shared/boards/skins/skinOutline';
import type { SkinOutline } from '../../src/shared/boards/skins/skinOutline';
import { parseTableFilePath } from '../../src/shared/tableFiles';
import { matchUserImagePath, USER_IMAGE_DELIVERY_ORIGIN } from '../../src/shared/user-images/contract';
import { storeTableFile } from './table-files';
import type { TableFileStore } from './table-files';
import { publishedBoard } from './tts-board';
import { customSkinFront } from './tts-data';
import type { TtsQuery } from './tts-data';
import { ttsPngPath } from './tts-files';
import type { TtsFileSources } from './tts-files';

export type SkinSources = Pick<TtsFileSources, 'resolve'> & {
  renderCustomSkin: (outline: SkinOutline, textures: CustomSkinLook, signal: AbortSignal) => Promise<Uint8Array>;
};

const skinPage = z
  .object({
    asset: z.object({
      id: z.string().regex(/^[a-z0-9]{32}$/),
      type: z.literal('skin'),
      slug: z.string(),
      data: CustomSkinAsset,
    }),
  })
  .nullable();

async function skinAsset(query: TtsQuery, slug: string) {
  const page = skinPage.parse(await query('assets:page', { type: 'skin', slug }));
  if (!page) {
    return null;
  }
  const {
    id,
    slug: found,
    data: { name, textures },
  } = page.asset;
  if (found !== slug) {
    throw new Error('The skin does not match the request.');
  }
  for (const { url } of Object.values(textures)) {
    if (
      !url.startsWith(USER_IMAGE_DELIVERY_ORIGIN + '/') ||
      !matchUserImagePath(url.slice(USER_IMAGE_DELIVERY_ORIGIN.length))
    ) {
      throw new Error('Expected a stored terrain texture.');
    }
  }
  return { id, name, textures };
}

type SkinLookup = {
  boardSlug: string;
  skinSlug: string;
  query: TtsQuery;
  bucket: TableFileStore;
  sources: SkinSources;
  signal: AbortSignal;
};

/* Rulesets publish only their own board and skin pairs. For another combination, paint the same
 * outline that Play uses. Both paths pin the rendered bytes so saved games keep their original colours. */
export async function lookupSkin({ boardSlug, skinSlug, query, bucket, sources, signal }: SkinLookup) {
  const [board, asset] = await Promise.all([publishedBoard(query, boardSlug), skinAsset(query, skinSlug)]);
  if (!board || !asset) {
    return null;
  }
  const { id, name, textures } = asset;
  const outline = skinOutline(board.board);
  const fingerprint = skinFingerprint(outline);
  const front = customSkinFront(fingerprint, textures);
  const path = ttsPngPath(front);
  const published = await sources.resolve([path], signal);
  signal.throwIfAborted();
  let file = published[path];
  if (!file) {
    const bytes = await sources.renderCustomSkin(outline, textures, signal);
    signal.throwIfAborted();
    file = await storeTableFile(bucket, bytes, 'png');
  }
  if (parseTableFilePath(file)?.extension !== 'png') {
    throw new Error('Expected a published PNG for the skin.');
  }
  return { skinFingerprint: fingerprint, skin: { id, name, front }, files: { [path]: file } };
}
