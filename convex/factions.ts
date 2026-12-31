import { paginationOptsValidator, paginationResultValidator } from 'convex/server';
import { ConvexError, v } from 'convex/values';

import { FACTION_CATALOGUE_QUERY_LIMIT, FACTION_CATALOGUE_SORTS } from '../src/shared/factions/catalogueSearch';
import { factionExtraKey, storedFactionExtrasSchema } from '../src/shared/factions/extras';
import type { FactionExtra } from '../src/shared/factions/extras';
import type { Doc, Id } from './_generated/dataModel';
import { publicationStatusFor } from './assetPublishingStatus';
import { mutation, publicQuery, viewerQuery } from './functions';
import { isActiveProfile } from './lib/accountLifecycle';
import { liveAsset } from './lib/assetReads';
import { backgroundProjection } from './lib/backgroundPresets';
import { listCardFrontPresets } from './lib/cardFrontPresets';
import {
  assignedGroupSummary,
  liveGroupOrNull,
  loadFactionFamilyAccess,
  requireFactionFamily,
  requireFactionSoftDelete,
  requireFactionSave,
  requireGroupReassignment,
} from './lib/collaborativeAccess';
import { relatedFaqItemValidator } from './lib/collaborativeAccessValidators';
import {
  factionDetailPageValidator,
  factionValidator,
  catalogueFactionValidator,
  rulesetSummaryValidator,
} from './lib/collaborativeAccessValidators';
import { resolveGroupAssignmentForCreation } from './lib/defaultGroupPreference';
import {
  allocateFactionAddress,
  familyAt,
  liveDefaultVariant,
  mergedInto,
  variantAddressAfterSave,
} from './lib/factionAddresses';
import { listFactionRulesets, loadFactionCataloguePage, loadFactionCatalogueSearch } from './lib/factionCatalogue';
import { factionDataValidator } from './lib/factionData';
import { factionDataChange, firstLiveVariant, insertFaction } from './lib/factionFamilies';
import { factionInputForWrite, factionRowForClient, parseStoredFactionForRead } from './lib/factionInput';
import { initialVariantRows, variantPreviewValidator } from './lib/factionSwitcher';
import { inheritedFields, pushSharedFields, storeVariantData, withInheritedFields } from './lib/factionVariants';
import { loadRelatedFaqPage } from './lib/faqReferences';
import {
  buildOwnedForGroupAssignRows,
  OWNED_FOR_GROUP_ASSIGN_LIMIT,
  ownedForGroupAssignRowValidator,
} from './lib/groupAssignPicker';
import { nexusLinkOf, nexusLinkTarget } from './lib/nexusFaction';
import { requireAuthUserId } from './lib/policy';
import {
  enqueueFactionLeaderPublications,
  enqueueFactionSheetPublication,
  enqueueFactionTokenPublication,
  enqueueFactionFaces,
} from './lib/publication';
import { nowIso, slugify } from './lib/utils';
import type { MutationCtx, QueryCtx } from './types';

/** Who holds this address: a living faction or variant, a soft-deleted one whose slug stays reserved, or nobody. */
async function factionSlugHolder(ctx: QueryCtx, slug: string): Promise<'live' | 'deleted' | null> {
  const variant = await ctx.db
    .query('factions')
    .withIndex('by_slug', (q) => q.eq('slug', slug))
    .unique();
  /* A faction's own address and its variants' share one namespace (#2909). */
  const existing = variant ?? (await familyAt(ctx, slug));
  if (!existing) {
    return null;
  }
  return existing.is_deleted ? 'deleted' : 'live';
}

/** Retained for older browser bundles and the Storybook seat resolver; new editors allow repeated names. */
export const slugTaken = publicQuery({
  args: { slug: v.string() },
  returns: v.union(v.literal('live'), v.literal('deleted'), v.null()),
  handler: async (ctx, args) => (args.slug === 'create' ? null : await factionSlugHolder(ctx, args.slug)),
});

function factionDataForClient(data: unknown) {
  return parseStoredFactionForRead(data);
}

/**
 * The variant a page is for: live, or NOT_FOUND.
 * A faction's own address answers with its default variant, whose own address the page then moves to (#2909).
 */
async function liveFactionBySlug(ctx: QueryCtx, slug: string) {
  const row =
    (await ctx.db
      .query('factions')
      .withIndex('by_slug', (q) => q.eq('slug', slug))
      .unique()) ?? (await liveDefaultVariant(ctx, await mergedInto(ctx, await familyAt(ctx, slug))));
  if (!row || row.is_deleted) {
    throw new ConvexError({ code: 'NOT_FOUND', message: `Faction with slug ${slug} not found` });
  }
  return row;
}

