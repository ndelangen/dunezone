import { v } from 'convex/values';

import type { Doc } from '../_generated/dataModel';
import { assetBrowseEntryValidator, toAssetCatalogueEntry } from '../assets';
import type { QueryCtx } from '../types';
import { resolveBackgrounds } from './backgroundPresets';
import { catalogueFactionValidator } from './collaborativeAccessValidators';
import { factionCardImages, listFactionRulesetCovers, toCatalogueFaction } from './factionCatalogue';
import type { liveFaqReferenceTarget } from './faqReferences';

export const faqReferencePreviewValidator = v.union(
  v.object({ kind: v.literal('faction'), id: v.id('factions'), faction: catalogueFactionValidator }),
  v.object({ kind: v.literal('asset'), id: v.id('assets'), asset: assetBrowseEntryValidator })
);

export async function faqReferencePreview(
  ctx: QueryCtx,
  target: NonNullable<Awaited<ReturnType<typeof liveFaqReferenceTarget>>>
) {
  if (target.kind === 'faction') {
    return {
      kind: 'faction' as const,
      id: target.faction._id,
      faction: await factionPreview(ctx, target.faction),
    };
  }
  return { kind: 'asset' as const, id: target.asset._id, asset: await toAssetCatalogueEntry(ctx, target.asset) };
}

/* A linked faction as a catalogue card, its pictures at the addresses its card keeps, so a preview and a list link the same picture. */
async function factionPreview(ctx: QueryCtx, faction: Doc<'factions'>) {
  const [rulesets, card] = await Promise.all([
    listFactionRulesetCovers(ctx, faction._id),
    ctx.db
      .query('faction_cards')
      .withIndex('by_faction', (q) => q.eq('faction_id', faction._id))
      .unique(),
  ]);
  const projected = await resolveBackgrounds(ctx, toCatalogueFaction(faction, rulesets));
  return { ...projected, images: factionCardImages(faction._id, projected.data, card?.picture_tokens) };
}
