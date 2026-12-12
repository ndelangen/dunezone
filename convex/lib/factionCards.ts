import type { Triggers } from 'convex-helpers/server/triggers';
import { z } from 'zod';

import { parseFactionMemberPublicationId } from '../../src/shared/asset-publishing/componentPublication';
import type { DataModel, Doc, Id } from '../_generated/dataModel';
import type { MutationCtx } from '../_generated/server';
import { canonicalJson } from './canonicalJson';
import {
  FACTION_CARD_PROJECTION,
  factionCardImages,
  factionCardPictures,
  toCatalogueFaction,
} from './factionCatalogue';
import type { CatalogueFaction } from './factionCatalogue';

/*
 * The card a faction list draws, derived at the faction write in the same transaction by the catalogue's own projection.
 * A row whose stored data no longer parses keeps `data: null`, so a broken legacy faction never blocks its own write.
 * A reader falls back to the faction for such a card, so the catalogue still throws on it as it always has.
 */
export function factionCardData(faction: Doc<'factions'>): CatalogueFaction['data'] | null {
  try {
    return toCatalogueFaction(faction, []).data;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return null;
    }
    throw error;
  }
}

/**
 * The card's picture addresses, each with the cache token of the capture published there now.
 * A card holds them so a faction list reads no publication rows;
 * the publication trigger below rewrites the card when a picture is published.
 */
async function cardImages(ctx: MutationCtx, faction: Doc<'factions'>, data: CatalogueFaction['data'] | null) {
  if (!data) {
    return undefined;
  }
  const tokens = new Map<string, string>();
  for (const picture of factionCardPictures(faction._id, data)) {
    const publication = await ctx.db
      .query('publication_assets')
      .withIndex('by_asset_type_and_asset_id', (q) =>
        q.eq('asset_type', picture.assetType).eq('asset_id', picture.assetId)
      )
      .unique();
    if (publication) {
      tokens.set(`${picture.assetType}/${picture.assetId}`, publication.cache_token);
    }
  }
  return factionCardImages(faction._id, data, (assetType, assetId) => tokens.get(`${assetType}/${assetId}`));
}

async function cardFields(ctx: MutationCtx, faction: Doc<'factions'>) {
  const data = factionCardData(faction);
  const images = await cardImages(ctx, faction, data);
  return {
    faction_id: faction._id,
    owner_id: faction.owner_id,
    group_id: faction.group_id,
    slug: faction.slug,
    created_at: faction.created_at,
    updated_at: faction.updated_at,
    is_deleted: faction.is_deleted,
    faction_creation_time: faction._creationTime,
    projection: FACTION_CARD_PROJECTION,
    data,
    ...(images ? { images } : {}),
  };
}

/** Writes, replaces or removes the card for one faction; rerunning it on an unchanged faction writes nothing. */
export async function syncFactionCard(ctx: MutationCtx, id: Id<'factions'>, faction: Doc<'factions'> | null) {
  const previous = await ctx.db
    .query('faction_cards')
    .withIndex('by_faction', (q) => q.eq('faction_id', id))
    .unique();
  if (!faction) {
    if (previous) {
      await ctx.db.delete(previous._id);
    }
    return;
  }
  const fields = await cardFields(ctx, faction);
  if (!previous) {
    await ctx.db.insert('faction_cards', fields);
    return;
  }
  const { _id, _creationTime, ...stored } = previous;
  if (canonicalJson(stored) !== canonicalJson(fields)) {
    await ctx.db.replace(_id, fields);
  }
}

export function registerFactionCardTriggers(triggers: Triggers<DataModel, MutationCtx>) {
  triggers.register('factions', async (ctx, change) => {
    await syncFactionCard(ctx, change.id, change.newDoc);
  });
  /* A published token or Leader picture gets a new address; the card that draws it is rewritten to carry it. */
  triggers.register('publication_assets', async (ctx, change) => {
    const publication = change.newDoc ?? change.oldDoc;
    const factionId = publication ? pictureFactionId(ctx, publication.asset_type, publication.asset_id) : null;
    if (factionId) {
      await syncFactionCard(ctx, factionId, await ctx.db.get('factions', factionId));
    }
  });
}

/** The faction whose card may draw this published picture, or null for any other publication. */
function pictureFactionId(ctx: MutationCtx, assetType: string, assetId: string): Id<'factions'> | null {
  if (assetType === 'faction-token') {
    return ctx.db.normalizeId('factions', assetId);
  }
  if (assetType === 'faction-leader') {
    const identity = parseFactionMemberPublicationId(assetId);
    return identity ? ctx.db.normalizeId('factions', identity.factionId) : null;
  }
  return null;
}
