import { authTables } from '@convex-dev/auth/server';
import { zodToConvex } from 'convex-helpers/server/zod4';
import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

import { componentGeometrySchema } from '../src/shared/asset-publishing/componentGeometry';
import { cardbackPresetKeySchema } from '../src/shared/assets/cardbackPresetKeys';
import { cardFrontPresetKeySchema, authoredCardFrontStyleSchema } from '../src/shared/assets/cardFrontPresets';
import { CardBack } from '../src/shared/assets/schema';
import { discoveryPresetSchema } from '../src/shared/backgrounds/families';
import { backgroundPresetSchema } from '../src/shared/backgrounds/schema';
import { boardSkinTextureSchema } from '../src/shared/boards/skinTexture';
import { playProvisionFailureReasonSchema, playStageSchema } from '../src/shared/play/admission';
import { playDirectorySummarySchema } from '../src/shared/play/directory';
import { FEEDBACK_KINDS } from '../src/shared/play/feedback';
import { lastTurnSchema } from '../src/shared/play/lastTurn';
import { tableSeatCountSchema } from '../src/shared/play/seatCountSchema';
import { rulebookIllustrationConfigurationSchema } from '../src/shared/rulebooks/annotatedIllustration';
import { rulebookCoverImageSchema } from '../src/shared/rulebooks/coverImage';
import { battleDialingSchema } from '../src/shared/rulesets/battleDialing';
import { VIDEO_CATEGORIES, VIDEO_SOURCES, VIDEO_SUGGESTION_KINDS } from '../src/shared/videos/videos';
import { authProviderValidator } from './lib/accountMethods';
import { directOwnershipKindValidator } from './lib/directOwnership';
import { discordRetryState } from './lib/discordRetry';
import { factionCardPictureTokensValidator, factionSharedValidator } from './lib/factionData';
import { faqReferenceTargets } from './lib/faqReferenceTarget';
import { faqTagValidator } from './lib/faqTags';
import { formerSlugValidator } from './lib/formerSlugs';
import { ingestTokenCapabilityValidator } from './lib/ingestTokens';
import { profileAvatarValidator } from './lib/profileAvatar';
import { rulebookSettingsValidator } from './lib/rulebookSettings';
import { rulesetCoverValidator } from './lib/rulesetCover';

const accountStateValidator = v.union(
  v.literal('active'),
  v.literal('banned'),
  v.literal('merge_pending'),
  v.literal('deletion_pending'),
  v.literal('deleted')
);

const publicationJobFields = v.object({
  component_version: v.optional(v.number()),
  /** What the capture draws, keyed with the renderer revision it was assigned under, so a finished capture with the same key can be reused instead of rendered again. */
  content_key: v.optional(v.string()),
  asset_type: v.string(),
  asset_id: v.string(),
  asset_data: v.any(),
  status: v.union(v.literal('pending'), v.literal('in_progress'), v.literal('error')),
  attempt_counter: v.number(),
  expires_at: v.optional(v.number()),
  error: v.optional(v.string()),
  created_at: v.number(),
  updated_at: v.number(),
});

const videoSourceValidator = v.union(...VIDEO_SOURCES.map((source) => v.literal(source)));
const videoCategoryValidator = v.union(...VIDEO_CATEGORIES.map((category) => v.literal(category)));
const videoSuggestionKindValidator = v.union(...VIDEO_SUGGESTION_KINDS.map((kind) => v.literal(kind)));

