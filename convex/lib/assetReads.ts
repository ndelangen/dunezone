import { NO_DECK_BACK_HREF } from '../../src/shared/asset-publishing/fallbacks';
import { isPublicationAssetType, publishedHref } from '../../src/shared/asset-publishing/publicationTargets';
import { holdsBundleMembership } from '../../src/shared/assets/types';
import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { authoredDeckCardback, deckCardbackOf, ownPublishedFace, tokenBackOf } from './assetBacks';
import { assetDisplayName } from './assetInput';
import { resolveBackgrounds } from './backgroundPresets';
import { presetFromKey } from './cardbackPresets';
import type { CardbackPresetMemo } from './cardbackPresets';

/*
 * The asset pages and Play read the same faces and memberships.
 * Importing convex/assets.ts from Play would load editor validators and rulebook fixtures before the first database read.
 */

/** Find the live asset at this address. A deleted asset keeps its slug but returns null. */
export async function liveAsset(ctx: QueryCtx, type: string, slug: string) {
  /* The type is part of the index range, so assets of other types that share the slug are never read. */
  const holders = await ctx.db
    .query('assets')
    .withIndex('by_type_and_slug', (q) => q.eq('type', type).eq('slug', slug))
    .take(50);
  return holders.find((candidate) => !candidate.is_deleted) ?? null;
}

/** The relation kind distinguishes cards in decks from tokens in bundles in the same table. */
export const DECK_CARD = 'deck-card';
export const BUNDLE_TOKEN = 'bundle-token';

/** Which kind a container's membership rows carry, and therefore what it is allowed to hold. */
export const CONTAINER_KINDS: Record<string, { kind: string; holds: (type: string) => boolean; noun: string }> = {
  deck: { kind: DECK_CARD, holds: (type) => type.startsWith('card-'), noun: 'cards' },
  bundle: { kind: BUNDLE_TOKEN, holds: holdsBundleMembership, noun: 'tokens' },
};

/** Return the live token supplying the back, or null. Deleting the target leaves its reference in place. */
export async function tokenBackFor(ctx: QueryCtx, data: unknown) {
  const back = tokenBackOf(data);
  if (back?.mode !== 'reference' || typeof back.asset_id !== 'string') {
    return null;
  }
  const target = await ctx.db.get('assets', back.asset_id as Id<'assets'>);
  return target && !target.is_deleted ? target : null;
}

/**
 * Return the deck that supplies the cardback, or null if the reference no longer works.
 * Use the same authored cardback check as the catalogue so the detail page and tile agree.
 */
export async function referencedCardbackDeck(ctx: QueryCtx, row: Doc<'assets'>) {
  if (row.type !== 'deck') {
    return null;
  }
  const cardback = deckCardbackOf(row.data);
  if (cardback?.mode !== 'reference' || typeof cardback.asset_id !== 'string') {
    return null;
  }
  const target = await cardbackTarget(ctx, cardback.asset_id as Id<'assets'>);
  return target && authoredDeckCardback(target) ? target : null;
}

/** The maximum number of distinct members in a deck or bundle. */
export const CONTAINER_MEMBER_LIMIT = 500;

/**
 * A container's member rows with their counts, soft-deleted members filtered out at read time.
 * The asset page and Play's capture read the same members and project them differently.
 */
export async function membersOf(ctx: QueryCtx, containerId: Id<'assets'>, kind: string) {
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', containerId).eq('kind', kind))
    .take(CONTAINER_MEMBER_LIMIT + 1);
  const truncated = relations.length > CONTAINER_MEMBER_LIMIT;
  const page = truncated ? relations.slice(0, CONTAINER_MEMBER_LIMIT) : relations;
  const entries = [];
  for (const relation of page) {
    const member = await ctx.db.get('assets', relation.to_asset_id);
    if (member && !member.is_deleted) {
      entries.push({ row: member, count: relation.count });
    }
  }
  return { entries, truncated };
}

export const DECKS_PER_CARD_LIMIT = 100;

