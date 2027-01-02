import type { Infer } from 'convex/values';

import { factionMemberPublicationId } from '../../src/shared/asset-publishing/componentPublication';
import { publishedHref } from '../../src/shared/asset-publishing/publicationTargets';
import { compareCodeUnits } from '../../src/shared/compareText';
import {
  FACTION_CARD_LEADER_COUNT,
  FACTION_CATALOGUE_PAGE_SIZE,
  FACTION_CATALOGUE_QUERY_LIMIT,
  parseCataloguePage,
  parseComplexityRange,
} from '../../src/shared/factions/catalogueSearch';
import type { FactionCatalogueSearch, FactionCatalogueSort } from '../../src/shared/factions/catalogueSearch';
import { complexityOutOfTen, effectiveComplexity } from '../../src/shared/factions/complexity';
import { ORIGINAL_VARIANT_NAME } from '../../src/shared/factions/variantFields';
import { rulesetCoverThumbUrl } from '../../src/shared/rulesets/cover';
import type { Doc, Id } from '../_generated/dataModel';
import type { QueryCtx } from '../types';
import { resolveBackgrounds } from './backgroundPresets';
import { catalogueEditedAt, catalogueNameKey, catalogueSearchText, catalogueTimestamp } from './catalogueEntryShape';
import type { CatalogueKind } from './catalogueEntryShape';
import {
  ALL_PARTITION,
  catalogueSearchLimit,
  catalogueSearchReach,
  countCataloguePartitions,
  selectCataloguePage,
  selectCatalogueSearch,
} from './catalogueOrder';
import type { CatalogueDirection, CatalogueSort } from './catalogueOrder';
import type { catalogueFactionValidator, rulesetCitationValidator } from './collaborativeAccessValidators';
import { parseStoredFactionForRead } from './factionInput';
import { loadPublicProfileBySlug } from './profileAddress';
import { profileListName } from './profileCatalogue';

/** A ruleset as a faction card cites it: the summary, and the cover thumb its small picture draws, or null where it has no cover. */
export type FactionRulesetSummary = Infer<typeof rulesetCitationValidator>;

/** Derived from the wire contract, so the projection below cannot quietly ship a field the validator rejects. */
export type CatalogueFaction = Infer<typeof catalogueFactionValidator>;

/**
 * The single narrowing site (#642): every catalogue-shaped surface builds its rows here.
 * Stored data is parsed in full first, because the parse is the read-time correctness check;
 * only what the surfaces draw survives onto the wire.
 * `faction_cards` stores this output, so a change to it, or to what the stored data must be to parse, bumps `FACTION_CARD_PROJECTION` below and ships a migration that rewrites the cards.
 */
export function toCatalogueFaction(row: Doc<'factions'>, rulesets: FactionRulesetSummary[]): CatalogueFaction {
  const { name, emblem, background, factionLeader, leaders, complexity } = parseStoredFactionForRead(row.data);
  const data = { name, emblem, background, factionLeader, leaders, complexity };
  return {
    _id: row._id,
    slug: row.slug,
    created_at: row.created_at,
    updated_at: row.updated_at,
    data,
    rulesets,
    images: factionCardImages(row._id, data),
  };
}

type CardMembers = Pick<CatalogueFaction['data'], 'factionLeader' | 'leaders'>;

/** The published pictures a faction card draws: its token, then its faction leader and first Leaders. */
export function factionCardPictures(factionId: string, data: CardMembers) {
  return [
    { key: null, assetType: 'faction-token' as const, assetId: factionId },
    ...[data.factionLeader, ...data.leaders.slice(0, FACTION_CARD_LEADER_COUNT)].map((member) => ({
      key: member.memberId,
      assetType: 'faction-leader' as const,
      assetId: factionMemberPublicationId(factionId, member.memberId),
    })),
  ];
}

