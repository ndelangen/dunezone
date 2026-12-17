import type { z } from 'zod';

import { rulebookIllustrationConfigurationSchema } from '../../src/shared/rulebooks/annotatedIllustration';
import {
  canonicalRulebookCoverControlValues,
  rulebookContentsV1Schema,
  rulebookEditionContentsV1Schema,
} from '../../src/shared/rulebooks/contents';
import type { assetExplainerBlockSchema, RulebookContentsV1 } from '../../src/shared/rulebooks/contents';
import { createRulebookEditorialStarterContents } from '../../src/shared/rulebooks/fixtures';
import type { RulebookSettings } from '../../src/shared/rulebooks/settings';
import { sha256Hex } from '../../src/shared/sha256';
import type { Doc, Id } from '../_generated/dataModel';
import type { MutationCtx, QueryCtx } from '../types';
import { canonicalJson } from './canonicalJson';

type ReadCtx = Pick<QueryCtx, 'db'> | Pick<MutationCtx, 'db'>;
type EditionIdentity = Pick<Doc<'rulebook_editions'>, '_id'>;

export function rulebookContentsMatch(left: unknown, right: unknown) {
  return canonicalJson(left) === canonicalJson(right);
}

/**
 * The version every stored Contents hash starts with.
 * A stored hash depends on everything between the stored value and the canonical JSON: the draft and Edition schemas in `src/shared/rulebooks/contents.ts` (their defaults, stripped keys and transforms), `canonicalRulebookCoverControlValues`, and `canonicalJson` in `./canonicalJson`.
 * Change the version whenever any of those changes what it outputs for a stored document, so a hash written under the old rules is never compared with one written under the new.
 * A hash with any other prefix makes the editor fall back to comparing the documents themselves.
 * Production does not rerun a finished migration, so a new version ships with new `rulebook_contents_hash_*` migration ids that rewrite every row.
 * The pinned hash in `rulebookEditionContents.test.ts` fails when one of those inputs changes, which is the prompt to make that decision.
 */
export const RULEBOOK_CONTENTS_HASH_VERSION = 'v1:';

/** A digest of the canonical rendering, so two values hash equal exactly when `rulebookContentsMatch` calls them equal. */
export function rulebookContentsHash(value: unknown) {
  return `${RULEBOOK_CONTENTS_HASH_VERSION}${sha256Hex(canonicalJson(value))}`;
}

/** Contents as the editor compares them: a Cover's footer is compared as its own region, wherever an earlier editor stored it. */
function comparableContents(contents: RulebookContentsV1): RulebookContentsV1 {
  return {
    ...contents,
    pagesById: Object.fromEntries(
      Object.entries(contents.pagesById).map(([id, page]) => [
        id,
        page.layoutId === 'cover'
          ? { ...page, controlValues: canonicalRulebookCoverControlValues(page.controlValues) }
          : page,
      ])
    ),
  };
}

/** Whether a saved draft and an Edition hold the same Rulebook, after each has been parsed by its own schema. */
export function comparableRulebookContentsMatch(left: RulebookContentsV1, right: RulebookContentsV1) {
  return rulebookContentsMatch(comparableContents(left), comparableContents(right));
}

/**
 * The hash of a stored draft's Contents, taken over exactly what `comparableRulebookContentsMatch` compares after the draft schema parses it.
 * Returns undefined when the value does not parse, which leaves the row to the full comparison.
 */
export function rulebookDraftContentsHash(stored: unknown) {
  const parsed = rulebookContentsV1Schema.safeParse(stored);
  return parsed.success ? rulebookContentsHash(comparableContents(parsed.data)) : undefined;
}

/**
 * The hash of an Edition's stored Contents, taken over exactly what `comparableRulebookContentsMatch` compares after the Edition schema parses it.
 * Returns undefined when the value does not parse, which leaves the row to the full comparison.
 */
export function rulebookEditionContentsHash(stored: unknown) {
  const parsed = rulebookEditionContentsV1Schema.safeParse(stored);
  return parsed.success ? rulebookContentsHash(comparableContents(parsed.data)) : undefined;
}

const blankEditionHash = rulebookEditionContentsHash(createRulebookEditorialStarterContents());

/** Only a known match to the untouched editor template is blank. Older rows without a hash stay eligible. */
export function isBlankRulebookEdition(edition: Pick<Doc<'rulebook_editions'>, 'contents_hash'>): boolean {
  return blankEditionHash !== undefined && edition.contents_hash === blankEditionHash;
}

/**
 * Compares two stored hashes, or returns undefined when either is missing or was written under another version.
 * Undefined means the caller has to compare the documents themselves.
 */
