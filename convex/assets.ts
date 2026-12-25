import { zodToConvex } from 'convex-helpers/server/zod4';
import { paginationOptsValidator, paginationResultValidator } from 'convex/server';
import type { Infer } from 'convex/values';
import { ConvexError, v } from 'convex/values';

import { NO_DECK_BACK_HREF } from '../src/shared/asset-publishing/fallbacks';
import {
  isPublicationAssetType,
  PUBLICATION_TARGETS,
  publicationFaceId,
  publishedHref,
} from '../src/shared/asset-publishing/publicationTargets';
import { cardbackPresetSchema } from '../src/shared/assets/cardbackPresets';
import { cardFrontPresetSchema, cardFrontAssetTypeSchema } from '../src/shared/assets/cardFrontPresets';
import { cardLayerTexts } from '../src/shared/assets/cardLayerTexts';
import {
  ASSET_CATALOGUE_PAGE_SIZE,
  ASSET_CATALOGUE_QUERY_LIMIT,
  ASSET_CATALOGUE_SORTS,
} from '../src/shared/assets/catalogueSearch';
import type { AssetCatalogueSort } from '../src/shared/assets/catalogueSearch';
import { CustomCardTokens, CustomCardTokenResolution } from '../src/shared/assets/schema';
import { treacheryToCustomCard } from '../src/shared/assets/treacheryToCustomCard';
import { ASSET_TYPE_KEYS, holdsBundleMembership, holdsDeckMembership } from '../src/shared/assets/types';
import { parseAssetDataForWrite, parseNexusCardInput } from '../src/shared/assets/validation';
import { backgroundPresetSchema } from '../src/shared/backgrounds/schema';
import { ARRAKIS_BOARD_SLUG } from '../src/shared/boards/arrakisOfficial';
import { HistoricalBoardDefinition } from '../src/shared/boards/schema';
import type { CustomSkin } from '../src/shared/boards/skins/customSkin';
import { internal } from './_generated/api';
import type { Doc, Id } from './_generated/dataModel';
import { publicationStatusFor } from './assetPublishingStatus';
import { internalMutation, mutation, publicQuery, viewerQuery } from './functions';
import {
  assertReferenceableDeckCardback,
  assertReferenceableTokenBack,
  authoredDeckCardback,
  deckCardbackOf,
  resolveBackHref,
  CARD_DRAWN_TOKEN_TYPES,
  TOKEN_ASSET_TYPES,
  ownPublishedFace,
  tokenBackOf,
} from './lib/assetBacks';
import { assetCatalogueOrderOf } from './lib/assetCatalogue';
import { assertKnownAssetType, assetDisplayName } from './lib/assetInput';
import { backgroundProjection, resolveBackgrounds } from './lib/backgroundPresets';
import { listAssetListingRows, readBoardListing } from './lib/boardListing';
import { listCardbackPresets, presetFromKey } from './lib/cardbackPresets';
import type { CardbackPresetMemo } from './lib/cardbackPresets';
import { listCardFrontPresets } from './lib/cardFrontPresets';
import {
  catalogueSearchLimit,
  catalogueSearchReach,
  countCataloguePartitions,
  selectCataloguePage,
  selectCatalogueSearch,
} from './lib/catalogueOrder';
import {
  assignedGroupSummary,
  requireAssetSoftDelete,
  requireAssetUpdate,
  requireAssignableGroup,
  requireGroupReassignment,
} from './lib/collaborativeAccess';
import { relatedFaqItemValidator } from './lib/collaborativeAccessValidators';
import { assetPublishingValidator, assignedGroupSummaryValidator } from './lib/collaborativeAccessValidators';
import {
  CUSTOM_CARD_TOKEN_RELATION,
  customCardTokenIds,
  resolveCustomCardTokens,
  syncCustomCardTokenRelations,
  validateCustomCardTokens,
} from './lib/customCardTokens';
import { loadRelatedFaqPage } from './lib/faqReferences';
import { recordFormerSlug } from './lib/formerSlugs';
import { nexusFactionTarget, nexusLinkFace, nexusLinkOf } from './lib/nexusFaction';
import { requireAdminUserId, requireAuthUserId } from './lib/policy';
import { profileSummary } from './lib/profileSummary';
import { enqueueAssetPublication, supersedePendingPublication } from './lib/publication';
import { allocateCounterSlug } from './lib/slugCounters';
import {
  SPICE_CARD_BOARD_RELATION,
  SPICE_CARD_TOKEN_RELATION,
  resolveSpiceCardBoard,
  spiceCardDependsOn,
  syncSpiceCardRelations,
  validateSpiceCardBoard,
} from './lib/spiceCardBoard';
import { isUserImageDeliveryUrl } from './lib/userImageDelivery';
import { nowIso, slugify } from './lib/utils';
import type { MutationCtx, QueryCtx } from './types';

/**
 * Listing entry for catalogue surfaces.
 * `data` passes through untyped while `name` is lifted server-side so every surface agrees on the fallback.
 * Per-type Zod schemas live with the editors, and listing renderers parse defensively.
 */
const assetListEntryValidator = v.object({
  id: v.id('assets'),
  type: v.string(),
  slug: v.string(),
  name: v.string(),
  created_at: v.string(),
  updated_at: v.string(),
  owner: v.union(
    v.object({
      id: v.id('profiles'),
      slug: v.string(),
      username: v.union(v.string(), v.null()),
      avatar_url: v.union(v.string(), v.null()),
    }),
    v.null()
  ),
  data: v.any(),
  previewHref: v.union(v.string(), v.null()),
  authoredBackHref: v.union(v.string(), v.null()),
});

function nameOf(row: Doc<'assets'>): string {
  return assetDisplayName(row);
}

/**
 * The presentation opt-in for list surfaces, and nothing else.
 * Passing it is what turns a reference-mode deck's `data` into the target's composition;
 * `getPage` and every other caller must NOT pass it, because an editor reading presented data would take the target's composition for the row's own and persist the copy on save.
 */
type DeckBackPresentation = { deckBacks: Map<Id<'assets'>, Doc<'assets'> | null> };

/**
 * Reads shared across the rows of one query, so a caller reading hundreds of rows pays per owner and per Cardback preset rather than per row.
 * Unlike `DeckBackPresentation` these change what an entry costs and never what it says, so `getPage` passes `presets` too.
 */
type ListEntryMemos = {
  owners?: Map<Id<'users'>, Awaited<ReturnType<typeof profileSummary>>>;
  presets?: CardbackPresetMemo;
};

async function toListEntry(
  ctx: QueryCtx,
  row: Doc<'assets'>,
  { owners, presets = new Map() }: ListEntryMemos = {},
  presentation?: DeckBackPresentation
) {
  if (owners && !owners.has(row.owner_id)) {
    owners.set(row.owner_id, await profileSummary(ctx, row.owner_id));
  }
  const appearance = await presentedAppearance(ctx, row, presentation?.deckBacks ?? new Map(), presets);
  return {
    id: row._id,
    type: row.type,
    slug: row.slug,
    name: nameOf(row),
    created_at: row.created_at,
    updated_at: row.updated_at,
    owner: owners ? owners.get(row.owner_id)! : await profileSummary(ctx, row.owner_id),
    data: presentation ? appearance.data : row.data,
    previewHref: appearance.href,
    authoredBackHref:
      TOKEN_ASSET_TYPES.has(row.type) && isPublicationAssetType(row.type) && tokenBackOf(row.data)?.mode === 'custom'
        ? publishedHref(row.type, publicationFaceId(row._id, 'back'), row.updated_at)
        : null,
  };
}

/**
 * Resolve a saved face and its listing data without changing the editor's stored data.
 * A referenced deck uses its target's authored cardback and publication, including the target's cache token.
 * Target reads are memoized within the query, and references are only one level deep.
 * A dangling reference uses the shared no-cardback image and presents `cardback: null` to existing callers.
 */
async function presentedAppearance(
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
  if (!cardback || cardback.mode !== 'reference') {
    return { data: row.data, href };
  }
  const targetId = typeof cardback.asset_id === 'string' ? (cardback.asset_id as Id<'assets'>) : null;
  let target: Doc<'assets'> | null = null;
  if (targetId) {
    if (deckBacks.has(targetId)) {
      target = deckBacks.get(targetId) ?? null;
    } else {
      target = await ctx.db.get('assets', targetId);
      deckBacks.set(targetId, target);
    }
  }
  const composition = target ? authoredDeckCardback(target) : null;
  return {
    data: { ...(row.data as Record<string, unknown>), cardback: composition },
    href: target && composition ? publishedHref('deck', target._id, target.updated_at) : NO_DECK_BACK_HREF,
  };
}