/** The cache tokens a card keeps for the published pictures it draws; see `faction_cards.picture_tokens`. */
export type FactionCardPictureTokens = NonNullable<Doc<'faction_cards'>['picture_tokens']>;

/**
 * The addresses of the pictures a faction card draws.
 * Each carries its capture's cache token where `tokens` holds one, so the address changes only when a new picture is published;
 * without one it is the bare address, which serves whatever is published there.
 */
export function factionCardImages(
  factionId: string,
  data: CardMembers,
  tokens?: FactionCardPictureTokens
): CatalogueFaction['images'] {
  const images: CatalogueFaction['images'] = { faction: '', members: {} };
  for (const picture of factionCardPictures(factionId, data)) {
    if (picture.key === null) {
      images.faction = publishedHref(picture.assetType, picture.assetId, tokens?.faction);
    } else {
      images.members[picture.key] = publishedHref(picture.assetType, picture.assetId, tokens?.members[picture.key]);
    }
  }
  return images;
}

/**
 * The address of a faction's published token, for a surface that draws only that.
 * It carries the capture's cache token from the faction's card, so it changes when a new token is published, not when the faction is saved.
 */
export async function factionTokenHref(ctx: QueryCtx, factionId: Id<'factions'>) {
  const card = await ctx.db
    .query('faction_cards')
    .withIndex('by_faction', (q) => q.eq('faction_id', factionId))
    .unique();
  return publishedHref('faction-token', factionId, card?.picture_tokens?.faction);
}

/*
 * The version of `toCatalogueFaction`'s `data` that `faction_cards` stores.
 * Its picture tokens are kept apart and turned into addresses on read, so the address scheme and the pictures a card draws can change without a card rewrite.
 * Production never reruns a finished migration, so a change to that output leaves every existing card stale until its faction is saved again.
 * Such a change bumps this number and ships a new `faction_cards_v*` migration id that rewrites every card; until then a reader falls back to the faction for a card of another version.
 */
/* 2: the emblem rename, rebuilt in production by `faction_cards_v2`; `faction_cards_v1` rebuilds at the current version on a snapshot replay, so the next bump ships `faction_cards_v3`. */
export const FACTION_CARD_PROJECTION = 2;

/**
 * The catalogue row a card stands for, read without the faction's authored blob.
 * A card from another projection version, or one whose faction did not parse when it was written, falls back to the faction itself, which is parsed afresh and throws as the catalogue always has.
 * A card of the current version is trusted as written, which is why a stricter parse also bumps the version.
 */
export async function catalogueFactionFromCard(
  ctx: QueryCtx,
  card: Doc<'faction_cards'>,
  rulesets: FactionRulesetSummary[]
): Promise<CatalogueFaction> {
  if (card.projection === FACTION_CARD_PROJECTION && card.data !== null) {
    return {
      _id: card.faction_id,
      slug: card.slug,
      created_at: card.created_at,
      updated_at: card.updated_at,
      data: {
        ...(card.data as CatalogueFaction['data']),
        background: await resolveBackgrounds(ctx, (card.data as CatalogueFaction['data']).background),
      },
      rulesets,
      images: factionCardImages(card.faction_id, card.data as CatalogueFaction['data'], card.picture_tokens),
    };
  }
  const faction = await ctx.db.get('factions', card.faction_id);
  if (!faction) {
    throw new Error(`Faction ${card.faction_id} missing for its card ${card._id}`);
  }
  const projected = toCatalogueFaction(faction, rulesets);
  return {
    ...projected,
    data: { ...projected.data, background: await resolveBackgrounds(ctx, projected.data.background) },
    images: factionCardImages(faction._id, projected.data, card.picture_tokens),
  };
}

async function listActiveRulesetSummaries(ctx: QueryCtx): Promise<FactionRulesetSummary[]> {
  const rows = await ctx.db
    .query('rulesets')
    .withIndex('by_deleted_name', (q) => q.eq('is_deleted', false))
    .take(500);

  return rows.map((row) => ({ id: row._id, slug: row.slug, name: row.name, coverThumbUrl: rulesetCoverThumbUrl(row) }));
}

