import { v } from 'convex/values';

import type { Doc } from '../_generated/dataModel';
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

/**
 * The first page reads at most five siblings, without following their owners or ruleset links.
 * Follow the selected variant through a large family so later siblings are reachable via the last visible link.
 * Keep the default first, and keep the reader's own variant even beyond the catalogue limit.
 */
const PREVIEW_SIZE = 6;

export async function initialVariantRows(ctx: QueryCtx, variant: Doc<'factions'>) {
  if (!(await pickerVariantLabel(ctx, variant))) {
    return [];
  }
  const family = await ctx.db.get(variant.family_id);
  if (!family || family.is_deleted) {
    return [];
  }
  const ids = (await orderedVariantEntries(ctx, family)).map((entry) => entry.source_id);
  if (!ids.includes(variant._id)) {
    ids.push(variant._id);
  }
  const position = ids.indexOf(variant._id);
  const start = Math.max(1, Math.min(position, ids.length - PREVIEW_SIZE + 1));
  const preview = [...ids.slice(0, 1), ...ids.slice(start, start + PREVIEW_SIZE - 1)];
  const rows = await Promise.all(
    preview.map(async (sourceId) => {
      if (sourceId === variant._id) {
        return variant;
      }
      const id = ctx.db.normalizeId('factions', sourceId);
      return id ? await ctx.db.get(id) : null;
    })
  );
  return rows.flatMap((row) => (row && !row.is_deleted && row.family_id === family._id ? [variantPreview(row)] : []));
}