/* Enough for the deepest pile: the masthead fan draws five, the token stacks four. */
const RECENT_PER_TYPE = 5;
const PER_TYPE_LIMIT = 200;

/**
 * The `/assets` landing: the newest few assets of every type.
 * It carried per-type counts over a thousand-row scan until the landing stopped showing numbers, a pile being its art and its name (Norbert, 2026-08-21), so now it reads exactly the rows it draws.
 * Per type rather than one newest-overall window, because a shared window starves quiet types: a burst of new cards would push an older type out entirely and its pile would claim "none yet" about assets that exist.
 */
export const cataloguePage = publicQuery({
  args: {},
  returns: v.object({
    recent: v.array(assetListEntryValidator),
  }),
  handler: async (ctx) => {
    const rows: Doc<'assets'>[] = [];
    for (const type of ASSET_TYPE_KEYS) {
      rows.push(...(await listAssetListingRows(ctx, type, RECENT_PER_TYPE)));
    }
    rows.sort((a, b) => b._creationTime - a._creationTime);

    /* Sequential like the other list readers, so the memos fill before the rows that would hit them. */
    const deckBacks = new Map<Id<'assets'>, Doc<'assets'> | null>();
    const owners = new Map<Id<'users'>, Awaited<ReturnType<typeof profileSummary>>>();
    const presets: CardbackPresetMemo = new Map();
    const recent = [];
    for (const row of rows) {
      recent.push(await toListEntry(ctx, row, { owners, presets }, { deckBacks }));
    }
    return { recent };
  },
});

/** A category browse page: the caller names the flat Asset types its category derives to. */
export const listByTypes = publicQuery({
  args: { types: v.array(v.string()) },
  returns: v.array(assetListEntryValidator),
  handler: async (ctx, args) => {
    const perType = await Promise.all(args.types.map((type) => listAssetListingRows(ctx, type, PER_TYPE_LIMIT)));
    const rows = perType.flat().sort((a, b) => b._creationTime - a._creationTime);
    /* Sequential rather than Promise.all, so the memos fill before the rows that would hit them. */
    const owners = new Map<Id<'users'>, Awaited<ReturnType<typeof profileSummary>>>();
    const deckBacks = new Map<Id<'assets'>, Doc<'assets'> | null>();
    const presets: CardbackPresetMemo = new Map();
    const entries = [];
    for (const row of rows) {
      entries.push(await toListEntry(ctx, row, { owners, presets }, { deckBacks }));
    }
    return entries;
  },
});

/** How many references one `listByReference` read resolves; a faction's Extras stay far below it. */
const REFERENCE_LIMIT = 100;

/**
 * The assets a list of catalogue references names, in the list's order, as the picker rows draw them.
 * A reference to a soft-deleted or unknown asset reads as null, so the caller can say it has gone.
 * References past the limit are left out.
 */
export const listByReference = publicQuery({
  args: { refs: v.array(v.object({ type: v.string(), slug: v.string() })) },
  returns: v.array(v.union(v.null(), assetListEntryValidator)),
  handler: async (ctx, args) => {
    const owners = new Map<Id<'users'>, Awaited<ReturnType<typeof profileSummary>>>();
    const deckBacks = new Map<Id<'assets'>, Doc<'assets'> | null>();
    const presets: CardbackPresetMemo = new Map();
    const entries = [];
    for (const ref of args.refs.slice(0, REFERENCE_LIMIT)) {
      const row = await liveAsset(ctx, ref.type, ref.slug);
      entries.push(row ? await toListEntry(ctx, row, { owners, presets }, { deckBacks }) : null);
    }
    return entries;
  },
});

/** One deck naming an asset it holds, and how many copies. */
const deckReferenceValidator = v.object({
  id: v.id('assets'),
  type: v.string(),
  slug: v.string(),
  name: v.string(),
  count: v.number(),
});

type DeckReference = Infer<typeof deckReferenceValidator>;

/**
 * A ruleset as a slotted asset's page cites it: enough to name it, link to it, and say which slot it fills.
 * No owner, deliberately.
 * That would be a `profiles` read per row for a name the section does not draw.
 */
const rulesetSlotReferenceValidator = v.object({
  id: v.id('rulesets'),
  slug: v.string(),
  name: v.string(),
  slot: v.string(),
});

const assetPageValidator = v.object({
  asset: assetListEntryValidator,
  cardTokens: v.optional(zodToConvex(CustomCardTokens)),
  cardTokensError: v.optional(v.union(v.string(), v.null())),
  /** Whether this type converts to a custom card; whether the viewer may is `session.isAdmin`. */
  convertibleToCustom: v.boolean(),
  backgrounds: v.optional(v.array(zodToConvex(backgroundPresetSchema))),
  cardFrontPresets: v.array(zodToConvex(cardFrontPresetSchema)),
  cardbackPresets: v.array(zodToConvex(cardbackPresetSchema)),
  /** The owner's user id and the asset's live Group, or null: the facts the browser combines with the viewer. */
  ownerId: v.id('users'),
  assignedGroup: v.union(assignedGroupSummaryValidator, v.null()),
  /** The token serving as this one's backside, for the types that have one. Null covers both "custom back" and "none". */
  backToken: v.union(assetListEntryValidator, v.null()),
  /** The deck whose authored cardback this one wears, the deck analog of `backToken`. Null covers authored, transitional bare, and dangling alike. */
  backDeck: v.union(assetListEntryValidator, v.null()),
  /**
   * What a container holds, with counts.
   * Empty for every type that holds nothing.
   * One field rather than one per container kind: a deck's cards and a bundle's tokens are the same relation read with a different `kind`, and the page's per-type body already knows which it is looking at.
   */
  members: v.array(v.object({ member: assetListEntryValidator, count: v.number() })),
  membersTruncated: v.boolean(),
  /** The decks holding this asset. Empty for a deck, which nothing may hold. */
  inDecks: v.array(deckReferenceValidator),
  /**
   * The bundles holding this asset, the same shape and the same question one container kind over.
   * Empty for every type a bundle cannot hold, which is everything but tokens.
   * Its own field rather than merged into `inDecks`, because "in no deck" and "in no bundle" are different sentences and a page that ran them together could not say either.
   */
  inBundles: v.array(deckReferenceValidator),
  /**
   * The rulesets that slot this asset, and which slot each one puts it in.
   * Read-only here: slots are managed on the ruleset edit page, per «Ruleset deck-slot residual semantics».
   * Empty for every type a ruleset cannot slot, which is everything but decks and bundles.
   */
  linkingRulesets: v.array(rulesetSlotReferenceValidator),
  /** Null for a type that publishes nothing, which today is a bundle and every planned type. */
  assetPublishing: v.union(assetPublishingValidator, v.null()),
  /**
   * The authored back's own publication, which is a second artifact under a face-qualified id rather than a second field on the first.
   * Null when the type has no second face, or when the back is a reference and therefore publishes nothing of its own.
   * A sidecar rather than a widening of `assetPublishingValidator`, because that validator also types the faction page's publication, which is a single one and gains nothing from learning about faces.
   */
  backPublishing: v.union(assetPublishingValidator, v.null()),
  /**
   * The one server-side answer to "what is this asset's back?" («What does each back mode publish»): the mode the resolution took and the URL a consumer fetches for it, or null for a type with no back.
   * Additive this release;
   * the pages that draw from it land with the editor slice.
   */
  resolvedBack: v.union(v.object({ mode: v.string(), href: v.union(v.string(), v.null()) }), v.null()),
});

/**
 * One Asset's whole page, for both the routes that show one, the way `loadRulesetDetailPage` serves both ruleset routes.
 * Nothing here reads the viewer: the toolbars on both routes combine `assignedGroup` and the owner with the viewer in the browser.
 * A soft-deleted asset reads as absent: its slug stays reserved so the address survives, but nothing behind it is a viewer's to see, and the pages render the same body they would for a slug that never existed.
 */