function compareRulesets(left: FactionRulesetSummary, right: FactionRulesetSummary) {
  return left.name.localeCompare(right.name) || String(left.id).localeCompare(String(right.id));
}

/* A faction's links are curated by hand; this bound is a ceiling on nonsense, the same one the detail page reads with. */
const FACTION_LINK_LIMIT = 500;

/** The list of one member's live factions, for their profile's first few and the catalogue's `owner` filter. */
export function factionOwnerPartition(ownerId: Id<'users'>) {
  return `owner:${ownerId}`;
}

/**
 * What the catalogue searches and sorts on, read from the authored blob.
 * A blob the full read refuses still lists under its raw name, so a legacy row never fails the save that touched it.
 * The catalogue page that shows such a row fails loudly.
 */
function factionSearchFields(data: unknown) {
  try {
    const faction = parseStoredFactionForRead(data);
    return {
      name: faction.name,
      names: [faction.name, faction.factionLeader.name, ...faction.leaders.map((leader) => leader.name)],
      complexity: effectiveComplexity(faction.complexity),
    };
  } catch {
    const raw = (data ?? {}) as { name?: unknown };
    const name = typeof raw.name === 'string' ? raw.name : '';
    return { name, names: [name], complexity: 0 };
  }
}

/**
 * A variant is found by its own name too, except the name every first variant got by default, which would match nearly every faction (#2929).
 */
function variantSearchNames(names: string[], variantName: string) {
  return variantName !== ORIGINAL_VARIANT_NAME ? [...names, variantName] : names;
}

/**
 * The faction kind of `catalogue_entries`: one entry per live faction, faceted by every ruleset it is linked to and by its owner.
 * Which of those rulesets are live is resolved when the catalogue is read, so deleting a ruleset rewrites no entry;
 * a card reads its rulesets off the facets and passes the owner's over, as no ruleset is named that way.
 */
export const factionCatalogueKind: CatalogueKind = {
  sorts: ['name', 'created', 'updated', 'complexity'],
  expected: async (ctx, sourceId) => {
    const factionId = ctx.db.normalizeId('factions', sourceId);
    const faction = factionId ? await ctx.db.get('factions', factionId) : null;
    if (!faction || faction.is_deleted) {
      return null;
    }
    const links = await ctx.db
      .query('ruleset_factions')
      .withIndex('by_faction', (q) => q.eq('faction_id', faction._id))
      .take(FACTION_LINK_LIMIT);
    if (links.length === FACTION_LINK_LIMIT) {
      console.warn(
        `Faction ${faction._id} has ${FACTION_LINK_LIMIT} or more ruleset links; the catalogue lists it under the first ${FACTION_LINK_LIMIT}.`
      );
    }
    const { name, names, complexity } = factionSearchFields(faction.data);
    return {
      family_id: faction.family_id,
      kind: 'faction',
      source_id: faction._id,
      slug: faction.slug,
      search_text: catalogueSearchText(variantSearchNames(names, faction.variant_name)),
      name_key: catalogueNameKey(name),
      created_at: catalogueTimestamp(faction.created_at),
      updated_at: catalogueTimestamp(faction.updated_at),
      edited_at: catalogueEditedAt(faction.created_at, faction.updated_at),
      complexity,
      complexity_score: complexityOutOfTen(complexity),
      facets: [
        ...[...new Set(links.map((link) => link.ruleset_id))].sort(compareCodeUnits),
        factionOwnerPartition(faction.owner_id),
      ],
    };
  },
  listedSourceIds: async (ctx, limit) => {
    const rows = await ctx.db
      .query('factions')
      .withIndex('by_deleted', (q) => q.eq('is_deleted', false))
      .take(limit);
    return rows.map((row) => row._id);
  },
};

export type FactionCatalogueQuery = FactionCatalogueSearch;