export default defineSchema({
  ...authTables,
  authSessions: defineTable({
    ...authTables.authSessions.validator.fields,
    expiry_job_id: v.optional(v.id('_scheduled_functions')),
  }).index('userId', ['userId']),
  discovery_presets: defineTable({ ...zodToConvex(discoveryPresetSchema).fields, updated_at: v.number() }).index(
    'by_key',
    ['key']
  ),
  background_presets: defineTable({
    ...zodToConvex(backgroundPresetSchema).fields,
    updated_at: v.number(),
  }).index('by_key', ['key']),
  background_uses: defineTable({
    key: v.string(),
    subject: v.union(v.id('assets'), v.id('factions')),
    kind: v.union(v.literal('asset'), v.literal('faction')),
  })
    .index('by_key', ['key'])
    .index('by_subject', ['subject']),
  card_front_presets: defineTable({
    key: zodToConvex(cardFrontPresetKeySchema),
    style: zodToConvex(authoredCardFrontStyleSchema),
    revision: v.number(),
    updated_at: v.number(),
  }).index('by_key', ['key']),
  cardback_presets: defineTable({
    key: zodToConvex(cardbackPresetKeySchema),
    cardback: zodToConvex(CardBack),
    revision: v.number(),
    updated_at: v.number(),
  }).index('by_key', ['key']),
  authRefreshTokens: authTables.authRefreshTokens.index('by_sessionId_and_firstUsedTime', [
    'sessionId',
    'firstUsedTime',
  ]),
  /**
   * Server-only provisioning credentials.
   * Public reads project safe directory fields explicitly.
   * A fixture carries `fixture_key`;
   * a real game carries its ruleset, minimum count and creator instead.
   * Any signed-in player may create and enter a real game.
   */
  play_games: defineTable({
    ban_operation_id: v.optional(v.id('account_deletion_operations')),
    fixture_key: v.optional(v.string()),
    name: v.string(),
    slug: v.string(),
    ruleset_id: v.optional(v.id('rulesets')),
    minimum_players: v.optional(zodToConvex(tableSeatCountSchema)),
    /* The last turn the creator chose; absent on games created before the create page offered it. */
    last_turn: v.optional(zodToConvex(lastTurnSchema)),
    /* The ruleset's extra spice decks the creator ticked; absent when none were (#2986). */
    spice_extras: v.optional(v.array(v.string())),
    discord_voice: v.optional(v.boolean()),
    /* The creator chose to have the table told who writes privately to whom; absent when they did not. */
    announce_whispers: v.optional(v.boolean()),
    creator_id: v.optional(v.id('users')),
    /* Merging ownership keeps the actor the Worker originally seated as creator. */
    creator_actor_id: v.optional(v.id('users')),
    state: v.union(v.literal('pending'), v.literal('ready'), v.literal('expired')),
    secret: v.string(),
    attempt_id: v.string(),
    provision_expires_at: v.number(),
    provision_error: v.optional(zodToConvex(playProvisionFailureReasonSchema)),
    created_at: v.number(),
    confirmed_at: v.optional(v.number()),
    /* The directory summary the game Worker published last, with the sequence it carried; see src/shared/play/directory.ts. */
    directory_sequence: v.optional(v.number()),
    directory_stage: v.optional(zodToConvex(playStageSchema)),
    directory: v.optional(zodToConvex(playDirectorySummarySchema)),
  })
    .index('by_slug', ['slug'])
    .index('by_directory_stage', ['directory_stage'])
    .index('by_creator_id', ['creator_id']),
  /** Private admission projection. Phase, activity and Discord cleanup changes do not touch it. */
  play_game_entries: defineTable({
    game_id: v.id('play_games'),
    name: v.string(),
    slug: v.string(),
    ruleset_id: v.optional(v.id('rulesets')),
    fixture_key: v.optional(v.string()),
    minimum_players: v.optional(zodToConvex(tableSeatCountSchema)),
    state: v.union(v.literal('pending'), v.literal('ready'), v.literal('expired')),
    secret: v.string(),
    provision_error: v.optional(zodToConvex(playProvisionFailureReasonSchema)),
    ban_operation_id: v.optional(v.id('account_deletion_operations')),
    shows_voice: v.boolean(),
    voice_invite: v.optional(v.string()),
    seated_actor_ids: v.array(v.string()),
    creator_actor_id: v.optional(v.id('users')),
  })
    .index('by_game_id', ['game_id'])
    .index('by_slug', ['slug']),
  /** Permanent reservations survive a future hard deletion of a game. */
  play_game_slug_reservations: defineTable({ slug: v.string() }).index('by_slug', ['slug']),
  /** Each base has its own monotonically increasing suffix counter, never a global allocation lock. */
  play_game_slug_cursors: defineTable({ base: v.string(), next_suffix: v.number() }).index('by_base', ['base']),
  play_discord_cooldown: defineTable({ blocked_until: v.number() }),
  play_discord_route_buckets: defineTable({ route: v.string(), bucket_id: v.string() }).index('by_route', ['route']),
  play_discord_rate_limits: defineTable({ key: v.string(), blocked_until: v.number() })
    .index('by_key', ['key'])
    .index('by_blocked_until', ['blocked_until']),
  play_discord_settings: defineTable({ enabled: v.boolean(), updated_at: v.number() }),
  play_game_discord_channels: defineTable({
    ban_operation_id: v.optional(v.id('account_deletion_operations')),
    game_id: v.id('play_games'),
    guild_id: v.string(),
    category_ids: v.array(v.string()),
    channel_id: v.optional(v.string()),
    creation_marker: v.optional(v.string()),
    creation_category_id: v.optional(v.string()),
    creation_name_pending: v.optional(v.boolean()),
    creation_attempt: v.optional(v.number()),
    invite_url: v.optional(v.string()),
    state: v.union(
      v.literal('pending'),
      v.literal('creating'),
      v.literal('ready'),
      v.literal('deleting'),
      v.literal('deleted')
    ),
    created_at: v.number(),
    renamed_ended: v.optional(v.boolean()),
    voice_checked_at: v.optional(v.number()),
    work_revision: v.optional(v.number()),
    lease_revision: v.optional(v.number()),
    deleted_at: v.optional(v.number()),
    deletion_requested_at: v.optional(v.number()),
    cleanup_at: v.number(),
    next_attempt_at: v.number(),
    retry_after: v.optional(v.number()),
    retry: v.optional(discordRetryState),
    lease: v.optional(v.string()),
    lease_until: v.optional(v.number()),
    error: v.optional(v.string()),
  })
    .index('by_game_id', ['game_id'])
    .index('by_channel_id', ['channel_id'])
    .index('by_state_next_attempt_at', ['state', 'next_attempt_at'])
    .index('by_state_renamed_ended_voice_checked_at', ['state', 'renamed_ended', 'voice_checked_at'])
    .index('by_ban_operation_id_state', ['ban_operation_id', 'state']),
  /** Retained after Auth cleanup so account deletion can reach disconnected games. */
  play_game_accounts: defineTable({
    game_id: v.id('play_games'),
    user_id: v.id('users'),
    deletion_operation_id: v.optional(v.id('account_deletion_operations')),
    actor_user_ids: v.optional(v.array(v.id('users'))),
  })
    .index('by_game_id_user_id', ['game_id', 'user_id'])
    .index('by_user_id', ['user_id']),
  play_account_deletions: defineTable({
    ban_retirement: v.optional(v.boolean()),
    game_id: v.id('play_games'),
    user_id: v.id('users'),
    operation_id: v.id('account_deletion_operations'),
    state: v.union(v.literal('pending'), v.literal('acknowledged')),
    attempts: v.number(),
    next_attempt_at: v.number(),
    created_at: v.number(),
  })
    .index('by_game_id_operation_id', ['game_id', 'operation_id'])
    .index('by_operation_id_state_next_attempt_at', ['operation_id', 'state', 'next_attempt_at'])
    .index('by_game_operation_user', ['game_id', 'operation_id', 'user_id'])
    .index('by_state_next_attempt_at', ['state', 'next_attempt_at']),
  /* One pending account-wide sign-out per account per game; a later one raises `through` instead of queueing another. */
  play_session_cutoffs: defineTable({
    game_id: v.id('play_games'),
    principal_id: v.id('users'),
    through: v.number(),
    state: v.union(v.literal('pending'), v.literal('acknowledged')),
    attempts: v.number(),
    next_attempt_at: v.number(),
  })
    .index('by_game_id_principal_id', ['game_id', 'principal_id'])
    .index('by_state_next_attempt_at', ['state', 'next_attempt_at']),
  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    isAdmin: v.optional(v.boolean()),
    auth_sessions_revoked_through: v.optional(v.number()),
    merged_into_user_id: v.optional(v.id('users')),
    account_merge_operation_id: v.optional(v.id('account_merge_operations')),
    account_state: v.optional(accountStateValidator),
    banned_at: v.optional(v.string()),
    banned_by: v.optional(v.id('users')),
    banned_reason: v.optional(v.string()),
    deleted_at: v.optional(v.string()),
    account_deletion_operation_id: v.optional(v.id('account_deletion_operations')),
  })
    .index('email', ['email'])
    .index('phone', ['phone'])
    .index('by_merged_into_user_id', ['merged_into_user_id']),
  counters: defineTable({
    key: v.string(),
    value: v.number(),
  }).index('by_key', ['key']),
  /**
   * Addresses that renames moved records away from, so old links redirect to where the record lives now.
   * A record currently holding the address, live or deleted, always wins over these rows.
   */
  former_slugs: defineTable(formerSlugValidator).index('by_kind_and_scope_and_slug', ['kind', 'scope', 'slug']),
  profiles: defineTable({
    user_id: v.id('users'),
    merged_into_profile_id: v.optional(v.id('profiles')),
    username: v.union(v.string(), v.null()),
    /**
     * The profile's avatar: stored (our delivery URL over one square re-encoded rendition, plus the source it was fetched from) or pending (only the external `source_url`, rendered until its rehost lands).
     * `null` means the person chose no avatar;
     * absent means none was ever set, so a sign-in may still fill it from the provider.
     */
    avatar: v.optional(v.union(profileAvatarValidator, v.null())),
    default_group_id: v.optional(v.union(v.id('groups'), v.null())),
    bgg_profile_url: v.optional(v.string()),
    account_state: accountStateValidator,
    banned_at: v.optional(v.string()),
    banned_by: v.optional(v.id('users')),
    deleted_at: v.optional(v.string()),
    account_deletion_operation_id: v.optional(v.id('account_deletion_operations')),
    slug: v.string(),
    created_at: v.string(),
    updated_at: v.string(),
  })
    .index('by_user_id', ['user_id'])
    .index('by_slug', ['slug'])
    .index('by_account_state_username', ['account_state', 'username'])
    .index('by_account_state_slug', ['account_state', 'slug'])
    .index('by_merged_into_profile_id', ['merged_into_profile_id']),
  groups: defineTable({
    name: v.string(),
    slug: v.string(),
    created_at: v.string(),
    created_by: v.id('users'),
    is_deleted: v.boolean(),
  })
    .index('by_name', ['name'])
    .index('by_slug', ['slug'])
    .index('by_created_by', ['created_by'])
    .index('by_created_by_deleted', ['created_by', 'is_deleted']),
  /**
   * One row per person and Group.
   * `pending` is the person's ask, `invited` is the Group's;
   * either becomes `active` once the other side agrees.
   * An invited row grants nothing and reaches no public read until the person accepts it.
   */
  group_members: defineTable({
    group_id: v.id('groups'),
    user_id: v.id('users'),
    status: v.union(v.literal('pending'), v.literal('active'), v.literal('removed'), v.literal('invited')),
    requested_at: v.string(),
    approved_at: v.union(v.string(), v.null()),
    approved_by: v.union(v.id('users'), v.null()),
  })
    .index('by_group_user', ['group_id', 'user_id'])
    .index('by_group', ['group_id'])
    .index('by_user', ['user_id'])
    .index('by_user_status', ['user_id', 'status'])
    .index('by_group_status', ['group_id', 'status'])
    .index('by_approved_by', ['approved_by']),
  factions: defineTable({
    owner_id: v.id('users'),
    data: v.any(),
    slug: v.string(),
    created_at: v.string(),
    updated_at: v.string(),
    is_deleted: v.boolean(),
    group_id: v.union(v.id('groups'), v.null()),
    /** The Faction this row is a variant of, with the variant's own name and slug; `insertFaction` writes them with the row. */
    family_id: v.id('faction_families'),
    variant_name: v.string(),
    variant_slug: v.string(),
    /**
     * The variant this one takes its inherited fields from, in the same Faction, fixed at creation (#2927).
     * `inherited` names those fields;
     * `data` always holds the full resolved copy readers use.
     * Absent on a variant without a parent.
     */
    parent_id: v.optional(v.id('factions')),
    inherited: v.optional(v.array(v.string())),
    /** Counts this variant's saves, so a push-down to its children that a newer save overtook stops. */
    revision: v.optional(v.number()),
    /** What a save would refuse in the resolved data after a parent's change reached it, listed on the variant's page (#2908). */
    problems: v.optional(v.array(v.string())),
  })
    .index('by_deleted', ['is_deleted'])
    .index('by_parent', ['parent_id'])
    .index('by_family', ['family_id'])
    .index('by_slug', ['slug'])
    .index('by_owner_id', ['owner_id'])
    .index('by_group_id', ['group_id'])
    .index('by_owner_deleted', ['owner_id', 'is_deleted'])
    .index('by_group_deleted', ['group_id', 'is_deleted']),
  /**
   * A Faction family: the faction the catalogue shows, holding what its variants share (#2925).
   * Every `factions` row is one variant of a family.
   * A trigger on the default variant mirrors its shared fields and `updated_at` here;
   * the owner, Group, deletion, default, order and opening are the Faction's own (#2910, #2928).
   * `slug` is the faction's own address, which leads to its default variant, and shares one namespace with the variants' addresses (#2909).
   * `data` is null while the variant's stored data does not parse, as with its card.
   */
  faction_families: defineTable({
    slug: v.string(),
    data: v.union(factionSharedValidator, v.null()),
    owner_id: v.id('users'),
    group_id: v.union(v.id('groups'), v.null()),
    /** Unset only while `insertFaction` creates the Faction and its first variant together. */
    default_variant_id: v.optional(v.id('factions')),
    /** Whether people other than the faction's maintainers may add variants. Every family starts closed. */
    is_open: v.boolean(),
    /**
     * The order its maintainers gave the variants (#2928).
     * Listings put the default variant first, then these, then any variant the order does not name, oldest first;
     * absent until the order is first set.
     */
    variant_order: v.optional(v.array(v.id('factions'))),
    is_deleted: v.boolean(),
    /** The Faction an admin merged this one into (#2932); set on a deleted Faction, whose addresses then lead to that one's default variant. */
    merged_into: v.optional(v.id('faction_families')),
    created_at: v.string(),
    updated_at: v.string(),
  })
    .index('by_default_variant', ['default_variant_id'])
    .index('by_slug', ['slug'])
    .index('by_owner_deleted', ['owner_id', 'is_deleted']),
  /**
   * Community assets, one table for every Asset category (cards, decks, tokens, boards).
   * `type` is the flat Asset type discriminator (`card-treachery`, `deck`, `token-disc`, …);
   * the browse category is always derived from it, never stored.
   * `data` is validated by the per-type Zod schema at the seams, like factions.
   * Slugs are unique per Asset category, enforced by the slug-reservation mutations, not the schema.
   */
  assets: defineTable({
    owner_id: v.id('users'),
    type: v.string(),
    data: v.any(),
    slug: v.string(),
    created_at: v.string(),
    updated_at: v.string(),
    is_deleted: v.boolean(),
    group_id: v.union(v.id('groups'), v.null()),
  })
    .index('by_slug', ['slug'])
    .index('by_type_and_slug', ['type', 'slug'])
    .index('by_deleted', ['is_deleted'])
    .index('by_type_deleted', ['type', 'is_deleted'])
    .index('by_owner_deleted', ['owner_id', 'is_deleted'])
    .index('by_group_deleted', ['group_id', 'is_deleted'])
    .index('by_group_id', ['group_id']),
  /*
   * Small eligibility rows let Play list rulesets without loading every board definition.
   * The listing fields let board lists skip the geometry.
   */
  board_readiness: defineTable({
    asset_id: v.id('assets'),
    usable: v.boolean(),
    name: v.string(),
    slug: v.string(),
    owner_id: v.id('users'),
    group_id: v.union(v.id('groups'), v.null()),
    created_at: v.string(),
    updated_at: v.string(),
    is_deleted: v.boolean(),
    asset_creation_time: v.number(),
    /** The board's publication cache token, so the saved Arrakis board's revision is known without reading its publication row and geometry. Absent until the board's next write or publication. */
    publication_token: v.optional(v.string()),
    /** The board's skin fingerprint (skinFingerprint), which names its skin images. Absent while the board does not parse, or until its next write. */
    skin_fingerprint: v.optional(v.string()),
    /** Set while a changed board waits for its skin images; no game starts on it meanwhile. */
    skins_pending: v.optional(v.literal(true)),
  })
    .index('by_asset', ['asset_id'])
    .index('by_skin_fingerprint_pending', ['skin_fingerprint', 'skins_pending'])
    .index('by_deleted_created', ['is_deleted', 'asset_creation_time'])
    /* The saved Arrakis board's reference row, found by slug without reading the board itself. */
    .index('by_slug_and_deleted', ['slug', 'is_deleted']),
  /*
   * One card-sized row per faction, kept by triggers on every faction write and on every publication of a picture it draws, so list pages never read the authored blob or the publications.
   * `data` is the catalogue projection of the faction at version `projection` (see `FACTION_CARD_PROJECTION`), or null while the stored faction fails to parse.
   * Indexes end in the faction's own creation time, so a list reads cards in the order it read factions.
   */
  faction_cards: defineTable({
    faction_id: v.id('factions'),
    owner_id: v.id('users'),
    group_id: v.union(v.id('groups'), v.null()),
    slug: v.string(),
    created_at: v.string(),
    updated_at: v.string(),
    is_deleted: v.boolean(),
    faction_creation_time: v.number(),
    projection: v.number(),
    data: v.any(),
    /**
     * The cache tokens of the published pictures the card draws (token, faction leader, first Leaders;
     * see `factionCardPictures`), so their addresses change only when a new picture is published.
     * Absent when none is published, on cards whose data does not parse, and on cards written before it.
     */
    picture_tokens: v.optional(factionCardPictureTokensValidator),
  })
    .index('by_faction', ['faction_id'])
    .index('by_owner_deleted_created', ['owner_id', 'is_deleted', 'faction_creation_time']),
  /**
   * Catalogue read models: one small row per listed entity per list it is in, holding only what a catalogue page filters, searches and sorts on.
   * Derived, never authored: each kind has one reconcile function, run by triggers on its source tables in the writing transaction and by a backfill that rebuilds it from the canonical rows.
   * `kind` names the catalogue (`faction` today), `source_id` the canonical row, `partition` the list (`'all'`, or a facet such as a linked ruleset id), and `facets` every facet of the source.
   * Each row has one item per sort in the `catalogueOrder` aggregate, which counts, orders and pages every list;
   * the indexes serve the bounded reads and the spotlights.
   * `search_text` holds the searchable names;
   * `name_key` is the name the default order compares.
   * The dates are epoch milliseconds, 0 when the source date does not parse;
   * `complexity_score` is the x/10 score the filter compares.
   */
  catalogue_entries: defineTable({
    kind: v.string(),
    source_id: v.string(),
    partition: v.string(),
    slug: v.string(),
    search_text: v.string(),
    name_key: v.string(),
    created_at: v.number(),
    updated_at: v.number(),
    /** `updated_at` once the source changed after it was created, else 0: what "freshly updated" picks from. */
    edited_at: v.number(),
    /* Required, so every row sits in the complexity index where its aggregate key says; a kind without complexity writes 0. */
    complexity: v.number(),
    complexity_score: v.number(),
    facets: v.array(v.string()),
    /** The Faction a variant's entry belongs to, so a Faction's own entry can gather its variants without reading them (#2929). */
    family_id: v.optional(v.string()),
    /** A Faction's entry: how many live variants it has, which variant its card draws, and every variant's complexity, which the filter matches (#2929). */
    variant_count: v.optional(v.number()),
    card_source_id: v.optional(v.string()),
    complexity_scores: v.optional(v.array(v.number())),
  })
    .index('by_kind_source', ['kind', 'source_id', 'partition'])
    .index('by_kind_family', ['kind', 'family_id', 'partition'])
    .index('by_kind_partition_created', ['kind', 'partition', 'created_at'])
    .index('by_kind_partition_edited', ['kind', 'partition', 'edited_at'])
    .index('by_kind_partition_complexity', ['kind', 'partition', 'complexity_score'])
    .searchIndex('search_text', { searchField: 'search_text', filterFields: ['kind', 'partition'] }),
  /**
   * Asset↔asset references: deck→card memberships (`kind: 'deck-card'`, count = copies) and bundle→token memberships;
   * token backsides live in `data.back`, not here;
   * future kinds join the same table.
   * Which types may link (a deck's `to` must be a card) is a rule of the link mutations;
   * the single-table decision traded schema-level reference typing for that.
   * Soft-deleted targets stay referenced;
   * queries filter them out (the faction precedent).
   */
  asset_relations: defineTable({
    from_asset_id: v.id('assets'),
    to_asset_id: v.id('assets'),
    kind: v.string(),
    count: v.number(),
  })
    .index('by_from_kind', ['from_asset_id', 'kind'])
    .index('by_to_kind', ['to_asset_id', 'kind'])
    .index('by_from_to_kind', ['from_asset_id', 'to_asset_id', 'kind']),
  publication_assets: defineTable({
    component_geometry: v.optional(zodToConvex(componentGeometrySchema)),
    component_version: v.optional(v.number()),
    asset_type: v.string(),
    asset_id: v.string(),
    cache_token: v.string(),
    /** The completed job's `content_key`: another publication with the same key reuses this capture's file. */
    content_key: v.optional(v.string()),
    published_at: v.number(),
  })
    .index('by_asset_type_and_asset_id', ['asset_type', 'asset_id'])
    .index('by_content_key', ['content_key']),
  publication_jobs: defineTable(publicationJobFields)
    .index('by_asset_type_and_asset_id', ['asset_type', 'asset_id'])
    .index('by_status_and_created_at', ['status', 'created_at'])
    .index('by_asset_type_status_created_at', ['asset_type', 'status', 'created_at'])
    .index('by_status_and_expires_at', ['status', 'expires_at'])
    .index('by_content_key_and_status', ['content_key', 'status']),
  /** Queue metadata for the admin listing, without the captured render payload. */
  publication_job_listings: defineTable(
    publicationJobFields.omit('asset_data', 'component_version', 'content_key').extend({
      job_id: v.id('publication_jobs'),
      job_creation_time: v.number(),
    })
  )
    .index('by_job', ['job_id'])
    /* Whether an asset has capture work, read from small rows instead of the jobs' full asset copies. */
    .index('by_asset_type_and_asset_id', ['asset_type', 'asset_id'])
    .index('by_status_created_at_job_creation_time', ['status', 'created_at', 'job_creation_time'])
    .index('by_asset_type_status_created_at_job_creation_time', [
      'asset_type',
      'status',
      'created_at',
      'job_creation_time',
    ]),
  /**
   * Standings: the leaderboards' read model, one row per person who has made a faction or asked or answered a question.
   * Derived from the profile activity counts by `lib/standings.ts`;
   * `faq` is questions asked plus answers given.
   */
  profile_standings: defineTable({
    user_id: v.id('users'),
    factions: v.number(),
    faq: v.number(),
  })
    .index('by_user_id', ['user_id'])
    .index('by_factions', ['factions'])
    .index('by_faq', ['faq']),
  /**
   * The directory's Groups list, one row per live Group: its active members and what it maintains, for ordering.
   * Derived by `lib/standings.ts`;
   * `maintained` counts its factions and rulesets together.
   */
  group_standings: defineTable({
    group_id: v.id('groups'),
    members: v.number(),
    factions: v.number(),
    maintained: v.number(),
  })
    .index('by_group_id', ['group_id'])
    .index('by_members_and_maintained', ['members', 'maintained']),
  admin_settings: defineTable({
    key: v.literal('publication'),
    publication_pickup_enabled: v.boolean(),
    renderer_revisions: v.record(v.string(), v.number()),
    updated_at: v.number(),
  }).index('by_key', ['key']),
  rulesets: defineTable({
    name: v.string(),
    slug: v.string(),
    about: v.string(),
    created_at: v.string(),
    updated_at: v.string(),
    owner_id: v.id('users'),
    group_id: v.union(v.id('groups'), v.null()),
    is_deleted: v.boolean(),
    /**
     * The stored cover, written only by the rehost pipeline: our delivery URL over re-encoded bytes, plus the source the author pasted.
     * `null` or absent means the ruleset has no cover.
     */
    cover: v.optional(v.union(rulesetCoverValidator, v.null())),
    /** How battle wheels count troops and spice in this ruleset's games; absent reads as Advanced (see battleDialing.ts). */
    battle_dialing: v.optional(zodToConvex(battleDialingSchema)),
  })
    .index('by_name', ['name'])
    .index('by_slug', ['slug'])
    .index('by_owner_deleted', ['owner_id', 'is_deleted'])
    .index('by_group_deleted', ['group_id', 'is_deleted'])
    .index('by_deleted_name', ['is_deleted', 'name']),
  /** Import identity and reviewed state for one package item in one Ruleset. */
  content_import_receipts: defineTable({
    ruleset_id: v.id('rulesets'),
    package_key: v.string(),
    item_key: v.string(),
    kind: v.union(v.literal('asset'), v.literal('faction'), v.literal('rulebook')),
    subject_id: v.string(),
    item_hash: v.string(),
    resolved_hash: v.optional(v.string()),
    state_hash: v.string(),
    updated_by: v.id('users'),
  }).index('by_ruleset_package_item', ['ruleset_id', 'package_key', 'item_key']),
  /**
   * Ruleset-owned Rulebook metadata and list placement.
   * Authorship stays on the Ruleset and Contents stay in `rulebook_drafts` and `rulebook_edition_contents`.
   * Deleted rows retain their slug, so restoration keeps the same public identity and later creates cannot reuse it.
   */
  rulebooks: defineTable({
    ruleset_id: v.id('rulesets'),
    /* Optional during rollout and for retained deleted Rulebooks. New Rulebooks always store settings. */
    settings: v.optional(rulebookSettingsValidator),
    name: v.string(),
    name_key: v.string(),
    slug: v.string(),
    sort_order: v.number(),
    current_edition_number: v.number(),
    created_by: v.id('users'),
    created_at: v.string(),
    updated_at: v.string(),
    is_deleted: v.boolean(),
    deleted_at: v.union(v.string(), v.null()),
  })
    .index('by_is_deleted', ['is_deleted'])
    .index('by_ruleset_and_slug', ['ruleset_id', 'slug'])
    .index('by_ruleset_and_is_deleted_and_name_key', ['ruleset_id', 'is_deleted', 'name_key'])
    .index('by_ruleset_and_is_deleted_and_sort_order', ['ruleset_id', 'is_deleted', 'sort_order'])
    .index('by_created_by', ['created_by']),
  /** One mutable saved draft per Rulebook. Every successful Save advances `revision` in the same transaction. */
  rulebook_drafts: defineTable({
    rulebook_id: v.id('rulebooks'),
    revision: v.number(),
    contents: v.any(),
    /**
     * `rulebookDraftContentsHash` of `contents`, written with every change to them, so the editor can tell whether the draft differs from the current Edition without reading the Edition's Contents.
     * Optional until `rulebook_contents_hash_drafts_v1` has backfilled older rows.
     * A missing hash means a full comparison.
     */
    contents_hash: v.optional(v.string()),
    /* Versioned settings and Contents comparison, with read fallback for older rows. */
    authored_hash: v.optional(v.string()),
    updated_by: v.id('users'),
    updated_at: v.string(),
  })
    .index('by_rulebook', ['rulebook_id'])
    .index('by_updated_by', ['updated_by']),
  /** Immutable Edition metadata. Creation writes Edition 1 beside the matching saved draft; its Contents live in `rulebook_edition_contents`. */
  rulebook_editions: defineTable({
    rulebook_id: v.id('rulebooks'),
    /* Each new Edition captures the Rulebook settings beside its immutable Contents. */
    settings: v.optional(rulebookSettingsValidator),
    edition_number: v.number(),
    /**
     * `rulebookEditionContentsHash` of this Edition's Contents, kept on the metadata row so the editor compares a draft with it without reading `rulebook_edition_contents`.
     * Optional until `rulebook_contents_hash_editions_v1` has backfilled older rows.
     * A missing hash means a full comparison.
     */
    contents_hash: v.optional(v.string()),
    /* Versioned settings and Contents comparison, with read fallback for older rows. */
    authored_hash: v.optional(v.string()),
    /* Set only after every illustration in the Edition has been indexed. */
    illustrations_indexed: v.optional(v.literal(true)),
    created_by: v.id('users'),
    created_at: v.string(),
  })
    .index('by_rulebook_and_edition_number', ['rulebook_id', 'edition_number'])
    .index('by_created_by', ['created_by']),
  /** One immutable Contents document per Edition, kept separate so history reads touch metadata only. */
  rulebook_edition_contents: defineTable({
    edition_id: v.id('rulebook_editions'),
    contents: v.any(),
  }).index('by_edition_id', ['edition_id']),
  /** One frozen drawing configuration per annotated Block, without the Edition's prose. */
  rulebook_edition_illustrations: defineTable({
    edition_id: v.id('rulebook_editions'),
    page_id: v.string(),
    block_id: v.string(),
    configuration: zodToConvex(rulebookIllustrationConfigurationSchema),
  }).index('by_edition_id_and_page_id_and_block_id', ['edition_id', 'page_id', 'block_id']),
  /** Independent delivery state for one immutable Edition's permanent HTML and PDF paths. */
  rulebook_edition_artifacts: defineTable({
    rulebook_id: v.id('rulebooks'),
    edition_id: v.id('rulebook_editions'),
    edition_number: v.number(),
    kind: v.union(v.literal('html'), v.literal('pdf')),
    status: v.union(v.literal('preparing'), v.literal('ready'), v.literal('failed')),
    path: v.string(),
    failure_reason: v.union(v.string(), v.null()),
    created_at: v.string(),
    updated_at: v.string(),
  })
    .index('by_edition_and_kind', ['edition_id', 'kind'])
    .index('by_kind_and_status_and_created_at', ['kind', 'status', 'created_at'])
    .index('by_rulebook_and_kind_and_status_and_edition_number', ['rulebook_id', 'kind', 'status', 'edition_number']),
  /**
   * The user-image ingest ledger: one row per minted ingest token, the credential the Worker introspects instead of holding a shared secret.
   * `token_id` is 256 bits of crypto randomness as hex, so possession is the whole credential;
   * `capability` names the one entity and field the token may write;
   * `source_url` is pinned at mint so a token holder cannot rewrite the cover's provenance;
   * `expires` is authoritative on every read regardless of whether the scheduled deletion has run yet.
   * An unconsumed row is deleted by its own mint-scheduled expiry job.
   * A consumed row is kept as a tombstone carrying `r2_keys`, the queryable record of which bucket objects the ingest produced, for the future GC pass.
   */
  user_image_ingest_tokens: defineTable({
    token_id: v.string(),
    capability: ingestTokenCapabilityValidator,
    source_url: v.string(),
    expires: v.number(),
    consumed: v.boolean(),
    r2_keys: v.optional(v.array(v.string())),
    rulebook_cover_image: v.optional(zodToConvex(rulebookCoverImageSchema)),
    board_skin_texture: v.optional(zodToConvex(boardSkinTextureSchema)),
  }).index('by_token_id', ['token_id']),
  migration_runs: defineTable({
    migration_id: v.string(),
    state: v.union(
      v.literal('inProgress'),
      v.literal('success'),
      v.literal('failed'),
      v.literal('canceled'),
      v.literal('unknown')
    ),
    is_done: v.boolean(),
    processed: v.number(),
    latest_start: v.number(),
    latest_end: v.optional(v.number()),
    error: v.optional(v.string()),
    updated_at: v.string(),
  })
    .index('by_migration_id', ['migration_id'])
    .index('by_state', ['state']),
  /**
   * Ruleset asset slots.
   * The named slots hold at most one asset each while `custom` and `customTokens` hold any number, and that cardinality is a mutation-level rule rather than schema.
   * Slot names are curatorial labels;
   * the mutations demand only that the asset is of the kind the slot expects (RULESET_ASSET_SLOTS' `holds`).
   * Which kind a slot accepts is deliberately not a column, since a `kind` field would be a second source of truth able to disagree with `slot`.
   * An empty slot is the absence of a row.
   * Soft-deleted assets stay referenced and are filtered at query time, so the slot presents empty.
   * `by_asset` feeds the deck detail page's "used by these rulesets" view.
   */
  ruleset_asset_slots: defineTable({
    ruleset_id: v.id('rulesets'),
    asset_id: v.id('assets'),
    slot: v.union(
      v.literal('board'),
      v.literal('treachery'),
      v.literal('spice'),
      v.literal('storm'),
      v.literal('fate'),
      v.literal('spiceExtras'),
      v.literal('custom'),
      v.literal('techToken'),
      v.literal('discovery'),
      v.literal('customTokens'),
      v.literal('boardSkins')
    ),
  })
    .index('by_ruleset', ['ruleset_id'])
    .index('by_asset', ['asset_id'])
    .index('by_ruleset_slot', ['ruleset_id', 'slot']),
  /* Steam assertions already used to sign in, kept until they would be too old to accept anyway. */
  steam_openid_nonces: defineTable({ nonce: v.string(), expires_at: v.number() }).index('by_nonce', ['nonce']),
  /* How each Steam login's last profile lookup went, so a blank name or avatar can be explained from the data alone. */
  steam_profile_lookups: defineTable({ steam_id: v.string(), outcome: v.string(), checked_at: v.number() }).index(
    'by_steam_id',
    ['steam_id']
  ),
  /* The name and picture each connected sign-in method last reported, so a profile can take them again later without the provider's token. */
  linked_account_profiles: defineTable({
    user_id: v.id('users'),
    provider: authProviderValidator,
    name: v.union(v.string(), v.null()),
    image: v.union(v.string(), v.null()),
    synced_at: v.number(),
  }).index('by_user_id_and_provider', ['user_id', 'provider']),
  account_connections: defineTable({
    digest: v.string(),
    user_id: v.id('users'),
    session_id: v.id('authSessions'),
    provider: authProviderValidator,
    state: v.union(v.literal('pending'), v.literal('expired'), v.literal('accepted')),
    expires_at: v.number(),
    operation_id: v.optional(v.id('account_merge_operations')),
    verified_user_id: v.optional(v.id('users')),
  })
    .index('by_digest', ['digest'])
    .index('by_user_id_and_state', ['user_id', 'state']),
  account_merge_operations: defineTable({
    source_user_id: v.id('users'),
    source_profile_id: v.id('profiles'),
    target_user_id: v.id('users'),
    target_profile_id: v.id('profiles'),
    requested_by: v.id('users'),
    source_name: v.string(),
    target_name: v.string(),
    target_slug: v.string(),
    state: v.union(v.literal('running'), v.literal('failed'), v.literal('completed')),
    phase: v.number(),
    error: v.union(v.string(), v.null()),
    created_at: v.number(),
    completed_at: v.union(v.number(), v.null()),
  }).index('by_state', ['state']),
  account_deletion_operations: defineTable({
    kind: v.optional(v.union(v.literal('deletion'), v.literal('ban'))),
    initiator_user_id: v.optional(v.id('users')),
    ban_games_cursor: v.optional(v.union(v.string(), v.null())),
    ban_games_queued: v.optional(v.boolean()),
    source_user_id: v.id('users'),
    source_profile_id: v.id('profiles'),
    replacement_user_id: v.union(v.id('users'), v.null()),
    state: v.union(v.literal('pending'), v.literal('running'), v.literal('completed'), v.literal('failed')),
    phase: v.union(
      v.literal('snapshotting'),
      v.literal('applying'),
      v.literal('verifying'),
      v.literal('finalizing'),
      v.literal('restoring'),
      v.literal('complete')
    ),
    snapshot_kind: v.union(directOwnershipKindValidator, v.null()),
    snapshot_cursor: v.union(v.string(), v.null()),
    retry_count: v.number(),
    error: v.union(v.string(), v.null()),
    created_at: v.string(),
    updated_at: v.string(),
    completed_at: v.union(v.string(), v.null()),
  })
    .index('by_account_state', ['source_user_id', 'state'])
    .index('by_replacement_state', ['replacement_user_id', 'state']),
  account_deletion_items: defineTable({
    operation_id: v.id('account_deletion_operations'),
    kind: directOwnershipKindValidator,
    entity_id: v.union(v.id('groups'), v.id('factions'), v.id('rulesets'), v.id('assets')),
    was_deleted: v.boolean(),
    state: v.union(v.literal('captured'), v.literal('applied'), v.literal('restored')),
    updated_at: v.string(),
  })
    .index('by_operation_kind_entity', ['operation_id', 'kind', 'entity_id'])
    .index('by_operation_state', ['operation_id', 'state']),
  ruleset_factions: defineTable({
    ruleset_id: v.id('rulesets'),
    faction_id: v.id('factions'),
    /**
     * Where the faction sits in the ruleset's own order, lowest first;
     * its maintainers set it by dragging on the edit page, and the ruleset page shows the first few.
     * Only the order matters, not the numbers: a new link is appended with the time it was made, and a reorder renumbers every link from 0.
     */
    position: v.number(),
  })
    .index('by_ruleset_position', ['ruleset_id', 'position'])
    .index('by_faction', ['faction_id'])
    .index('by_ruleset_faction', ['ruleset_id', 'faction_id']),
  faq_references: defineTable(
    v.union(
      v.object({
        faq_item_id: v.id('faq_items'),
        question_created_at: v.string(),
        kind: faqReferenceTargets.faction.fields.kind,
        target_id: faqReferenceTargets.faction.fields.id,
      }),
      v.object({
        faq_item_id: v.id('faq_items'),
        question_created_at: v.string(),
        kind: faqReferenceTargets.asset.fields.kind,
        target_id: faqReferenceTargets.asset.fields.id,
      })
    )
  )
    .index('by_faq_item_id_and_target_id', ['faq_item_id', 'target_id'])
    .index('by_target_id_and_question_created_at', ['target_id', 'question_created_at']),
  faq_items: defineTable({
    ruleset_id: v.id('rulesets'),
    slug: v.string(),
    question: v.string(),
    /** Optional context under the question: the rules it cites, an example. Prose, so it may hold paragraphs; the question stays one line. */
    description: v.optional(v.string()),
    tags: v.optional(v.array(faqTagValidator)),
    asked_by: v.id('users'),
    created_at: v.string(),
    updated_at: v.string(),
    accepted_answer_id: v.union(v.id('faq_answers'), v.null()),
    accepted_at: v.optional(v.union(v.string(), v.null())),
  })
    .index('by_ruleset_created', ['ruleset_id', 'created_at'])
    .index('by_ruleset_slug', ['ruleset_id', 'slug'])
    .index('by_asked_by_created', ['asked_by', 'created_at']),
  faq_answers: defineTable({
    faq_item_id: v.id('faq_items'),
    answer: v.string(),
    answered_by: v.id('users'),
    created_at: v.string(),
  })
    .index('by_faq_item_created', ['faq_item_id', 'created_at'])
    .index('by_answered_by_created', ['answered_by', 'created_at'])
    .index('by_faq_item_answered_by', ['faq_item_id', 'answered_by']),
  /**
   * What a player told the developer from the feedback Panel in Play.
   * The words also become a public GitHub issue;
   * who sent them stays here, for admins only.
   */
  play_feedback: defineTable({
    kind: v.union(...FEEDBACK_KINDS.map((kind) => v.literal(kind))),
    text: v.string(),
    sent_by: v.id('users'),
    created_at: v.number(),
    /** The public issue, once GitHub confirmed it. */
    issue_url: v.optional(v.string()),
    /** The digest of the one-time claim the game Worker reads this message with. */
    issue_claim: v.optional(v.string()),
  })
    .index('by_created_at', ['created_at'])
    .index('by_sent_by', ['sent_by']),
  /**
   * A video someone posted: a link to YouTube or Twitch and what it is about (map #videos, 2026-12-30).
   * It shows as soon as it is posted;
   * `reviewed_at` is unset until an admin has looked.
   */
  videos: defineTable({
    source: videoSourceValidator,
    /** The video's id at its source, which is also how the site addresses it. */
    source_id: v.string(),
    title: v.string(),
    channel: v.string(),
    category: videoCategoryValidator,
    language: v.string(),
    /** The day it was recorded, `YYYY-MM-DD`, when the poster knew it. */
    recorded_on: v.optional(v.string()),
    minutes: v.optional(v.number()),
    summary: v.optional(v.string()),
    /** The video's picture on our own storage, once it has been copied from the source; until then the pages draw a plain frame. */
    thumbnail_url: v.optional(v.string()),
    rulesets: v.array(v.string()),
    factions: v.array(v.string()),
    posted_by: v.id('users'),
    created_at: v.number(),
    reviewed_at: v.optional(v.number()),
    /** How many viewers' flags an admin has not answered yet; above zero the page says so. */
    open_flags: v.number(),
    /** How many times an admin has answered this video's flags; a flag carries the round it was made in. */
    flag_round: v.optional(v.number()),
    /** Goes up each time this video's open flags change, so an admin's answer can say which flags it saw. */
    flag_version: v.optional(v.number()),
  })
    .index('by_source_id', ['source_id'])
    .index('by_category_created', ['category', 'created_at'])
    .index('by_reviewed_flags_created', ['reviewed_at', 'open_flags', 'created_at'])
    .index('by_open_flags', ['open_flags'])
    .index('by_posted_by_created', ['posted_by', 'created_at']),
  /** One viewer's flag on a video, kept until an admin answers it. */
  video_flags: defineTable({
    video_id: v.id('videos'),
    flagged_by: v.id('users'),
    reason: v.string(),
    created_at: v.number(),
    /** The video's round of flags this one belongs to: an admin's answer clears that round and leaves later ones alone. */
    round: v.number(),
  })
    .index('by_video_flagged_by', ['video_id', 'flagged_by'])
    .index('by_video_reason_round', ['video_id', 'reason', 'round'])
    .index('by_video_round', ['video_id', 'round'])
    .index('by_flagged_by', ['flagged_by']),
  /** A detail a viewer suggested for a video: it shows at once, marked, until an admin accepts or declines it. */
  video_suggestions: defineTable({
    video_id: v.id('videos'),
    kind: videoSuggestionKindValidator,
    value: v.string(),
    suggested_by: v.id('users'),
    created_at: v.number(),
  })
    .index('by_video_created', ['video_id', 'created_at'])
    .index('by_created', ['created_at'])
    .index('by_suggested_by', ['suggested_by']),
  /** One person who plays in a video of a game, which their profile then shows. */
  video_players: defineTable({
    video_id: v.id('videos'),
    user_id: v.id('users'),
    created_at: v.number(),
  })
    .index('by_video_user', ['video_id', 'user_id'])
    .index('by_user_created', ['user_id', 'created_at']),
  /**
   * Someone who streams or posts videos about Dune: a YouTube or Twitch channel to subscribe to.
   * It shows as soon as it is added;
   * `reviewed_at` is unset until an admin has looked.
   */
  video_channels: defineTable({
    /** The channel's address as one key, so it is listed once: see `channelKey`. */
    key: v.string(),
    source: videoSourceValidator,
    /** What follows the source's address, such as `@handle` or a Twitch name. */
    path: v.string(),
    name: v.string(),
    about: v.optional(v.string()),
    languages: v.array(v.string()),
    /** What it makes about Dune, most of it first. */
    makes: v.array(videoCategoryValidator),
    /** Most of what it posts is about the board game; only an admin says so. */
    dedicated: v.boolean(),
    /** The Dune Zone account of the person behind it. */
    user_id: v.optional(v.id('users')),
    /** The channel's own pictures at their source, and their copies on our own storage, which are all the page shows. */
    avatar_source: v.optional(v.string()),
    banner_source: v.optional(v.string()),
    avatar_url: v.optional(v.string()),
    banner_url: v.optional(v.string()),
    added_by: v.id('users'),
    created_at: v.number(),
    reviewed_at: v.optional(v.number()),
  })
    .index('by_key', ['key'])
    .index('by_created', ['created_at'])
    .index('by_reviewed_created', ['reviewed_at', 'created_at'])
    .index('by_user', ['user_id'])
    .index('by_added_by', ['added_by']),
});