async function loadAssetPageFor(ctx: QueryCtx, row: Doc<'assets'>, args: { embeddedTokenIds?: Id<'assets'>[] }) {
  const back = TOKEN_TYPES.has(row.type) ? await tokenBackFor(ctx, row.data) : null;
  const backDeckRow = await referencedCardbackDeck(ctx, row);
  /* The entry, the preset list and the resolved back all ask for presets; one memo reads each once. */
  const presets: CardbackPresetMemo = new Map();
  const resolvedTokens =
    row.type === 'card-custom' || row.type === 'card-storm'
      ? await resolveCustomCardTokens(ctx, args.embeddedTokenIds ?? customCardTokenIds(row.data))
      : null;
  const assetPublishing = isPublicationAssetType(row.type) ? await publicationStatusFor(ctx, row.type, row._id) : null;
  const asset = await toListEntry(ctx, row, { presets });
  /* A renderer recapture changes the publication token without changing the asset's edit date. */
  if (ownPublishedFace(row) !== null && assetPublishing?.publicationHref) {
    asset.previewHref = assetPublishing.publicationHref;
  }
  return {
    asset,
    convertibleToCustom: row.type === 'card-treachery',
    ...(resolvedTokens ? { cardTokens: resolvedTokens.tokens, cardTokensError: resolvedTokens.error } : {}),
    backgrounds: await backgroundProjection(ctx, [row.data, back?.data, backDeckRow?.data]),
    cardFrontPresets: cardFrontAssetTypeSchema.safeParse(row.type).success ? await listCardFrontPresets(ctx) : [],
    cardbackPresets: row.type === 'deck' ? await listCardbackPresets(ctx, presets) : [],
    ownerId: row.owner_id,
    assignedGroup: await assignedGroupSummary(ctx, row.group_id),
    backToken: back ? await toListEntry(ctx, back) : null,
    backDeck: backDeckRow ? await toListEntry(ctx, backDeckRow) : null,
    ...(CONTAINER_KINDS[row.type]
      ? await membersOf(ctx, row._id, CONTAINER_KINDS[row.type]!.kind).then(async (m) => ({
          members: await Promise.all(
            m.entries.map(async ({ row: member, count }) => ({ member: await toListEntry(ctx, member), count }))
          ),
          membersTruncated: m.truncated,
        }))
      : { members: [], membersTruncated: false }),
    inDecks: row.type === 'deck' ? [] : await containersHolding(ctx, row._id, DECK_CARD),
    inBundles: holdsBundleMembership(row.type) ? await containersHolding(ctx, row._id, BUNDLE_TOKEN) : [],
    linkingRulesets: await rulesetsSlotting(ctx, row._id),
    assetPublishing,
    backPublishing: await backFacePublication(ctx, row),
    resolvedBack: await resolveBackHref(ctx, row, presets),
  };
}

/**
 * One Asset's page, one cached answer for every viewer.
 * The browser combines `ownerId` and `assignedGroup` with the viewer to decide what they may do, and `convertibleToCustom` with `session.isAdmin`.
 */
export const page = publicQuery({
  args: { type: v.string(), slug: v.string(), embeddedTokenIds: v.optional(v.array(v.id('assets'))) },
  returns: v.union(v.null(), assetPageValidator),
  handler: async (ctx, args) => {
    const row = await liveAsset(ctx, args.type, args.slug);
    return row ? await loadAssetPageFor(ctx, row, args) : null;
  },
});

const assetContextValidator = v.object({
  variants: v.array(v.object({ slug: v.string(), deck: v.string(), text: v.string() })),
  rulesets: v.array(v.object({ slug: v.string(), name: v.string() })),
});

/* A comparison quotes the complete short face or links to the card for the full text.
 * Cutting at an arbitrary character could lose an exception to a rule.
 */
function cardWording(row: Doc<'assets'>) {
  const data = row.data as { text?: unknown; layers?: unknown } | null;
  const text =
    row.type === 'card-custom'
      ? cardLayerTexts(data?.layers).join('\n')
      : typeof data?.text === 'string'
        ? data.text.trim()
        : '';
  return text.length <= 500 ? text : '';
}

/* Include the base slug and its counter suffixes. A period sorts immediately after the hyphen.
 * Check the printed name as other cards can share the same prefix.
 * Cap both the index read and the membership reads, even if a name becomes popular.
 */
async function cardVariants(ctx: QueryCtx, row: Doc<'assets'>, decks: DeckReference[]) {
  const name = nameOf(row);
  const base = slugify(name);
  if (!holdsDeckMembership(row.type) || !base) {
    return [];
  }
  const candidates = await ctx.db
    .query('assets')
    .withIndex('by_type_and_slug', (q) => q.eq('type', row.type).gte('slug', base).lt('slug', `${base}.`))
    .take(12);
  const others = candidates
    .filter((other) => !other.is_deleted && other.slug !== row.slug && nameOf(other) === name)
    .slice(0, 8);
  if (!others.length) {
    return [];
  }

  const variants = [{ slug: row.slug, deck: decks[0]?.name ?? '', text: cardWording(row) }];
  const cache = new Map<Id<'assets'>, Doc<'assets'> | null>();
  for (const other of others) {
    const [deck] = await containersHolding(ctx, other._id, DECK_CARD, cache, 3);
    variants.push({ slug: other.slug, deck: deck?.name ?? '', text: cardWording(other) });
  }
  return variants;
}

/* Follow actual deck and bundle assignments. A shared card can reach the same ruleset through several decks. */
async function assetContext(ctx: QueryCtx, row: Doc<'assets'>, detail: Infer<typeof assetPageValidator>) {
  const containers = [...detail.inDecks, ...detail.inBundles].slice(0, 5);
  const slots = await Promise.all(containers.map(({ id }) => rulesetsSlotting(ctx, id, 4)));
  const rulesets = new Map(slots.flat().map(({ slug, name }) => [slug, { slug, name }]));
  return { variants: await cardVariants(ctx, row, detail.inDecks), rulesets: [...rulesets.values()] };
}