/** A reader's sort as the aggregate orders it: names A to Z, dates newest first. */
function catalogueOrderOf(sort: FactionCatalogueSort | undefined): {
  sort: CatalogueSort;
  direction: CatalogueDirection;
} {
  switch (sort) {
    case 'created':
      return { sort: 'created', direction: 'desc' };
    case 'updated':
      return { sort: 'updated', direction: 'desc' };
    case 'complexity-asc':
      return { sort: 'complexity', direction: 'asc' };
    case 'complexity-desc':
      return { sort: 'complexity', direction: 'desc' };
    case 'name':
    case undefined:
      return { sort: 'name', direction: 'asc' };
  }
  throw new Error('Unreachable');
}

/** The newest dated entry, and the most recently edited one that is not that arrival. */
async function selectSpotlightEntries(ctx: QueryCtx) {
  const list = (index: 'by_kind_partition_created' | 'by_kind_partition_edited', field: 'created_at' | 'edited_at') =>
    ctx.db
      .query('catalogue_entries')
      .withIndex(index, (q) => q.eq('kind', 'faction_family').eq('partition', ALL_PARTITION).gt(field, 0))
      .order('desc')
      .take(2);
  const [[newArrival], edited] = await Promise.all([
    list('by_kind_partition_created', 'created_at'),
    list('by_kind_partition_edited', 'edited_at'),
  ]);
  const freshlyUpdated = edited.find((entry) => entry.source_id !== newArrival?.source_id);
  return { newArrival: newArrival ?? null, freshlyUpdated: freshlyUpdated ?? null };
}

/**
 * The member filter as the address asked it: the slug named, trimmed as the address parser trims it, and the member whose list that is.
 * Null when no slug was asked;
 * `member` null when the slug leads to no public profile, so the route drops it from the address.
 * The address resolves as a profile page's does, through renames and merges, so an old "All N factions" link keeps naming the member.
 */
async function catalogueOwner(ctx: QueryCtx, slug: string | undefined) {
  const asked = slug?.trim();
  if (!asked) {
    return null;
  }
  const profile = await loadPublicProfileBySlug(ctx, asked);
  return {
    asked,
    member: profile ? { slug: profile.slug, name: profileListName(profile) } : null,
    partition: profile ? factionOwnerPartition(profile.user_id) : null,
  };
}

/**
 * What every catalogue answer carries beside its rows: the live rulesets with their faction counts, the whole catalogue's count, the member it is narrowed to, and the two spotlight entries.
 * An unknown or deleted ruleset or member narrows nothing;
 * the route drops it from the address.
 * A member's list is read before a ruleset's, as the address parser keeps only the member.
 */
async function loadCatalogueFurniture(ctx: QueryCtx, query: FactionCatalogueQuery) {
  const [rulesets, owner] = await Promise.all([listActiveRulesetSummaries(ctx), catalogueOwner(ctx, query.owner)]);
  const partition = owner?.partition ?? rulesets.find((ruleset) => ruleset.slug === query.ruleset)?.id ?? ALL_PARTITION;
  const [counts, spotlightEntries] = await Promise.all([
    countCataloguePartitions(ctx, 'faction_family', [ALL_PARTITION, ...rulesets.map((ruleset) => ruleset.id)]),
    selectSpotlightEntries(ctx),
  ]);
  const [catalogueTotal = 0, ...rulesetCounts] = counts;
  return {
    partition,
    complexity: query.complexity ? parseComplexityRange(query.complexity) : undefined,
    text: query.q?.slice(0, FACTION_CATALOGUE_QUERY_LIMIT).trim() ?? '',
    catalogueTotal,
    /* The toolbar's list names a ruleset and counts its factions; only a card draws its cover. */
    rulesets: rulesets.map(({ id, slug, name }, index) => ({
      id,
      slug,
      name,
      factionCount: rulesetCounts[index] ?? 0,
    })),
    cardRulesets: rulesets,
    owner: owner ? { asked: owner.asked, member: owner.member } : null,
    spotlightEntries,
  };
}