/** Faction detail page bundle (view, edit, and sheet preview): the same for every viewer. */
async function loadFactionDetailPage(ctx: QueryCtx, row: Doc<'factions'>) {
  const ownerProfile = await ctx.db
    .query('profiles')
    .withIndex('by_user_id', (q) => q.eq('user_id', row.owner_id))
    .unique();
  if (!ownerProfile) {
    throw new Error(`Profile with user id ${row.owner_id} not found`);
  }

  return {
    backgrounds: await backgroundProjection(ctx, row.data),
    cardFrontPresets: await listCardFrontPresets(ctx),
    faction: {
      ...row,
      data: factionDataForClient(row.data),
    },
    owner: isActiveProfile(ownerProfile) ? ownerProfile : null,
    assetPublishing: await publicationStatusFor(ctx, 'faction_sheet', row._id),
    assignedGroup: await assignedGroupSummary(ctx, row.group_id),
    family: await familyAccessFacts(ctx, row.family_id),
    rulesets: await listFactionRulesets(ctx, row._id),
  };
}

/** The Faction's public access facts, from which the browser decides who may change the shared fields. */
async function familyAccessFacts(ctx: QueryCtx, familyId: Id<'faction_families'>) {
  const family = await ctx.db.get('faction_families', familyId);
  if (!family) {
    return null;
  }
  return {
    _id: family._id,
    owner_id: family.owner_id,
    is_deleted: family.is_deleted,
    assignedGroup: await assignedGroupSummary(ctx, family.group_id),
  };
}

/**
 * The faction page, one cached answer for every viewer.
 * The browser combines `faction.owner_id` and `assignedGroup` with the viewer to decide what they may do.
 */
export const pageBySlug = publicQuery({
  args: { slug: v.string() },
  returns: factionDetailPageValidator,
  handler: async (ctx, args) => loadFactionDetailPage(ctx, await liveFactionBySlug(ctx, args.slug)),
});

export const detailPage = publicQuery({
  args: { slug: v.string(), paginationOpts: paginationOptsValidator, includeVariants: v.optional(v.boolean()) },
  returns: paginationResultValidator(
    v.object({
      detail: v.union(factionDetailPageValidator, v.null()),
      items: v.array(relatedFaqItemValidator),
      variants: v.optional(v.array(variantPreviewValidator)),
    })
  ),
  handler: async (ctx, args) => {
    const row = await liveFactionBySlug(ctx, args.slug);
    const related = await loadRelatedFaqPage(ctx, { kind: 'faction', faction: row }, args.paginationOpts);
    const detail = args.paginationOpts.cursor === null ? await loadFactionDetailPage(ctx, row) : null;
    /* Only the first server render needs the sidebar here. The browser subscribes to it separately. */
    const variants =
      detail && args.includeVariants && row.slug === args.slug ? await initialVariantRows(ctx, row) : undefined;
    return { ...related, page: [{ detail, items: related.page, variants }] };
  },
});

/**
 * A live faction's page address by its id, for Play, whose seats carry only the id.
 * The game shows the faction as it captured it, and reads only the address live, since renaming a faction moves its page.
 * The id names a variant, or a whole Faction as a Nexus card's link does (#2921), whose address is the Faction's own.
 * Null for an unknown or deleted faction, so a game table never fails on it.
 */
export const pageSlug = publicQuery({
  args: { id: v.string() },
  returns: v.union(v.null(), v.string()),
  handler: async (ctx, args) => {
    const target = await nexusLinkTarget(ctx, args.id);
    return target ? nexusLinkOf(target).slug : null;
  },
});

export const list = publicQuery({
  args: {},
  returns: v.array(factionValidator),
  handler: async (ctx) => {
    const rows = await ctx.db
      .query('factions')
      .withIndex('by_deleted', (q) => q.eq('is_deleted', false))
      .take(500);
    return rows.map(factionRowForClient);
  },
});

const catalogueSortValidator = v.union(...FACTION_CATALOGUE_SORTS.map((sort) => v.literal(sort)));

const catalogueSpotlightsValidator = v.object({
  newArrival: v.union(catalogueFactionValidator, v.null()),
  freshlyUpdated: v.union(catalogueFactionValidator, v.null()),
});

const catalogueRulesetsValidator = v.array(rulesetSummaryValidator.extend({ factionCount: v.number() }));

/**
 * The member filter as the address asked it: the slug named, and the member whose list that is, or null when no public profile answers to it.
 * Null when no slug was asked.
 * The slug is echoed so the route can tell this answer judged the address it holds, and not the previous page's.
 */