/** Each cursor range carries its related questions; only the first also carries the page's detail. */
export const detailPage = publicQuery({
  args: {
    type: v.string(),
    slug: v.string(),
    embeddedTokenIds: v.optional(v.array(v.id('assets'))),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(
    v.object({
      detail: v.union(assetPageValidator, v.null()),
      context: v.union(assetContextValidator, v.null()),
      items: v.array(relatedFaqItemValidator),
    })
  ),
  handler: async (ctx, args) => {
    const row = await liveAsset(ctx, args.type, args.slug);
    if (!row) {
      return { page: [{ detail: null, context: null, items: [] }], isDone: true, continueCursor: '' };
    }
    const related = await loadRelatedFaqPage(ctx, { kind: 'asset', asset: row }, args.paginationOpts);
    const detail = args.paginationOpts.cursor === null ? await loadAssetPageFor(ctx, row, args) : null;
    const context = detail ? await assetContext(ctx, row, detail) : null;
    return { ...related, page: [{ detail, context, items: related.page }] };
  },
});

/** The live asset at one address; a soft-deleted asset keeps its slug reserved and reads as absent. */
export async function liveAsset(ctx: QueryCtx, type: string, slug: string) {
  /* The type is part of the index range, so assets of other types that share the slug are never read. */
  const holders = await ctx.db
    .query('assets')
    .withIndex('by_type_and_slug', (q) => q.eq('type', type).eq('slug', slug))
    .take(50);
  return holders.find((candidate) => !candidate.is_deleted) ?? null;
}

/**
 * Slugs are unique per Asset type (see CONTEXT.md): the slug's job is URL identity and URLs are `/assets/{type}/{slug}`.
 * A slug once used stays reserved even by soft-deleted assets, the group/faction convention.
 */
/**
 * The publication of an asset's authored back, if it has one.
 *
 * Read from the **stored mode**, never from whether bytes exist.
 * Switching a back from authored to referenced leaves its `.back` object in R2, which «Token multi-face publication model» accepted because publications are replaced and never deleted, so a page that asked R2 would keep offering a stale back forever.
 */
async function backFacePublication(ctx: QueryCtx, row: Doc<'assets'>) {
  if (!isPublicationAssetType(row.type)) {
    return null;
  }
  if (!(PUBLICATION_TARGETS[row.type].faces ?? []).includes('back')) {
    return null;
  }
  const back = (row.data as { back?: { mode?: unknown } } | null | undefined)?.back;
  if (back?.mode !== 'custom') {
    return null;
  }
  return await publicationStatusFor(ctx, row.type, publicationFaceId(row._id, 'back'));
}

/** Bounds the reverse slot read. A single asset appearing in more rulesets than this is a curation accident rather than a page to paginate. */
const LINKING_RULESET_LIMIT = 100;

/**
 * Which rulesets slot this asset, the mirror of `listRulesetAssetSlots`.
 *
 * The first read of `by_asset`, which the table has carried unused since it landed.
 * A soft-deleted ruleset has to be fetched before it can be skipped, so the bound sits on the index read rather than on the surviving count;
 * the slot row itself survives, the same bargain every other relation read here makes.
 */
async function rulesetsSlotting(ctx: QueryCtx, assetId: Id<'assets'>, limit = LINKING_RULESET_LIMIT) {
  const rows = await ctx.db
    .query('ruleset_asset_slots')
    .withIndex('by_asset', (q) => q.eq('asset_id', assetId))
    .take(limit);

  const entries = [];
  for (const row of rows) {
    const ruleset = await ctx.db.get('rulesets', row.ruleset_id);
    if (ruleset && !ruleset.is_deleted) {
      entries.push({ id: ruleset._id, slug: ruleset.slug, name: ruleset.name, slot: row.slot });
    }
  }
  return entries;
}

/** Exact lookup avoids reading assets of other types that share a slug. */
async function assetSlugHolder(ctx: QueryCtx, type: string, slug: string): Promise<Doc<'assets'> | null> {
  return await ctx.db
    .query('assets')
    .withIndex('by_type_and_slug', (q) => q.eq('type', type).eq('slug', slug))
    .first();
}

/** Retained for older deployed editors that check name conflicts before saving. */
export const slugTaken = publicQuery({
  args: { type: v.string(), slug: v.string() },
  returns: v.union(v.literal('live'), v.literal('deleted'), v.null()),
  handler: async (ctx, args) => {
    const holder = await assetSlugHolder(ctx, args.type, args.slug);
    if (!holder) {
      return null;
    }
    return holder.is_deleted ? 'deleted' : 'live';
  },
});

/** Indexed claims and cursor advances share the asset's write transaction. */
async function allocateAssetSlug(ctx: MutationCtx, type: string, base: string, own?: Doc<'assets'>): Promise<string> {
  if (!base) {
    throw new ConvexError('An asset name is required; it determines the asset URL');
  }
  /*
   * The saved Arrakis board is found by its address (`convex/arrakis.ts`), so a rename keeps it:
   * a freed address would hide the board from the tutorials, glossary and new Rulebook scenes,
   * and the next board anyone names "Arrakis Official" would take its place there.
   */
  if (own?.type === 'board' && own.slug === ARRAKIS_BOARD_SLUG) {
    return own.slug;
  }
  /* Preserve its existing address even when the unsuffixed address has become free. */
  if (own && slugify(nameOf(own)) === base) {
    return own.slug;
  }
  return await allocateCounterSlug(ctx, `asset-slug:${JSON.stringify([type, base])}`, base, async (slug) => {
    if (slug === 'create') {
      return false;
    }
    const holder = await assetSlugHolder(ctx, type, slug);
    return !holder || holder._id === own?._id;
  });
}

/**
 * Save-path validation of an asset's back, the one gate every writer of it shares («The stored shape of three back modes»: one field, one writer, one rule).
 *
 * A token reference always names its target, which must still qualify at save.
 */
async function withValidatedBack(
  ctx: MutationCtx,
  row: { _id?: Id<'assets'>; type: string; data?: unknown },
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  if (TOKEN_TYPES.has(row.type)) {
    const back = tokenBackOf(data);
    if (back?.mode !== 'reference') {
      return data;
    }
    await assertReferenceableTokenBack(ctx, { _id: row._id ?? null, type: row.type }, back.asset_id as Id<'assets'>);
    return data;
  }
  if (row.type === 'deck') {
    const cardback = deckCardbackOf(data);
    if (cardback && cardback.mode === 'reference' && typeof cardback.asset_id === 'string') {
      await assertReferenceableDeckCardback(
        ctx,
        { _id: row._id ?? null, type: row.type },
        cardback.asset_id as Id<'assets'>
      );
    }
    return data;
  }
  return data;
}

/**
 * A skin's textures must be images this deployment stores and serves.
 * The shared schema already pins them to the public site or a local host;
 * this narrows that to the origins this deployment delivers from, as a Rulebook cover's consume does.
 */
function assertDeliveredSkinTextures(type: string, data: unknown) {
  if (type !== 'skin') {
    return;
  }
  const { textures } = data as CustomSkin;
  if (Object.values(textures).some((texture) => texture && !isUserImageDeliveryUrl(texture.url))) {
    throw new ConvexError('Store the texture image before saving the skin');
  }
}

/*
 * A linked Nexus face snapshots the faction artwork through the ordinary asset writer.
 * The link is stored as a whole Faction (#2921): a live variant's id is taken for its Faction, so a stale draft, an open tab from before the move, or an import whose binding names a faction item, which is a variant, saves the Faction.
 */
export async function withNexusFaction(ctx: MutationCtx, type: string, input: unknown, previous?: unknown) {
  if (type !== 'card-nexus') {
    return input;
  }
  const card = parseNexusCardInput(input);
  if (!card.factionLink) {
    if (previous && parseNexusCardInput(previous).factionLink) {
      throw new ConvexError('Choose a faction before saving this Nexus card');
    }
    return card;
  }
  const target = await nexusFactionTarget(ctx, card.factionLink.id);
  if (!target) {
    throw new ConvexError('Choose an available faction for this Nexus card');
  }
  const face = nexusLinkFace(target);
  return {
    ...card,
    factionLink: nexusLinkOf(target),
    faction: face.name,
    factionSymbol: { image: face.emblem, background: face.background },
    icon: [face.background, face.emblem],
  };
}

/* The public writer and the GF9 import share validation, slug allocation and publication. */
async function createOwnedAsset(ctx: MutationCtx, userId: Id<'users'>, type: string, data: unknown) {
  assertKnownAssetType(type);
  const parsed = parseAssetDataForWrite(type, await withNexusFaction(ctx, type, data));
  assertDeliveredSkinTextures(type, parsed.data);
  parsed.data = await withValidatedBack(ctx, { type }, parsed.data as Record<string, unknown>);
  if (type === 'card-custom' || type === 'card-storm') {
    await validateCustomCardTokens(ctx, parsed.data);
  }
  if (type === 'card-spice') {
    await validateSpiceCardBoard(ctx, parsed.data);
  }
  const slug = await allocateAssetSlug(ctx, type, slugify(parsed.name));
  const now = nowIso();
  const id = await ctx.db.insert('assets', {
    owner_id: userId,
    type,
    data: parsed.data,
    slug,
    created_at: now,
    updated_at: now,
    is_deleted: false,
    group_id: null,
  });
  if (type === 'card-custom' || type === 'card-storm') {
    await syncCustomCardTokenRelations(ctx, id, parsed.data);
  }
  if (type === 'card-spice') {
    await syncSpiceCardRelations(ctx, id, parsed.data);
  }
  await enqueueAssetPublication(ctx, { _id: id, type, slug, data: parsed.data });
  return { id, slug };
}

export const create = mutation({
  args: {
    type: v.string(),
    data: v.any(),
    /** A deck or bundle loaded as this one's starting point: its members are copied onto the new container. */
    members_from: v.optional(v.id('assets')),
    group_id: v.optional(v.union(v.id('groups'), v.null())),
  },
  returns: v.object({ id: v.id('assets'), slug: v.string() }),
  handler: async (ctx, args) => {
    const userId = await requireAuthUserId(ctx);
    if (args.type === 'card-nexus' && !parseNexusCardInput(args.data).factionLink) {
      throw new ConvexError('Choose a faction before creating this Nexus card');
    }
    if (args.group_id) {
      await requireAssignableGroup(ctx, args.group_id);
    }
    const created = await createOwnedAsset(ctx, userId, args.type, args.data);
    if (args.group_id) {
      await ctx.db.patch('assets', created.id, { group_id: args.group_id });
    }
    if (args.members_from) {
      await copyMembers(ctx, args.members_from, created.id, args.type);
    }
    return created;
  },
});

/**
 * Copies a container's members onto a new container of the same type, for a deck or bundle created from a loaded one.
 * Members are relation rows rather than data, so they cannot ride the draft and are copied here, inside the same write as the create.
 * Every Asset is readable by everyone, so any live container of the same type is a valid source;
 * soft-deleted members are left behind, as every read of them already does.
 */
async function copyMembers(ctx: MutationCtx, sourceId: Id<'assets'>, targetId: Id<'assets'>, type: string) {
  const rules = CONTAINER_KINDS[type];
  if (!rules) {
    throw new ConvexError(`A ${type} has no members to copy`);
  }
  const source = await ctx.db.get('assets', sourceId);
  if (!source || source.is_deleted || source.type !== type) {
    throw new ConvexError(`The ${type} to copy from no longer exists`);
  }
  const { entries, truncated } = await membersOf(ctx, sourceId, rules.kind);
  /* A partial copy would save as a success with members missing, so a source past the read limit is refused whole. */
  if (truncated) {
    throw new ConvexError(`This ${type} has too many members to copy`);
  }
  for (const { row, count } of entries) {
    await ctx.db.insert('asset_relations', { from_asset_id: targetId, to_asset_id: row._id, kind: rules.kind, count });
  }
}

export const update = mutation({
  args: { id: v.id('assets'), data: v.any() },
  returns: v.object({ id: v.id('assets'), slug: v.string() }),
  handler: async (ctx, args) => {
    const row = await ctx.db.get('assets', args.id);
    if (!row || row.is_deleted) {
      throw new Error(`Asset with id ${args.id} not found`);
    }
    /* The type is immutable: the stored row decides which schema the incoming data must satisfy. */
    const parsed = parseAssetDataForWrite(row.type, await withNexusFaction(ctx, row.type, args.data, row.data));
    assertDeliveredSkinTextures(row.type, parsed.data);
    parsed.data = await withValidatedBack(ctx, row, parsed.data as Record<string, unknown>);
    await requireAssetUpdate(ctx, args.id, parsed.name);
    if (row.type === 'card-custom' || row.type === 'card-storm') {
      await validateCustomCardTokens(ctx, parsed.data, row.data);
    }
    if (row.type === 'card-spice') {
      await validateSpiceCardBoard(ctx, parsed.data, row.data);
    }
    const slug =
      parsed.name === nameOf(row) ? row.slug : await allocateAssetSlug(ctx, row.type, slugify(parsed.name), row);
    if (slug !== row.slug) {
      await recordFormerSlug(ctx, { kind: 'asset', scope: row.type, slug: row.slug, record_id: row._id });
    }
    await ctx.db.patch(args.id, { data: parsed.data, slug, updated_at: nowIso() });
    if (row.type === 'card-custom' || row.type === 'card-storm') {
      await syncCustomCardTokenRelations(ctx, args.id, parsed.data);
    }
    if (row.type === 'card-spice') {
      await syncSpiceCardRelations(ctx, args.id, parsed.data);
    }
    await enqueueAssetPublication(ctx, { _id: args.id, type: row.type, slug, data: parsed.data });
    await refreshDependentCards(ctx, row.type, args.id);
    return { id: args.id, slug };
  },
});

/** Conversion never silently chooses a suffix in the destination type's address space. */
async function customToSpiceTarget(ctx: QueryCtx, row: Doc<'assets'>, name: string) {
  const slug = name === nameOf(row) ? row.slug : slugify(name);
  const holder = slug ? await assetSlugHolder(ctx, 'card-spice', slug) : null;
  const problem =
    !slug || slug === 'create'
      ? 'Choose a name that gives this spice card an available address.'
      : holder
        ? 'A spice card already reserves this address. Choose a different name before converting.'
        : null;
  return { slug, problem };
}

/** Changes one editable Custom Card into a fully authored Spice Card without replacing its identity. */
export const convertCustomToSpice = mutation({
  args: { id: v.id('assets'), data: v.any() },
  returns: v.object({ id: v.id('assets'), slug: v.string() }),
  handler: async (ctx, { id, data }) => {
    const row = await ctx.db.get('assets', id);
    if (!row || row.is_deleted || row.type !== 'card-custom') {
      throw new ConvexError('Only a live custom card can be converted to a spice card.');
    }
    const parsed = parseAssetDataForWrite('card-spice', data);
    await requireAssetUpdate(ctx, id, parsed.name);
    /* A drifted source needs repair before an operation that discards its layer representation. */
    parseAssetDataForWrite('card-custom', row.data);
    await validateSpiceCardBoard(ctx, parsed.data);
    const target = await customToSpiceTarget(ctx, row, parsed.name);
    if (target.problem) {
      throw new ConvexError(target.problem);
    }
    await recordFormerSlug(ctx, { kind: 'asset', scope: row.type, slug: row.slug, record_id: id });
    await ctx.db.patch(id, { type: 'card-spice', data: parsed.data, slug: target.slug, updated_at: nowIso() });
    /* The Spice shape contains no Custom layers, so this removes only the retired reverse rows. */
    await syncCustomCardTokenRelations(ctx, id, parsed.data);
    await syncSpiceCardRelations(ctx, id, parsed.data);
    await supersedePendingPublication(ctx, row.type, id);
    await enqueueAssetPublication(ctx, { _id: id, type: 'card-spice', slug: target.slug, data: parsed.data });
    /* Decks and Rulebook references resolve this unchanged ID against its current type on every read. */
    return { id, slug: target.slug };
  },
});

/** Converts one card in place; ownership, deck references and completed publications retain their identity. */
export const convertTreacheryToCustom = mutation({
  args: { id: v.id('assets') },
  returns: v.object({ id: v.id('assets'), slug: v.string() }),
  handler: async (ctx, args) => {
    await requireAdminUserId(ctx);
    const row = await ctx.db.get('assets', args.id);
    if (!row || row.is_deleted || row.type !== 'card-treachery') {
      throw new ConvexError('Only a live treachery card can be converted.');
    }
    let data;
    try {
      data = treacheryToCustomCard(row.data);
    } catch {
      throw new ConvexError(
        'This card cannot fit into custom-card layers. Check its artwork and text before converting.'
      );
    }
    const slug = await allocateAssetSlug(ctx, 'card-custom', row.slug);
    /* The type is part of the address, so conversion always leaves the treachery address behind. */
    await recordFormerSlug(ctx, { kind: 'asset', scope: row.type, slug: row.slug, record_id: row._id });
    await ctx.db.patch(row._id, { type: 'card-custom', data, slug, updated_at: nowIso() });
    await supersedePendingPublication(ctx, 'card-treachery', row._id);
    await enqueueAssetPublication(ctx, { ...row, type: 'card-custom', data, slug });
    return { id: row._id, slug };
  },
});

/**
 * Retires an Asset without removing it: `is_deleted` is the only column that moves.
 * Every read filters on it, the slug stays reserved by `allocateAssetSlug`, and `asset_relations` rows are deliberately left alone.
 * A deleted card stops appearing in the decks that reference it (decision on the assets map: Deck→card reference mechanism and deletion semantics).
 * Idempotent, the faction convention: deleting twice is not an error.
 */
export const softDelete = mutation({
  args: { id: v.id('assets') },
  handler: async (ctx, args) => {
    const access = await requireAssetSoftDelete(ctx, args.id);

    await ctx.db.patch(access.subject._id, {
      is_deleted: true,
      updated_at: nowIso(),
    });
    await refreshDependentCards(ctx, access.subject.type, args.id);
  },
});

/** Cards that draw a token or a board redraw when it is saved or deleted. */
export async function refreshDependentCards(ctx: MutationCtx, type: string, id: Id<'assets'>) {
  if (CARD_DRAWN_TOKEN_TYPES.has(type)) {
    await ctx.scheduler.runAfter(0, internal.assets.refreshEmbeddedCards, { tokenId: id, cursor: null });
    await ctx.scheduler.runAfter(0, internal.assets.refreshSpiceCards, {
      dependencyId: id,
      kind: SPICE_CARD_TOKEN_RELATION,
      cursor: null,
    });
  }
  if (type === 'board') {
    await ctx.scheduler.runAfter(0, internal.assets.refreshSpiceCards, {
      dependencyId: id,
      kind: SPICE_CARD_BOARD_RELATION,
      cursor: null,
    });
  }
}

/**
 * Hands an Asset to a Group, or takes it back.
 * Owner-only through `changeGroup`, and the target Group must be one the viewer could add a member to, so nobody can park an asset in a Group they do not help run.
 * This is what makes «Asset access reuses Group-associated-asset semantics» reachable: without it `group_id` stays null and collaborative editing never happens.
 */
export const setGroup = mutation({
  args: { id: v.id('assets'), group_id: v.union(v.id('groups'), v.null()) },
  handler: async (ctx, args) => {
    const access = await requireGroupReassignment(ctx, { kind: 'asset', id: args.id }, args.group_id);

    await ctx.db.patch(access.subject._id, {
      group_id: args.group_id,
      updated_at: nowIso(),
    });
  },
});

/** The relation kinds this file writes. Both live in one table, distinguished only by this string. */
export const DECK_CARD = 'deck-card';
const BUNDLE_TOKEN = 'bundle-token';

/** Which kind a container's membership rows carry, and therefore what it is allowed to hold. */
export const CONTAINER_KINDS: Record<string, { kind: string; holds: (type: string) => boolean; noun: string }> = {
  deck: { kind: DECK_CARD, holds: (type) => type.startsWith('card-'), noun: 'cards' },
  bundle: { kind: BUNDLE_TOKEN, holds: holdsBundleMembership, noun: 'tokens' },
};

/** Token Asset types, from the module every back rule shares. */
const TOKEN_TYPES = TOKEN_ASSET_TYPES;

/**
 * The token a given token uses as its backside, or null.
 * Reads the reference from `data.back`.
 * Filters a soft-deleted target at read time rather than cascading on delete, the rule «Deck→card reference mechanism and deletion semantics» set for every kind in this table.
 */
export async function tokenBackFor(ctx: QueryCtx, data: unknown) {
  const back = tokenBackOf(data);
  if (back?.mode !== 'reference' || typeof back.asset_id !== 'string') {
    return null;
  }
  const target = await ctx.db.get('assets', back.asset_id as Id<'assets'>);
  return target && !target.is_deleted ? target : null;
}

/**
 * The deck a reference cardback points at, when the target still qualifies;
 * the deck sibling of `tokenBackFor`.
 * Qualification is `authoredDeckCardback`, the same judgement the browse presentation and the resolver apply, so the page cannot call a deck referenced that a tile would call dangling.
 */
export async function referencedCardbackDeck(ctx: QueryCtx, row: Doc<'assets'>) {
  if (row.type !== 'deck') {
    return null;
  }
  const cardback = deckCardbackOf(row.data);
  if (!cardback || cardback.mode !== 'reference' || typeof cardback.asset_id !== 'string') {
    return null;
  }
  const target = await ctx.db.get('assets', cardback.asset_id as Id<'assets'>);
  return target && authoredDeckCardback(target) ? target : null;
}

function assertMemberCount(count: number) {
  if (!Number.isInteger(count) || count < 0 || count > 99) {
    throw new ConvexError('A member count must be a whole number between 0 and 99');
  }
}

async function editableContainer(ctx: MutationCtx, id: Id<'assets'>) {
  const container = await ctx.db.get('assets', id);
  if (!container || container.is_deleted) {
    throw new Error(`Asset with id ${id} not found`);
  }
  const rules = CONTAINER_KINDS[container.type];
  if (!rules) {
    throw new Error(`Asset type ${container.type} holds nothing`);
  }
  await requireAssetUpdate(ctx, id);
  return { container, rules };
}

async function requireLiveContainerMember(
  ctx: MutationCtx,
  container: Doc<'assets'>,
  rules: NonNullable<(typeof CONTAINER_KINDS)[string]>,
  id: Id<'assets'>
) {
  const member = await ctx.db.get('assets', id);
  if (!member || member.is_deleted) {
    throw new Error(`Asset with id ${id} not found`);
  }
  if (!rules.holds(member.type)) {
    throw new Error(`A ${container.type} holds ${rules.noun}, not ${member.type}`);
  }
}

/** Every reader stops at this many members (`membersOf`, copies, imports), so a container never grows past it. */
async function requireRoomForMember(
  ctx: MutationCtx,
  container: Doc<'assets'>,
  rules: NonNullable<(typeof CONTAINER_KINDS)[string]>
) {
  const held = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', container._id).eq('kind', rules.kind))
    .take(DECK_CARD_LIMIT);
  if (held.length >= DECK_CARD_LIMIT) {
    throw new ConvexError(`A ${container.type} holds at most ${DECK_CARD_LIMIT} different ${rules.noun}.`);
  }
}

/**
 * How many of one member a container holds.
 * Zero removes it.
 *
 * One mutation for every container kind, because "three copies" and "no copies" are the same statement about the same row whether the container is a deck or a bundle.
 * Which types may sit on either end is a rule of this mutation rather than of the schema, exactly as «Deck→card reference mechanism and deletion semantics» decided when it chose one table over per-kind tables: a deck holds cards, a bundle holds tokens, and neither holds the other.
 *
 * `count` means the same thing for both, a number of indistinguishable members.
 * A deck reads it as copies and a bundle reads it as physical supply, but that is wording in the editors rather than a difference in the column, so the vocabulary deliberately does not fork here.
 */
export const setMemberCount = mutation({
  args: { container_id: v.id('assets'), member_id: v.id('assets'), count: v.number() },
  handler: async (ctx, args) => {
    assertMemberCount(args.count);
    const { container, rules } = await editableContainer(ctx, args.container_id);
    const existing = await ctx.db
      .query('asset_relations')
      .withIndex('by_from_to_kind', (q) =>
        q.eq('from_asset_id', args.container_id).eq('to_asset_id', args.member_id).eq('kind', rules.kind)
      )
      .unique();
    if (args.count > 0) {
      await requireLiveContainerMember(ctx, container, rules, args.member_id);
    }
    if (args.count === 0) {
      if (existing) {
        await ctx.db.delete(existing._id);
      }
    } else if (existing) {
      await ctx.db.patch(existing._id, { count: args.count });
    } else {
      await requireRoomForMember(ctx, container, rules);
      await ctx.db.insert('asset_relations', {
        from_asset_id: args.container_id,
        to_asset_id: args.member_id,
        kind: rules.kind,
        count: args.count,
      });
    }
    await ctx.db.patch(args.container_id, { updated_at: nowIso() });
  },
});

/** Replaces reviewed membership with the editor's permissions and member checks, authorizing its container once. */
export async function replaceAssetMembers(
  ctx: MutationCtx,
  containerId: Id<'assets'>,
  members: { id: Id<'assets'>; count: number }[]
) {
  if (members.length > 500 || new Set(members.map((member) => member.id)).size !== members.length) {
    throw new ConvexError('A membership import holds at most 500 distinct members.');
  }
  const { container, rules } = await editableContainer(ctx, containerId);
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', containerId).eq('kind', rules.kind))
    .take(501);
  if (relations.length > 500) {
    throw new ConvexError('This container has too many members to import.');
  }
  const remaining = new Map(relations.map((relation) => [relation.to_asset_id, relation]));
  for (const member of members) {
    assertMemberCount(member.count);
    if (member.count === 0) {
      throw new ConvexError('Omit a member from the replacement list to remove it.');
    }
    await requireLiveContainerMember(ctx, container, rules, member.id);
    const existing = remaining.get(member.id);
    if (!existing) {
      await ctx.db.insert('asset_relations', {
        from_asset_id: containerId,
        to_asset_id: member.id,
        kind: rules.kind,
        count: member.count,
      });
    } else if (existing.count !== member.count) {
      await ctx.db.patch('asset_relations', existing._id, { count: member.count });
    }
    remaining.delete(member.id);
  }
  for (const relation of remaining.values()) {
    await ctx.db.delete('asset_relations', relation._id);
  }
  await ctx.db.patch('assets', containerId, { updated_at: nowIso() });
}

/** Bounds a deck's composition read; a deck far below this is the ordinary case. */
export const DECK_CARD_LIMIT = 500;

/**
 * A container's member rows with their counts, soft-deleted members filtered out at read time.
 * The asset page and Play's capture read the same members and project them differently.
 * Editor-scoped: the bulk, many-decks-at-once read the detail and browse pages want is «Build the relation read paths for the asset detail page», which this deliberately does not pre-empt.
 */
export async function membersOf(ctx: QueryCtx, containerId: Id<'assets'>, kind: string) {
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', containerId).eq('kind', kind))
    .take(DECK_CARD_LIMIT + 1);
  const truncated = relations.length > DECK_CARD_LIMIT;
  const page = truncated ? relations.slice(0, DECK_CARD_LIMIT) : relations;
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

/**
 * A deck as a card's membership line cites it.
 * Enough to name it and build its `/assets/{type}/{slug}` link, and deliberately not enough to draw its face, which would mean carrying `data` for every deck on the page.
 */
/**
 * Which containers of one kind hold one asset.
 * Shared by the page bundle and the bulk reader below so "a container that is soft-deleted stops being reported while its relation row survives" is decided once.
 *
 * Generalised over `kind` rather than copied per container, the same call `setMemberCount` made: a deck holding a card and a bundle holding a token are one query with one literal changed.
 */
async function containersHolding(
  ctx: QueryCtx,
  assetId: Id<'assets'>,
  kind: string,
  decks?: Map<Id<'assets'>, Doc<'assets'> | null>,
  limit = DECKS_PER_CARD_LIMIT
): Promise<DeckReference[]> {
  const seen = decks ?? new Map<Id<'assets'>, Doc<'assets'> | null>();
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_to_kind', (q) => q.eq('to_asset_id', assetId).eq('kind', kind))
    .take(limit);

  const entries: DeckReference[] = [];
  for (const relation of relations) {
    const containerId = relation.from_asset_id;
    if (!seen.has(containerId)) {
      seen.set(containerId, await ctx.db.get('assets', containerId));
    }
    const container = seen.get(containerId);
    if (container && !container.is_deleted) {
      entries.push({
        id: container._id,
        type: container.type,
        slug: container.slug,
        name: nameOf(container),
        count: relation.count,
      });
    }
  }
  return entries;
}

/**
 * Enough of a container's member to draw its face, and nothing more.
 *
 * Deliberately not `assetListEntryValidator`: that shape carries an owner, which costs a `profiles` read per member, and a catalogue page of bundles would pay several per tile for a name no tile shows.
 */
const memberPreviewValidator = v.object({
  id: v.id('assets'),
  type: v.string(),
  name: v.string(),
  data: v.any(),
  previewHref: v.union(v.string(), v.null()),
});

/** How many members a tile draws above its container. «What a bundle looks like» chose three. */
const MEMBER_PREVIEW_LIMIT = 3;

/**
 * How far into a container's relations this looks to find those three.
 * A soft-deleted member has to be read before it can be skipped, so a container whose first members were deleted would otherwise draw two faces, or none, with nothing on the tile able to explain why.
 * The bound sits on the index read, while the row reads still stop at three, which is where the cost actually is.
 */
const MEMBER_PREVIEW_SCAN = 12;

/**
 * The first few members of one container, in relation order, soft-deleted members skipped.
 * The bulk forward read «Build the relation read paths for the asset detail page» left to whoever needed it first.
 */
async function memberPreviews(ctx: QueryCtx, containerId: Id<'assets'>, kind: string) {
  const relations = await ctx.db
    .query('asset_relations')
    .withIndex('by_from_kind', (q) => q.eq('from_asset_id', containerId).eq('kind', kind))
    .take(MEMBER_PREVIEW_SCAN);

  const previews: Infer<typeof memberPreviewValidator>[] = [];
  for (const relation of relations) {
    if (previews.length === MEMBER_PREVIEW_LIMIT) {
      break;
    }
    const member = await ctx.db.get('assets', relation.to_asset_id);
    if (member && !member.is_deleted) {
      previews.push({
        id: member._id,
        type: member.type,
        name: nameOf(member),
        data: member.data,
        previewHref: isPublicationAssetType(member.type)
          ? publishedHref(member.type, member._id, member.updated_at)
          : null,
      });
    }
  }
  return previews;
}

/**
 * One tile on the browse grid: a listing entry plus the member previews a bundle's band draws.
 * Derived here rather than added to `assetListEntryValidator`, because the landing page draws piles of every type and would pay a relation pass per row for a fact it never shows.
 */
export const assetBrowseEntryValidator = assetListEntryValidator.extend({
  members: v.array(memberPreviewValidator),
});

/**
 * Whether a tile on this type's browse page draws the members standing behind it.
 *
 * Only bundles, and the relation kind comes off `CONTAINER_KINDS` rather than being restated here.
 * A deck is a container too and is deliberately absent: it wears a Cardback, so it already has a face of its own, while a bundle's band is all it has, which is why «What a bundle looks like» put members above it.
 * Every other type skips the relation pass entirely rather than reading `asset_relations` once per row to learn it holds nothing.
 */
function memberPreviewKind(type: string): string | null {
  return type === 'bundle' ? (CONTAINER_KINDS[type]?.kind ?? null) : null;
}

/** The same catalogue tile on browse pages and FAQ references, including a bundle's member previews. */
export async function toAssetCatalogueEntry(ctx: QueryCtx, row: Doc<'assets'>) {
  const previewKind = memberPreviewKind(row.type);
  return {
    ...(await toListEntry(ctx, row, {}, { deckBacks: new Map() })),
    members: previewKind ? await memberPreviews(ctx, row._id, previewKind) : [],
  };
}

/** The tiles of the selected entries: each asset read once, and one deck or owner read once however many tiles share it. */
async function catalogueEntries(ctx: QueryCtx, type: string, selected: { source_id: string }[]) {
  const previewKind = memberPreviewKind(type);
  const decks = new Map<Id<'assets'>, Doc<'assets'> | null>();
  const owners = new Map<Id<'users'>, Awaited<ReturnType<typeof profileSummary>>>();
  const presets: CardbackPresetMemo = new Map();
  const entries: Infer<typeof assetBrowseEntryValidator>[] = [];
  for (const entry of selected) {
    const assetId = ctx.db.normalizeId('assets', entry.source_id);
    const row = assetId
      ? type === 'board'
        ? await readBoardListing(ctx, assetId)
        : await ctx.db.get('assets', assetId)
      : null;
    if (!row || row.is_deleted) {
      /* Drift: the page comes up one tile short until the backfill or the asset's next save. */
      console.warn(`Catalogue entry for asset ${entry.source_id} has no live asset.`);
      continue;
    }
    const members = previewKind ? await memberPreviews(ctx, row._id, previewKind) : [];
    entries.push({ ...(await toListEntry(ctx, row, { owners, presets }, { deckBacks: decks })), members });
  }
  return entries;
}

/** A browsed page: aggregate counts, numbered pages, a chosen order. */
const catalogueBrowseValidator = v.object({
  entries: v.array(assetBrowseEntryValidator),
  /** Assets of the type, across every page. */
  total: v.number(),
  /** Live assets of this type, before any search. */
  typeTotal: v.number(),
  /** Always true now that a search is never paged; kept so the browse shape stays the one the page reads. */
  complete: v.boolean(),
  /** The page these tiles are, which may lie past `pageCount`, with no tiles. */
  page: v.number(),
  pageCount: v.number(),
  pageSize: v.number(),
});

/** A searched type: the best matches first, no count and no pages, and more by asking for a larger limit. */
const catalogueSearchValidator = v.object({
  mode: v.literal('search'),
  entries: v.array(assetBrowseEntryValidator),
  /** Whether a larger limit would show more assets. */
  hasMore: v.boolean(),
  /** Whether more assets may match than one search shows, so the reader should add a word rather than load more. */
  capped: v.boolean(),
  /** The limit these tiles answer, after clamping. */
  limit: v.number(),
  /** Live assets of this type, before any search. */
  typeTotal: v.number(),
});

type CatalogueArgs = { type: string; q?: string; sort?: AssetCatalogueSort; page?: number; limit?: number };

async function loadCataloguePage(ctx: QueryCtx, args: CatalogueArgs) {
  const page = Number.isSafeInteger(args.page) && args.page! > 1 ? args.page! : 1;
  const selection = await selectCataloguePage(ctx, {
    kind: 'asset',
    partition: args.type,
    ...assetCatalogueOrderOf(args.sort),
    page,
    pageSize: ASSET_CATALOGUE_PAGE_SIZE,
  });
  return {
    entries: await catalogueEntries(ctx, args.type, selection.entries),
    total: selection.total,
    typeTotal: selection.total,
    complete: selection.exact,
    page,
    pageCount: Math.max(1, Math.ceil(selection.total / ASSET_CATALOGUE_PAGE_SIZE)),
    pageSize: ASSET_CATALOGUE_PAGE_SIZE,
  };
}

async function loadCatalogueSearch(ctx: QueryCtx, args: CatalogueArgs, text: string) {
  const limit = catalogueSearchLimit(args.limit, ASSET_CATALOGUE_PAGE_SIZE);
  const [selection, [typeTotal = 0]] = await Promise.all([
    selectCatalogueSearch(ctx, { kind: 'asset', partition: args.type, text, limit }),
    countCataloguePartitions(ctx, 'asset', [args.type]),
  ]);
  return {
    mode: 'search' as const,
    entries: await catalogueEntries(ctx, args.type, selection.entries),
    ...catalogueSearchReach(selection, limit, ASSET_CATALOGUE_PAGE_SIZE),
    limit,
    typeTotal,
  };
}

/**
 * One asset type's catalogue, the same for every viewer: the route's search parameters in, the visible tiles and the counts out.
 * The aggregate counts the type's list and finds a page's first entry;
 * a search uses Convex's search index over the asset's name and its owner's.
 * Only the page's own assets are read, so a page costs the same however many assets the type holds.
 * A search is the load-more search, best matches first up to `limit`;
 * without one the type is browsed, in pages.
 */
export const catalogue = publicQuery({
  args: {
    type: v.string(),
    q: v.optional(v.string()),
    sort: v.optional(v.union(...ASSET_CATALOGUE_SORTS.map((sort) => v.literal(sort)))),
    page: v.optional(v.number()),
    /** How many of the best matches to return; Load more asks again with a larger one. */
    limit: v.optional(v.number()),
  },
  returns: v.union(catalogueBrowseValidator, catalogueSearchValidator),
  handler: async (ctx, args) => {
    const text = args.q?.slice(0, ASSET_CATALOGUE_QUERY_LIMIT).trim() ?? '';
    return text ? await loadCatalogueSearch(ctx, args, text) : await loadCataloguePage(ctx, args);
  },
});

/** Refreshes linked cards in bounded batches; token saves never traverse an entire reverse index. */
export const refreshEmbeddedCards = internalMutation({
  args: { tokenId: v.id('assets'), cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query('asset_relations')
      .withIndex('by_to_kind', (q) => q.eq('to_asset_id', args.tokenId).eq('kind', CUSTOM_CARD_TOKEN_RELATION))
      .paginate({ cursor: args.cursor, numItems: 20 });
    for (const relation of page.page) {
      await ctx.scheduler.runAfter(0, internal.assets.refreshEmbeddedCard, {
        tokenId: args.tokenId,
        cardId: relation.from_asset_id,
      });
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.assets.refreshEmbeddedCards, {
        tokenId: args.tokenId,
        cursor: page.continueCursor,
      });
    }
    return null;
  },
});

/** Each dependent card refreshes in its own transaction, so a failed card cannot stop the others. */
export const refreshEmbeddedCard = internalMutation({
  args: { tokenId: v.id('assets'), cardId: v.id('assets') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const card = await ctx.db.get('assets', args.cardId);
    if (
      card &&
      !card.is_deleted &&
      (card.type === 'card-custom' || card.type === 'card-storm') &&
      customCardTokenIds(card.data).includes(args.tokenId)
    ) {
      await ctx.db.patch(card._id, { updated_at: nowIso() });
      await enqueueAssetPublication(ctx, card);
    }
    return null;
  },
});

const spiceCardRelationValidator = v.union(v.literal(SPICE_CARD_BOARD_RELATION), v.literal(SPICE_CARD_TOKEN_RELATION));

/** Redraws the Spice cards that use a board or token, in bounded batches like token-linked custom cards. */
export const refreshSpiceCards = internalMutation({
  args: { dependencyId: v.id('assets'), kind: spiceCardRelationValidator, cursor: v.union(v.string(), v.null()) },
  returns: v.null(),
  handler: async (ctx, args) => {
    const page = await ctx.db
      .query('asset_relations')
      .withIndex('by_to_kind', (q) => q.eq('to_asset_id', args.dependencyId).eq('kind', args.kind))
      .paginate({ cursor: args.cursor, numItems: 20 });
    for (const relation of page.page) {
      await ctx.scheduler.runAfter(0, internal.assets.refreshSpiceCard, {
        dependencyId: args.dependencyId,
        kind: args.kind,
        cardId: relation.from_asset_id,
      });
    }
    if (!page.isDone) {
      await ctx.scheduler.runAfter(0, internal.assets.refreshSpiceCards, { ...args, cursor: page.continueCursor });
    }
    return null;
  },
});

/** One card per transaction, so a card that fails cannot stop the others; its authored data is never touched. */
export const refreshSpiceCard = internalMutation({
  args: { dependencyId: v.id('assets'), kind: spiceCardRelationValidator, cardId: v.id('assets') },
  returns: v.null(),
  handler: async (ctx, args) => {
    const card = await ctx.db.get('assets', args.cardId);
    if (
      card &&
      !card.is_deleted &&
      card.type === 'card-spice' &&
      spiceCardDependsOn(card.data, args.kind, args.dependencyId)
    ) {
      await ctx.db.patch(card._id, { updated_at: nowIso() });
      await enqueueAssetPublication(ctx, card);
    }
    return null;
  },
});

/** A Spice card editor's live view of its linked board and placed tokens. */
export const spiceCardBoard = publicQuery({
  /* A draft may carry IDs from another deployment; they resolve as missing rather than failing the editor's read. */
  args: { boardId: v.optional(v.string()), tokenIds: v.array(v.string()) },
  returns: v.object({
    board: v.union(zodToConvex(HistoricalBoardDefinition), v.null()),
    boardName: v.union(v.string(), v.null()),
    tokens: zodToConvex(CustomCardTokens),
    error: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    const resolved = await resolveSpiceCardBoard(ctx, args.boardId, args.tokenIds);
    const boardId = resolved.board && args.boardId ? ctx.db.normalizeId('assets', args.boardId) : null;
    const row = boardId ? await ctx.db.get('assets', boardId) : null;
    return { ...resolved, boardName: row ? nameOf(row) : null };
  },
});

/** The create page's live token resolution, held only while its draft embeds tokens. */
export const customCardTokens = publicQuery({
  /* Like Spice drafts, pasted layers may carry foreign IDs; the resolver reports them as missing. */
  args: { ids: v.array(v.string()) },
  returns: zodToConvex(CustomCardTokenResolution),
  handler: async (ctx, args) => await resolveCustomCardTokens(ctx, args.ids),
});

/**
 * One deck or token bundle as a summary line cites it: its name, how many pieces it holds and one face to show for it.
 * A deck shows its Cardback, a bundle its first token, with that token's type so the caller cuts it to its shape.
 * Shared with the create page's ruleset preview, which lists what a ruleset puts on the table.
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
    .take(DECK_CARD_LIMIT + 1);
  const truncated = relations.length > DECK_CARD_LIMIT;
  const counted = truncated ? relations.slice(0, DECK_CARD_LIMIT) : relations;
  const count = counted.reduce((total, relation) => total + relation.count, 0);
  if (row.type === 'deck') {
    const appearance = await presentedAppearance(ctx, row, new Map(), new Map());
    return { name: nameOf(row), count, truncated, face: appearance.href, faceType: 'deck' };
  }
  const first = await firstLiveMember(ctx, counted);
  return {
    name: nameOf(row),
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

async function linkedBackRow(ctx: QueryCtx, args: { type: string; targetId?: string; referenceId: string }) {
  const ownId = args.targetId ? ctx.db.normalizeId('assets', args.targetId) : null;
  const referenceId = ctx.db.normalizeId('assets', args.referenceId);
  if ((args.targetId && !ownId) || !referenceId) {
    throw new ConvexError('Choose an available back reference.');
  }
  const target = { _id: ownId, type: args.type };
  if (TOKEN_ASSET_TYPES.has(args.type)) {
    return await assertReferenceableTokenBack(ctx, target, referenceId);
  }
  if (args.type === 'deck') {
    return await assertReferenceableDeckCardback(ctx, target, referenceId);
  }
  throw new ConvexError('This Asset type has no linked back.');
}

/** Display data for a validated linked back, read lazily before explicit Load. */
export const linkedBack = viewerQuery({
  args: { type: v.string(), targetId: v.optional(v.string()), referenceId: v.string() },
  returns: v.object({
    id: v.id('assets'),
    name: v.string(),
    data: v.any(),
    previewHref: v.union(v.string(), v.null()),
  }),
  handler: async (ctx, args) => {
    await requireAuthUserId(ctx);
    const row = await linkedBackRow(ctx, args);
    return { id: row._id, name: assetDisplayName(row), data: row.data, previewHref: ownPublishedFace(row) };
  },
});
