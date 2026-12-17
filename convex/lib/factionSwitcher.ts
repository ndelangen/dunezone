import { v } from 'convex/values';

import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { pickerVariantLabel } from './factionFamilies';
import { orderedVariantEntries } from './factionFamilyCatalogue';
import { parseStoredDataOrNull } from './factionVariants';

export const variantPreviewValidator = v.object({
  _id: v.id('factions'),
  name: v.string(),
  slug: v.string(),
  play: v.union(v.null(), v.object({ startingSpice: v.number(), revival: v.union(v.string(), v.null()) })),
});

/** Keep the complete revival rule on its page when it runs too long for a comparison. */
export function variantPreview(row: Doc<'factions'>) {
  const rules = parseStoredDataOrNull(row.data)?.rules;
  const revival = rules?.revivalText.trim();
  return {
    _id: row._id,
    name: row.variant_name,
    slug: row.slug,
    play: rules
      ? { startingSpice: rules.spiceCount, revival: revival && revival.length <= 100 ? revival : null }
      : null,
  };
}

const PREVIEW_SIZE = 6;

/**
 * Keep the default first and the selected variant in view even beyond the catalogue limit.
 * The last visible link takes the reader to the next set of siblings in a large family.
 */
function previewIds(entries: readonly Doc<'catalogue_entries'>[], selected: Id<'factions'>) {
  const ids = entries.map((entry) => entry.source_id);
  if (!ids.includes(selected)) {
    ids.push(selected);
  }
  const position = ids.indexOf(selected);
  const start = Math.max(1, Math.min(position, ids.length - PREVIEW_SIZE + 1));
  return [...ids.slice(0, 1), ...ids.slice(start, start + PREVIEW_SIZE - 1)];
}

async function previewRow(ctx: QueryCtx, variant: Doc<'factions'>, sourceId: string) {
  if (sourceId === variant._id) {
    return variant;
  }
  const id = ctx.db.normalizeId('factions', sourceId);
  return id ? await ctx.db.get(id) : null;
}

/** Read at most five siblings without following their owners or ruleset links. */
export async function initialVariantRows(ctx: QueryCtx, variant: Doc<'factions'>) {
  if (!(await pickerVariantLabel(ctx, variant))) {
    return [];
  }
  const family = await ctx.db.get(variant.family_id);
  if (!family || family.is_deleted) {
    return [];
  }
  const preview = previewIds(await orderedVariantEntries(ctx, family), variant._id);
  const rows = await Promise.all(preview.map((sourceId) => previewRow(ctx, variant, sourceId)));
  return rows.flatMap((row) => {
    if (!row || row.is_deleted) {
      return [];
    }
    return row.family_id === family._id ? [variantPreview(row)] : [];
  });
}