const catalogueOwnerValidator = v.union(
  v.object({ asked: v.string(), member: v.union(v.object({ slug: v.string(), name: v.string() }), v.null()) }),
  v.null()
);

/** A browsed page: aggregate counts, numbered pages, a chosen order. */
const catalogueBrowseValidator = v.object({
  cards: v.array(catalogueFactionValidator),
  /** Factions matching the filters, across every page. */
  total: v.number(),
  /** Live factions in the catalogue, before any search or filter. */
  catalogueTotal: v.number(),
  /** False once the catalogue outgrows the entries one query reads; totals and the last pages are then short. */
  complete: v.boolean(),
  /** The page these cards are, which may lie past `pageCount`, with no cards. */
  page: v.number(),
  pageCount: v.number(),
  pageSize: v.number(),
  rulesets: catalogueRulesetsValidator,
  owner: catalogueOwnerValidator,
  spotlights: catalogueSpotlightsValidator,
});

/** A searched catalogue: the best matches first, no count and no pages, and more by asking for a larger limit. */
const catalogueSearchValidator = v.object({
  mode: v.literal('search'),
  cards: v.array(catalogueFactionValidator),
  /** Whether a larger limit would show more factions. */
  hasMore: v.boolean(),
  /** Whether more factions may match than one search shows, so the reader should add a word rather than load more. */
  capped: v.boolean(),
  /** The limit these cards answer, after clamping. */
  limit: v.number(),
  /** Live factions in the catalogue, before any search or filter. */
  catalogueTotal: v.number(),
  rulesets: catalogueRulesetsValidator,
  owner: catalogueOwnerValidator,
  spotlights: catalogueSpotlightsValidator,
});

/**
 * The Faction catalogue, the same for every viewer: the route's search parameters in, the visible cards and the counts out.
 * A search is the load-more search, best matches first up to `limit`;
 * without one the catalogue is browsed, in pages.
 */
export const catalogue = publicQuery({
  args: {
    q: v.optional(v.string()),
    ruleset: v.optional(v.string()),
    /** A profile slug: only that member's factions, in place of a ruleset's. */
    owner: v.optional(v.string()),
    complexity: v.optional(v.string()),
    sort: v.optional(catalogueSortValidator),
    page: v.optional(v.number()),
    /** How many of the best matches to return; Load more asks again with a larger one. */
    limit: v.optional(v.number()),
  },
  returns: v.union(catalogueBrowseValidator, catalogueSearchValidator),
  handler: async (ctx, args) =>
    /* Gated on the text the search runs, so a query that is blank once cut to length browses instead. */
    args.q?.slice(0, FACTION_CATALOGUE_QUERY_LIMIT).trim()
      ? await loadFactionCatalogueSearch(ctx, args)
      : await loadFactionCataloguePage(ctx, args),
});

/** Factions + resolved group/owner labels and the caller's group memberships for the load picker. */
const loadPickerRowValidator = v.object({
  id: v.id('factions'),
  slug: v.string(),
  data: factionDataValidator,
  groupId: v.union(v.id('groups'), v.null()),
  groupLabel: v.string(),
  ownerId: v.id('users'),
  ownerUsername: v.union(v.string(), v.null()),
  /* The variant's name where its Faction has several live variants to tell apart, else null. */
  variant: v.union(v.string(), v.null()),
});