async function cardbackTarget(ctx: QueryCtx, id: Id<'assets'>, memo?: Map<Id<'assets'>, Doc<'assets'> | null>) {
  if (memo?.has(id)) {
    return memo.get(id) ?? null;
  }
  const target = await ctx.db.get('assets', id);
  memo?.set(id, target);
  return target;
}

/**
 * Resolve a saved face and its listing data without changing the editor's stored data.
 * A referenced deck uses its target's authored cardback and publication, including the target's cache token.
 * Target reads are memoized within the query, and references are only one level deep.
 * A dangling reference uses the shared no-cardback image and presents `cardback: null` to existing callers.
 */
export async function presentedAppearance(
  ctx: QueryCtx,
  row: Doc<'assets'>,
  deckBacks: Map<Id<'assets'>, Doc<'assets'> | null>,
  presets: CardbackPresetMemo
) {
  const href = ownPublishedFace(row);
  if (row.type === 'bundle') {
    return { data: await resolveBackgrounds(ctx, row.data), href };
  }
  if (row.type !== 'deck') {
    return { data: row.data, href };
  }
  const cardback = deckCardbackOf(row.data);
  if (cardback?.mode === 'preset') {
    const preset = await presetFromKey(ctx, cardback.key, presets);
    return { data: { ...row.data, cardback: preset?.cardback ?? null }, href: preset?.href ?? null };
  }
  if (cardback?.mode !== 'reference') {
    return { data: row.data, href };
  }
  return await referencedAppearance(ctx, row, cardback.asset_id, deckBacks);
}

async function referencedAppearance(
  ctx: QueryCtx,
  row: Doc<'assets'>,
  targetId: unknown,
  deckBacks: Map<Id<'assets'>, Doc<'assets'> | null>
) {
  const target =
    typeof targetId === 'string' && targetId ? await cardbackTarget(ctx, targetId as Id<'assets'>, deckBacks) : null;
  const composition = target ? authoredDeckCardback(target) : null;
  return {
    data: { ...(row.data as Record<string, unknown>), cardback: composition },
    href: target && composition ? publishedHref('deck', target._id, target.updated_at) : NO_DECK_BACK_HREF,
  };
}

/**
 * The creation page shows a deck or token bundle with its name, piece count and one face.
 * A deck shows its Cardback, a bundle its first token, with that token's type so the caller cuts it to its shape.
 */
export async function containerSummary(ctx: QueryCtx, row: Doc<'assets'>) {
  const kind = CONTAINER_KINDS[row.type]?.kind;
  if (!kind) {
    return null;
  }
  /* Counted from the relation rows alone, so a summary costs one index range however large the container: a deleted member still counts until it is unlinked. */
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', row._id).eq('kind', kind))
    .take(CONTAINER_MEMBER_LIMIT + 1);
  const truncated = relations.length > CONTAINER_MEMBER_LIMIT;
  const counted = truncated ? relations.slice(0, CONTAINER_MEMBER_LIMIT) : relations;
  const count = counted.reduce((total, relation) => total + relation.count, 0);
  if (row.type === 'deck') {
    const appearance = await presentedAppearance(ctx, row, new Map(), new Map());
    return { name: assetDisplayName(row), count, truncated, face: appearance.href, faceType: 'deck' };
  }
  const first = await firstLiveMember(ctx, counted);
  return {
    name: assetDisplayName(row),
    count,
    truncated,
    face: first && isPublicationAssetType(first.type) ? publishedHref(first.type, first._id, first.updated_at) : null,
    faceType: first?.type ?? 'token-disc',
  };
}

const FACE_SCAN_LIMIT = 5;

/* The first member that is not deleted, from a few relations at most, to show as a bundle's face. */
async function firstLiveMember(ctx: QueryCtx, relations: Doc<'asset_relations'>[]) {
  for (const relation of relations.slice(0, FACE_SCAN_LIMIT)) {
    const member = await ctx.db.get('assets', relation.to_asset_id);
    if (member && !member.is_deleted) {
      return member;
    }
  }
  return null;
}