export function rulebookContentsHashesMatch(left: string | undefined, right: string | undefined) {
  if (!left?.startsWith(RULEBOOK_CONTENTS_HASH_VERSION) || !right?.startsWith(RULEBOOK_CONTENTS_HASH_VERSION)) {
    return undefined;
  }
  return left === right;
}

/** Settings and Contents travel together without changing the existing Contents digest. */
export function rulebookAuthoredHash(settings: RulebookSettings, contentsHash: string | undefined) {
  return contentsHash?.startsWith(RULEBOOK_CONTENTS_HASH_VERSION)
    ? `authored-v1:${sha256Hex(canonicalJson({ settings, contentsHash }))}`
    : undefined;
}

export function rulebookAuthoredHashesMatch(left: string | undefined, right: string | undefined) {
  if (!left?.startsWith('authored-v1:') || !right?.startsWith('authored-v1:')) {
    return undefined;
  }
  return left === right;
}

/** Reads one Edition's Contents without making metadata callers join every Contents document. */
export async function contentsForRulebookEdition(ctx: ReadCtx, edition: EditionIdentity) {
  const stored = await ctx.db
    .query('rulebook_edition_contents')
    .withIndex('by_edition_id', (q) => q.eq('edition_id', edition._id))
    .unique();
  if (stored) {
    return stored.contents;
  }
  throw new Error(`Rulebook Edition ${edition._id} Contents not found`);
}

function illustrationConfiguration(block: z.infer<typeof assetExplainerBlockSchema>) {
  return {
    source: block.source,
    numbering: block.numbering,
    colorMode: block.colorMode,
    ...(block.sectorLines ? { sectorLines: true } : {}),
    items: block.itemOrder.map((id) => {
      const { text: _text, ...item } = block.itemsById[id]!;
      return item;
    }),
  };
}

/** An indexed miss is definitive, while older Editions still read their original Contents. */
export async function configurationForEditionIllustration(
  ctx: QueryCtx,
  edition: Pick<Doc<'rulebook_editions'>, '_id' | 'illustrations_indexed'>,
  pageId: string,
  blockId: string
) {
  if (edition.illustrations_indexed) {
    const row = await ctx.db
      .query('rulebook_edition_illustrations')
      .withIndex('by_edition_id_and_page_id_and_block_id', (q) =>
        q.eq('edition_id', edition._id).eq('page_id', pageId).eq('block_id', blockId)
      )
      .unique();
    return row?.configuration;
  }
  const parsed = rulebookEditionContentsV1Schema.safeParse(await contentsForRulebookEdition(ctx, edition));
  const page = parsed.success && parsed.data.pageOrder.includes(pageId) ? parsed.data.pagesById[pageId] : null;
  const block = page?.blocksById[blockId];
  if (
    !page ||
    block?.kind !== 'asset-explainer' ||
    !Object.values(page.blockOrderByRegion).some((ids) => ids.includes(blockId))
  ) {
    return undefined;
  }
  return rulebookIllustrationConfigurationSchema.parse(illustrationConfiguration(block));
}

/** Writes the whole lookup before marking it complete, in the same transaction as its Edition. */
export async function indexRulebookEditionIllustrations(
  ctx: MutationCtx,
  editionId: Id<'rulebook_editions'>,
  contents: unknown
) {
  const parsed = rulebookEditionContentsV1Schema.safeParse(contents);
  if (!parsed.success) {
    return;
  }
  const rows: Omit<Doc<'rulebook_edition_illustrations'>, '_id' | '_creationTime'>[] = [];
  for (const page of Object.values(parsed.data.pagesById)) {
    for (const block of Object.values(page.blocksById)) {
      if (block.kind !== 'asset-explainer') {
        continue;
      }
      const configuration = rulebookIllustrationConfigurationSchema.safeParse(illustrationConfiguration(block));
      if (!configuration.success) {
        /* An Edition with an oversized drawing can still publish and use its existing resolution path. */
        return;
      }
      rows.push({ edition_id: editionId, page_id: page.id, block_id: block.id, configuration: configuration.data });
    }
  }
  for (const row of rows) {
    await ctx.db.insert('rulebook_edition_illustrations', row);
  }
  await ctx.db.patch('rulebook_editions', editionId, { illustrations_indexed: true });
}

/** Writes immutable Contents and their illustration lookup beside the Edition metadata. */
export async function insertRulebookEditionContents(
  ctx: MutationCtx,
  editionId: Id<'rulebook_editions'>,
  contents: unknown
) {
  await ctx.db.insert('rulebook_edition_contents', {
    edition_id: editionId,
    contents,
  });
  await indexRulebookEditionIllustrations(ctx, editionId, contents);
}