type ListedFaction = Doc<'catalogue_entries'>;

/**
 * Reads the card of the variant a Faction's entry draws, naming only the live rulesets any variant is linked to, name then id.
 * The card leads to the variant it draws, at that variant's own address, so a visit never takes the Faction address's redirect.
 * That is the default variant, or on a ruleset's list the variant linked to it (#2929).
 */
function factionCardReader(ctx: QueryCtx, rulesets: FactionRulesetSummary[]) {
  const activeRulesetById = new Map<string, FactionRulesetSummary>(rulesets.map((ruleset) => [ruleset.id, ruleset]));
  return async (entry: ListedFaction | null): Promise<CatalogueFaction | null> => {
    const factionId = entry?.card_source_id ? ctx.db.normalizeId('factions', entry.card_source_id) : null;
    const row = factionId
      ? await ctx.db
          .query('faction_cards')
          .withIndex('by_faction', (q) => q.eq('faction_id', factionId))
          .unique()
      : null;
    if (!entry || !row || row.is_deleted) {
      /* A listed entry without a live card is drift: the page comes up one card short until the card backfill or the next save. */
      if (entry) {
        console.warn(`Catalogue entry for faction ${entry.source_id} has no live card ${entry.card_source_id}.`);
      }
      return null;
    }
    return catalogueFactionFromCard(
      ctx,
      row,
      entry.facets
        .map((facet) => activeRulesetById.get(facet))
        .filter((ruleset): ruleset is FactionRulesetSummary => ruleset != null)
        .sort(compareRulesets)
    );
  };
}

/** The cards of the selected entries and of the two spotlights, read together. */
async function loadCards(
  ctx: QueryCtx,
  furniture: Awaited<ReturnType<typeof loadCatalogueFurniture>>,
  entries: ListedFaction[]
) {
  const card = factionCardReader(ctx, furniture.cardRulesets);
  const [cards, newArrival, freshlyUpdated] = await Promise.all([
    Promise.all(entries.map((entry) => card(entry))),
    card(furniture.spotlightEntries.newArrival),
    card(furniture.spotlightEntries.freshlyUpdated),
  ]);
  return { cards: cards.filter((faction) => faction != null), spotlights: { newArrival, freshlyUpdated } };
}

/**
 * One page of the Faction catalogue, the same for every viewer.
 * The aggregate counts the list and finds the page's first entry;
 * a search is `loadFactionCatalogueSearch`'s, so a page ignores `q`.
 * Only the visible cards and the two spotlights read card rows.
 * A page past the end answers with no cards and the real page count, so the reader can be told where the catalogue ends.
 */
export async function loadFactionCataloguePage(ctx: QueryCtx, query: FactionCatalogueQuery) {
  const furniture = await loadCatalogueFurniture(ctx, query);
  const { partition, complexity, catalogueTotal, rulesets, owner } = furniture;
  const page = parseCataloguePage(query.page) ?? 1;
  const selection = await selectCataloguePage(ctx, {
    kind: 'faction_family',
    partition,
    ...catalogueOrderOf(query.sort),
    page,
    pageSize: FACTION_CATALOGUE_PAGE_SIZE,
    complexity,
    anyScore: true,
  });
  const { cards, spotlights } = await loadCards(ctx, furniture, selection.entries);

  return {
    cards,
    total: selection.total,
    catalogueTotal,
    complete: selection.exact,
    page,
    pageCount: Math.max(1, Math.ceil(selection.total / FACTION_CATALOGUE_PAGE_SIZE)),
    pageSize: FACTION_CATALOGUE_PAGE_SIZE,
    rulesets,
    owner,
    spotlights,
  };
}

/**
 * The best factions matching a search, the same for every viewer, with whether there are more: no count and no pages, and "Load more" asks again with a larger limit.
 * The ruleset or the member is the list searched and the complexity range still narrows it.
 */