export const listForLoadPicker = viewerQuery({
  args: {},
  returns: v.object({
    rows: v.array(loadPickerRowValidator),
    memberGroupIds: v.array(v.id('groups')),
  }),
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);

    const factionRows = await ctx.db
      .query('factions')
      .withIndex('by_deleted', (q) => q.eq('is_deleted', false))
      .take(500);

    const memberships = await ctx.db
      .query('group_members')
      .withIndex('by_user_status', (q) => q.eq('user_id', userId).eq('status', 'active'))
      .take(500);
    const groupIds = new Set<Id<'groups'>>(memberships.map((m) => m.group_id));
    for (const row of factionRows) {
      if (row.group_id) {
        groupIds.add(row.group_id);
      }
    }
    /* A deleted Group names nothing and reaches no one, as everywhere else (ADR-0003). */
    const groupNameById = new Map<string, string>();
    for (const gid of groupIds) {
      const group = liveGroupOrNull(await ctx.db.get('groups', gid));
      if (group) {
        groupNameById.set(gid, group.name.trim());
      }
    }
    const memberGroupIds = [...new Set(memberships.map((m) => m.group_id))].filter((gid) => groupNameById.has(gid));

    const ownerIds = [...new Set(factionRows.map((row) => row.owner_id))];
    const ownerUsernameById = new Map<string, string | null>();
    for (const oid of ownerIds) {
      const profile = await ctx.db
        .query('profiles')
        .withIndex('by_user_id', (q) => q.eq('user_id', oid))
        .unique();
      /* A deleted or departing account no longer answers to its name, as on every other list (catalogueEntries). */
      ownerUsernameById.set(oid, profile && isActiveProfile(profile) ? (profile.username ?? null) : null);
    }

    /* A Faction's variants are counted from the rows, so the count holds only within the 500 rows read above. */
    const variantCounts = new Map<string, number>();
    for (const row of factionRows) {
      variantCounts.set(row.family_id, (variantCounts.get(row.family_id) ?? 0) + 1);
    }

    const rows = factionRows.map((row) => {
      const data = factionDataForClient(row.data);
      const groupId = row.group_id && groupNameById.has(row.group_id) ? row.group_id : null;
      const groupLabel = groupId ? groupNameById.get(groupId)! : 'No group';
      return {
        id: row._id,
        slug: row.slug,
        data,
        groupId,
        groupLabel,
        ownerId: row.owner_id,
        ownerUsername: ownerUsernameById.get(row.owner_id) ?? null,
        variant: (variantCounts.get(row.family_id) ?? 0) > 1 ? row.variant_name : null,
      };
    });

    return { rows, memberGroupIds };
  },
});

export const listByOwner = publicQuery({
  args: {
    owner_id: v.id('users'),
  },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query('factions')
      .withIndex('by_owner_deleted', (q) => q.eq('owner_id', args.owner_id).eq('is_deleted', false))
      .take(500);
    return rows.map(factionRowForClient);
  },
});

/**
 * Factions the viewer owns, with their current group's name resolved, for the group-detail "add my faction to this group" picker.
 */
export const listOwnedForGroupAssign = viewerQuery({
  args: {},
  returns: v.array(ownedForGroupAssignRowValidator('factions')),
  handler: async (ctx) => {
    const userId = await requireAuthUserId(ctx);
    const rows = await ctx.db
      .query('factions')
      .withIndex('by_owner_deleted', (q) => q.eq('owner_id', userId).eq('is_deleted', false))
      .take(OWNED_FOR_GROUP_ASSIGN_LIMIT);
    return await buildOwnedForGroupAssignRows(ctx, rows, (row) => factionDataForClient(row.data).name);
  },
});

export const listByGroup = publicQuery({
  args: {
    group_id: v.id('groups'),
  },
  handler: async (ctx, args) => {
    const rows = await ctx.db
      .query('factions')
      .withIndex('by_group_deleted', (q) => q.eq('group_id', args.group_id).eq('is_deleted', false))
      .take(500);
    return rows.map(factionRowForClient);
  },
});

/**
 * The Extras a stored faction already lists;
 * retired link lists read as absent, and anything else unreadable counts as none, so it cannot excuse a new reference.
 */
function savedFactionExtras(data: unknown): FactionExtra[] {
  const parsed = storedFactionExtrasSchema.safeParse((data as { extras?: unknown } | null)?.extras ?? []);
  return parsed.success ? parsed.data : [];
}

/**
 * Each Extra the author adds must name a live catalogue asset of its type.
 * One the faction already listed is kept even after its asset is removed, so unrelated edits still save;
 * Play names it as not ready until the author fixes or removes it.
 */
export async function assertAddedFactionExtrasExist(
  ctx: MutationCtx,
  extras: readonly FactionExtra[] | undefined,
  saved: readonly FactionExtra[]
) {
  const kept = new Set(saved.map(factionExtraKey));
  const added = (extras ?? []).filter((extra) => !kept.has(factionExtraKey(extra)));
  const assets = await Promise.all(added.map((extra) => liveAsset(ctx, extra.type, extra.slug)));
  const missing = added.find((_, index) => !assets[index]);
  if (missing) {
    throw new ConvexError(
      `The Extra ${factionExtraKey(missing)} is not in the catalogue. Choose it again or remove it.`
    );
  }
}

export const create = mutation({
  args: {
    data: v.any(),
    group_id: v.optional(v.union(v.id('groups'), v.null())),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    const groupAssignment = await resolveGroupAssignmentForCreation(ctx, userId, args.group_id);

    const data = factionInputForWrite(args.data);
    await assertAddedFactionExtrasExist(ctx, data.extras, []);
    const slug = await allocateFactionAddress(ctx, slugify(data.name));

    const now = nowIso();
    const row = await insertFaction(ctx, {
      owner_id: userId,
      data,
      slug,
      group_id: groupAssignment.group_id,
      created_at: now,
      updated_at: now,
      is_deleted: false,
    });
    await enqueueFactionSheetPublication(ctx, row);
    await enqueueFactionTokenPublication(ctx, row);
    await enqueueFactionLeaderPublications(ctx, row);
    await enqueueFactionFaces(ctx, row);
    return { ...factionRowForClient(row), route_notice: groupAssignment.route_notice };
  },
});