export async function loadFactionCatalogueSearch(ctx: QueryCtx, query: FactionCatalogueQuery & { limit?: number }) {
  const furniture = await loadCatalogueFurniture(ctx, query);
  const { partition, complexity, text, catalogueTotal, rulesets, owner } = furniture;
  const limit = catalogueSearchLimit(query.limit, FACTION_CATALOGUE_PAGE_SIZE);
  const selection = await selectCatalogueSearch(ctx, { kind: 'faction_family', partition, text, limit, complexity });
  const { cards, spotlights } = await loadCards(ctx, furniture, selection.entries);

  return {
    mode: 'search' as const,
    cards,
    ...catalogueSearchReach(selection, limit, FACTION_CATALOGUE_PAGE_SIZE),
    limit,
    catalogueTotal,
    rulesets,
    owner,
    spotlights,
  };
}

/**
 * The newest few of one member's live factions and how many they have, so a profile reads a few cards whatever the member has made.
 * The cards come from the member's own card index, which every faction write keeps, and the count from the catalogue's list for the member.
 * That list is empty until its backfill has run, so the count is never less than the cards shown;
 * the catalogue narrowed to the member continues from these cards in the same newest-first order.
 */
export async function loadOwnerFactionPreview(ctx: QueryCtx, ownerId: Id<'users'>, size: number) {
  const [cards, [listed = 0], rulesets] = await Promise.all([
    ctx.db
      .query('faction_cards')
      .withIndex('by_owner_deleted_created', (q) => q.eq('owner_id', ownerId).eq('is_deleted', false))
      .order('desc')
      .take(size),
    countCataloguePartitions(ctx, 'faction', [factionOwnerPartition(ownerId)]),
    listActiveRulesetSummaries(ctx),
  ]);
  const activeRulesetById = new Map(rulesets.map((ruleset) => [ruleset.id, ruleset]));
  const factions = await Promise.all(
    cards.map(async (card) => {
      const links = await ctx.db
        .query('ruleset_factions')
        .withIndex('by_faction', (q) => q.eq('faction_id', card.faction_id))
        .take(FACTION_LINK_LIMIT);
      const live = [...new Set(links.map((link) => link.ruleset_id))]
        .map((rulesetId) => activeRulesetById.get(rulesetId))
        .filter((ruleset): ruleset is FactionRulesetSummary => ruleset != null)
        .sort(compareRulesets);
      return await catalogueFactionFromCard(ctx, card, live);
    })
  );
  return { factions, factionCount: Math.max(listed, factions.length), listedFactionCount: listed };
}

/** The live rulesets a faction is linked to, in the order the links were made. */
async function liveFactionRulesets(ctx: QueryCtx, factionId: Id<'factions'>) {
  const links = await ctx.db
    .query('ruleset_factions')
    .withIndex('by_faction', (q) => q.eq('faction_id', factionId))
    .take(500);
  const rulesets = await Promise.all(links.map((link) => ctx.db.get('rulesets', link.ruleset_id)));
  return rulesets.flatMap((ruleset) => (ruleset && !ruleset.is_deleted ? [ruleset] : []));
}

export async function listFactionRulesets(ctx: QueryCtx, factionId: Id<'factions'>) {
  return (await liveFactionRulesets(ctx, factionId)).map((ruleset) => ({
    id: ruleset._id,
    name: ruleset.name,
    slug: ruleset.slug,
  }));
}

/** The same rulesets, each with the cover thumb a small picture of it draws, or null where it has no cover. */
export async function listFactionRulesetCovers(ctx: QueryCtx, factionId: Id<'factions'>) {
  return (await liveFactionRulesets(ctx, factionId)).map((ruleset) => ({
    id: ruleset._id,
    name: ruleset.name,
    slug: ruleset.slug,
    coverThumbUrl: rulesetCoverThumbUrl(ruleset),
  }));
}