/**
 * The fields the save leaves the variant following its parent in.
 * Which fields follow the parent is the variant's own content, so changing them takes the right to edit the variant.
 */
function requireInheritanceRight(
  access: { subject: Doc<'factions'>; viewerAccess: { capabilities: { edit: boolean } } },
  proposed: readonly string[] | undefined
) {
  if (!access.subject.parent_id) {
    return {};
  }
  const inherited = inheritedFields(access.subject, proposed);
  if (inherited.join() !== inheritedFields(access.subject).join() && !access.viewerAccess.capabilities.edit) {
    throw new Error('Not authorized');
  }
  return { inherited };
}

export const update = mutation({
  args: {
    id: v.id('factions'),
    data: v.any(),
    /** For a variant with a parent: the fields it follows that parent in, each taken from the parent's data (#2927). */
    inherited: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    const subject = await ctx.db.get(args.id);
    const proposed = subject ? await withInheritedFields(ctx, subject, args.data, args.inherited) : args.data;
    const { data, ...access } = await requireFactionSave(ctx, args.id, proposed);
    await assertAddedFactionExtrasExist(ctx, data.extras, savedFactionExtras(access.subject.data));
    const slug = await variantAddressAfterSave(ctx, access.subject, data.name);
    const inherited = requireInheritanceRight(access, args.inherited);
    const sharedChanged = factionDataChange(parseStoredFactionForRead(access.subject.data), data).shared;
    const updated = await storeVariantData(ctx, access.subject, data, { slug, ...inherited });
    if (sharedChanged) {
      await pushSharedFields(ctx, updated);
    }
    return factionRowForClient(updated);
  },
});

export const setGroup = mutation({
  args: {
    id: v.id('factions'),
    group_id: v.union(v.id('groups'), v.null()),
  },
  handler: async (ctx, args) => {
    const access = await requireGroupReassignment(ctx, { kind: 'faction', id: args.id }, args.group_id);

    await ctx.db.patch(args.id, {
      group_id: args.group_id,
      updated_at: nowIso(),
    });
    const updated = await ctx.db.get(access.subject._id);
    if (!updated) {
      throw new Error('Failed to update faction group');
    }
    return factionRowForClient(updated);
  },
});

/**
 * Deletes a variant;
 * its owner alone may.
 * Were it the default, the Faction's next live variant becomes the default in this same transaction (#2928).
 * Deleting the last live variant deletes the Faction too, when the one deleting it owns the Faction;
 * otherwise the Faction stays for its owner to delete.
 * `and_faction` says the Faction is meant to go with this variant, as the hold on a Faction's last variant does.
 * It is then refused, with nothing deleted, unless the viewer may delete the Faction and this is its last live variant.
 */
export const softDelete = mutation({
  args: { id: v.id('factions'), and_faction: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const access = await requireFactionSoftDelete(ctx, args.id);
    if (args.and_faction) {
      await requireLastVariantOfOwnFaction(ctx, access.subject);
    }

    await ctx.db.patch(access.subject._id, {
      is_deleted: true,
      updated_at: nowIso(),
    });
    await deleteEmptiedFamily(ctx, access.subject.family_id);
  },
});

/** Throws unless deleting this variant would also delete its Faction: the viewer may delete the Faction, and no other variant of it is live. */
async function requireLastVariantOfOwnFaction(ctx: MutationCtx, variant: Doc<'factions'>) {
  const family = await requireFactionFamily(ctx, variant.family_id, 'delete');
  if (await firstLiveVariant(ctx, family, (row) => row._id !== variant._id)) {
    throw new ConvexError('This faction has other variants. Delete or evict them before deleting the faction.');
  }
}

/** Deletes the Faction once it holds no live variant, if the viewer is the one who may delete it. */
async function deleteEmptiedFamily(ctx: MutationCtx, familyId: Id<'faction_families'>) {
  const family = await ctx.db.get(familyId);
  if (!family || family.is_deleted || (await liveDefaultVariant(ctx, family))) {
    return;
  }
  if ((await loadFactionFamilyAccess(ctx, family)).capabilities.delete) {
    await ctx.db.patch(family._id, { is_deleted: true });
  }
}
