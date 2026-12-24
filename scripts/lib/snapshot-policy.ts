import type { WithoutSystemFields } from 'convex/server';
import type { GenericId } from 'convex/values';
import { z } from 'zod';

import type { components } from '../../convex/_generated/api';
import type { Doc, Id, TableNames } from '../../convex/_generated/dataModel';
import type { SNAPSHOT_REBUILD_CONTRACT } from '../../convex/lib/provisioningContract';
import { rulebookEditionContentsV1Schema } from '../../src/shared/rulebooks/contents';
import { readerContents } from '../../src/shared/rulebooks/readerContents';

/**
 * What the anonymised snapshot keeps of each Convex table (#1559).
 *
 * The snapshot holds published content only, as Norbert ruled on #1310.
 * Every table is either dropped or kept, and a kept table names a rule for each of its fields and says which rows count as published.
 * The types below make each gap a compile error: a new table, or a new field on a kept table, fails typecheck until it is classified here.
 */

type SystemField = '_id' | '_creationTime';

type IsAny<Value> = 0 extends 1 & Value ? true : false;

type ReferencedTable<Value> = Value extends GenericId<infer Table> ? Table : never;

type IsOptional<Row, Field extends keyof Row> = object extends Pick<Row, Field> ? true : false;

type ReferenceRule<Value> = [ReferencedTable<Value>] extends [never]
  ? never
  :
      | { parent: ReferencedTable<Value> | readonly ReferencedTable<Value>[] }
      | (null extends Value ? { orNull: ReferencedTable<Value> } : never)
      | ('users' extends ReferencedTable<Value> ? 'owner' : never);

/**
 * Rewrites a stored value into the published data the snapshot may keep.
 * It throws on a value it cannot read, and the run then stops.
 */
type Projection<Value = unknown> = { project: (value: unknown) => Value };

/**
 * The rule for one field of a kept row.
 *
 * - `keep` copies the value unchanged.
 * - `drop` leaves the field out, which only an optional field allows, so the row still matches the schema.
 * - `owner` replaces a user reference with the placeholder owner, because no `users` row leaves production.
 * - `parent` keeps the row only when the row it points at is kept too, and drops a row that has no such reference.
 * - `orNull` sets a nullable reference to null when the row it points at is not kept.
 * - `current-edition-settings` replaces saved draft settings with the current published Edition's settings.
 * - `project` removes source data while preserving the stored field's shape.
 *
 * The reference rules name the table the field's validator points at, so a rule aimed at the wrong table does not compile.
 */
type FieldRule<Row, Field extends keyof Row> =
  IsAny<Row[Field]> extends true
    ? 'keep' | Projection
    :
        | 'keep'
        | Projection<Row[Field]>
        | (IsOptional<Row, Field> extends true ? 'drop' : never)
        | ReferenceRule<Row[Field]>
        | (Row extends Doc<'rulebooks'> ? (Field extends 'settings' ? 'current-edition-settings' : never) : never);

/** A stored row as the export has it: the schema's field names, with values not yet checked. */
type StoredRow<Table extends TableNames> = { readonly [Field in keyof Doc<Table>]?: unknown };

type PublicationStateField = 'is_deleted' | 'account_state' | 'status';

/**
 * Which rows are published.
 * A table with a publication state must say how to read it, so `all` is only offered to tables without one.
 * A predicate compares values strictly, so a row whose state is missing or malformed is dropped.
 */
type RowRule<Table extends TableNames> =
  | ((row: StoredRow<Table>) => boolean)
  | ([Extract<keyof Doc<Table>, PublicationStateField>] extends [never] ? 'all' : never);

type KeptTable<Table extends TableNames> = {
  fields: { [Field in Exclude<keyof Doc<Table>, SystemField>]-?: FieldRule<Doc<Table>, Field> };
  rows: RowRule<Table>;
};

type DroppedTable = { drop: string };

/**
 * The tables the snapshot rebuild contract checks after a snapshot load: empty, seeded by the load from published rows, or holding the placeholder owner's one row.
 * A table on any of those lists must be dropped here, and a table dropped here must be on one of them.
 * So a table dropped here but left off the contract, or kept here but listed there, fails typecheck.
 */
type DroppedBySnapshot =
  | (typeof SNAPSHOT_REBUILD_CONTRACT.empty)[number]
  | (typeof SNAPSHOT_REBUILD_CONTRACT.seeded)[number]
  | (typeof SNAPSHOT_REBUILD_CONTRACT.placeholderOnly)[number];

type TablePolicy<Table extends TableNames> = Table extends DroppedBySnapshot ? DroppedTable : KeptTable<Table>;

const notDeleted = (row: { readonly is_deleted?: unknown }) => row.is_deleted === false;

/**
 * Edition Contents as the public reader returns them.
 * A cover keeps its rehosted image, and the source URL the author pasted, which can be a signed link, stays in production.
 */
const readerEditionContents: Projection = {
  project: (value) => readerContents(rulebookEditionContentsV1Schema.parse(value)),
};

const rulesetCoverSchema = z
  .object({
    url: z.string(),
    thumb_url: z.string(),
    source_url: z.string(),
    width: z.number(),
    height: z.number(),
  })
  .nullable();

/** Keep the rehosted image and use it as dev's source, since the original can carry credentials. */
const publishedRulesetCover: Projection<Doc<'rulesets'>['cover']> = {
  project: (value) => {
    const cover = rulesetCoverSchema.parse(value);
    return cover === null ? null : { ...cover, source_url: cover.url };
  },
};

export const snapshotPolicy = {
  content_import_receipts: { drop: 'deployment-specific import receipts and author identities' },
  board_readiness: {
    fields: {
      asset_id: { parent: 'assets' },
      usable: 'keep',
      name: 'keep',
      slug: 'keep',
      owner_id: 'owner',
      group_id: { orNull: 'groups' },
      created_at: 'keep',
      updated_at: 'keep',
      is_deleted: 'keep',
      asset_creation_time: 'keep',
      /* Publication records stay in production, so their tokens do too. */
      publication_token: 'drop',
      skin_fingerprint: 'keep',
      /* The skin images a pending board waits for are publications too, which a snapshot does not carry. */
      skins_pending: 'drop',
    },
    /* A deleted board's row is left out with its board. */
    rows: notDeleted,
  },
  faction_cards: {
    fields: {
      faction_id: { parent: 'factions' },
      owner_id: 'owner',
      group_id: { orNull: 'groups' },
      slug: 'keep',
      created_at: 'keep',
      updated_at: 'keep',
      is_deleted: 'keep',
      faction_creation_time: 'keep',
      projection: 'keep',
      data: 'keep',
      /* Publication records stay in production, so their tokens do too. */
      picture_tokens: 'drop',
    },
    rows: notDeleted,
  },
  authAccounts: { drop: 'sign-in accounts' },
  authSessions: { drop: 'sign-in sessions' },
  authRefreshTokens: { drop: 'sign-in tokens' },
  authVerificationCodes: { drop: 'sign-in codes' },
  authVerifiers: { drop: 'sign-in verifiers' },
  authRateLimits: { drop: 'sign-in rate limits' },
  users: { drop: 'accounts carry email, and the placeholder owner stands in for every user' },
  /**
   * A profile belongs to an account, and production holds every profile to an existing user, which the snapshot leaves out.
   * The placeholder owner's profile stands in, and it owns every kept row anyway.
   */
  profiles: { drop: "profiles belong to accounts, and the placeholder owner's profile stands in for every one" },
  play_game_slug_reservations: { drop: 'Game addresses are private Play directory data' },
  play_game_slug_cursors: { drop: 'Game address allocation is private Play directory data' },
  play_game_entries: { drop: 'private game entry fields include signing credentials' },
  play_games: { drop: 'Play games carry provisioning secrets and are not published content' },
  play_game_discord_channels: { drop: 'Game voice room provisioning is not published content' },
  play_discord_cooldown: { drop: 'Deployment-specific Discord retry deadline' },
  play_discord_route_buckets: { drop: 'Discord route aliases are learned by each deployment' },
  play_discord_rate_limits: { drop: 'Deployment-specific Discord bucket retry deadlines' },
  play_discord_settings: { drop: 'Deployment-specific Discord switch' },
  play_game_accounts: { drop: 'Play account links' },
  play_account_deletions: { drop: 'Play account deletions' },
  play_session_cutoffs: { drop: 'Play session cutoffs' },
  user_image_ingest_tokens: { drop: 'image ingest credentials' },
  account_connections: { drop: 'sign-in connection credentials' },
  steam_openid_nonces: { drop: 'spent Steam sign-in assertions' },
  steam_profile_lookups: { drop: 'Steam login profile lookup outcomes' },
  linked_account_profiles: { drop: 'names and pictures reported by sign-in providers' },
  account_merge_operations: { drop: 'account merge audit records' },
  account_deletion_operations: { drop: 'account deletions' },
  account_deletion_items: { drop: 'account deletions' },
  group_members: { drop: 'excluded by the ruling on #1310' },
  faq_answers: { drop: 'excluded by the ruling on #1310' },
  rulebook_edition_illustrations: { drop: 'derived from Edition Contents, which the snapshot projects' },
  rulebook_drafts: { drop: 'unpublished drafts; the load seeds each live Rulebook a draft from its current Edition' },
  publication_jobs: { drop: 'work claims that must never run outside production' },
  publication_job_listings: { drop: 'derived publication queue metadata' },
  leader_skill_stock_sets: { drop: 'GF9 stock installation identity, which belongs only to its original deployment' },
  publication_assets: { drop: 'publication records, which must never be acted on outside production' },
  admin_settings: { drop: 'operational settings, not content' },
  counters: { drop: 'slug counters, which the allocators rebuild' },
  former_slugs: { drop: 'addresses renames left behind, which only old production links need' },
  migration_runs: { drop: 'migration status, which the local migration guard writes again' },
  catalogue_entries: {
    drop: 'catalogue read models, which the replayed catalogue backfill rebuilds from the kept rows',
  },
  profile_standings: { drop: 'leaderboard read models, which the replayed standings backfill rebuilds' },
  group_standings: { drop: 'Groups list read models, which the replayed standings backfill rebuilds' },
  discovery_presets: {
    fields: { key: 'keep', label: 'keep', front: 'keep', back: 'keep', revision: 'keep', updated_at: 'keep' },
    rows: 'all',
  },
  background_presets: {
    fields: { key: 'keep', name: 'keep', value: 'keep', revision: 'keep', updated_at: 'keep' },
    rows: 'all',
  },
  background_uses: { fields: { key: 'keep', subject: { parent: ['assets', 'factions'] }, kind: 'keep' }, rows: 'all' },
  card_front_presets: {
    fields: { key: 'keep', style: 'keep', revision: 'keep', updated_at: 'keep' },
    rows: 'all',
  },
  cardback_presets: {
    fields: { key: 'keep', cardback: 'keep', revision: 'keep', updated_at: 'keep' },
    rows: 'all',
  },
  groups: {
    fields: { name: 'keep', slug: 'keep', created_at: 'keep', created_by: 'owner', is_deleted: 'keep' },
    rows: notDeleted,
  },
  factions: {
    fields: {
      owner_id: 'owner',
      data: 'keep',
      slug: 'keep',
      created_at: 'keep',
      updated_at: 'keep',
      is_deleted: 'keep',
      group_id: { orNull: 'groups' },
      family_id: 'keep',
      variant_name: 'keep',
      variant_slug: 'keep',
      /* A parent may be a deleted variant the snapshot leaves out; `data` is the full resolved copy, so the variant reads the same as a root. */
      parent_id: 'drop',
      inherited: 'drop',
      revision: 'keep',
      problems: 'keep',
    },
    rows: notDeleted,
  },
  faction_families: {
    fields: {
      slug: 'keep',
      data: 'keep',
      owner_id: 'owner',
      group_id: { orNull: 'groups' },
      default_variant_id: { parent: 'factions' },
      is_open: 'keep',
      /* It may name deleted variants the snapshot leaves out; listings pass over any id that is not a variant of the faction. */
      variant_order: 'keep',
      is_deleted: 'keep',
      /* Only a deleted Faction is merged into another, and the snapshot keeps no deleted Faction. */
      merged_into: 'drop',
      created_at: 'keep',
      updated_at: 'keep',
    },
    rows: notDeleted,
  },
  assets: {
    fields: {
      owner_id: 'owner',
      type: 'keep',
      data: 'keep',
      slug: 'keep',
      created_at: 'keep',
      updated_at: 'keep',
      is_deleted: 'keep',
      group_id: { orNull: 'groups' },
    },
    rows: notDeleted,
  },
  asset_relations: {
    fields: {
      from_asset_id: { parent: 'assets' },
      to_asset_id: { parent: 'assets' },
      kind: 'keep',
      count: 'keep',
    },
    rows: 'all',
  },
  rulesets: {
    fields: {
      name: 'keep',
      slug: 'keep',
      about: 'keep',
      created_at: 'keep',
      updated_at: 'keep',
      owner_id: 'owner',
      group_id: { orNull: 'groups' },
      is_deleted: 'keep',
      cover: publishedRulesetCover,
      battle_dialing: 'keep',
    },
    rows: notDeleted,
  },
  ruleset_asset_slots: {
    fields: { ruleset_id: { parent: 'rulesets' }, asset_id: { parent: 'assets' }, slot: 'keep' },
    rows: 'all',
  },
  ruleset_factions: {
    fields: { ruleset_id: { parent: 'rulesets' }, faction_id: { parent: 'factions' }, position: 'keep' },
    rows: 'all',
  },
  rulebooks: {
    fields: {
      ruleset_id: { parent: 'rulesets' },
      settings: 'current-edition-settings',
      name: 'keep',
      name_key: 'keep',
      slug: 'keep',
      sort_order: 'keep',
      current_edition_number: 'keep',
      created_by: 'owner',
      created_at: 'keep',
      updated_at: 'keep',
      is_deleted: 'keep',
      deleted_at: 'keep',
    },
    rows: notDeleted,
  },
  /** Editions are the published form of a Rulebook, and the public reader shows every one of them. */
  rulebook_editions: {
    fields: {
      rulebook_id: { parent: 'rulebooks' },
      settings: 'keep',
      edition_number: 'keep',
      illustrations_indexed: 'drop',
      /* The snapshot projects Contents for the public reader, so a hash of the stored Contents would not match; the load's backfill rewrites it. */
      contents_hash: 'drop',
      authored_hash: 'drop',
      created_by: 'owner',
      created_at: 'keep',
    },
    rows: 'all',
  },
  rulebook_edition_contents: {
    fields: { edition_id: { parent: 'rulebook_editions' }, contents: readerEditionContents },
    rows: 'all',
  },
  rulebook_edition_artifacts: {
    fields: {
      rulebook_id: { parent: 'rulebooks' },
      edition_id: { parent: 'rulebook_editions' },
      edition_number: 'keep',
      kind: 'keep',
      status: 'keep',
      path: 'keep',
      failure_reason: 'keep',
      created_at: 'keep',
      updated_at: 'keep',
    },
    rows: (row) => row.status === 'ready',
  },
  faq_references: {
    fields: {
      faq_item_id: { parent: 'faq_items' },
      question_created_at: 'keep',
      kind: 'keep',
      target_id: { parent: ['factions', 'assets'] },
    },
    rows: 'all',
  },
  /** Questions are public on their ruleset's FAQ, and their answers are dropped, so no answer is ever accepted. */
  faq_items: {
    fields: {
      ruleset_id: { parent: 'rulesets' },
      slug: 'keep',
      question: 'keep',
      description: 'keep',
      tags: 'keep',
      asked_by: 'owner',
      created_at: 'keep',
      updated_at: 'keep',
      accepted_answer_id: { orNull: 'faq_answers' },
      accepted_at: 'drop',
    },
    rows: 'all',
  },
} satisfies { [Table in TableNames]: TablePolicy<Table> };

/**
 * Tables production still holds that `convex/schema.ts` no longer declares, each dropped by name.
 * Convex keeps a table after it leaves the schema, so the export carries it.
 * A key that is also a schema table fails typecheck, so a table that comes back must be classified in the policy above.
 * #1576 tracks deleting these tables from production.
 */
export const retiredTables = {
  /* Left the schema in 2304c35e5e9, after `asset_claim_snapshots_retire_v1` deleted its rows. */
  asset_claim_snapshots: 'retired asset publisher bookkeeping, not content',
  /* Left the schema in 2304c35e5e9, after `asset_publisher_state_retire_v1` deleted its rows. */
  asset_publisher_state: 'retired asset publisher bookkeeping, not content',
  /* The last four left the schema in c99f69fa75e, after the `publication_delete_legacy_*_v1` migrations deleted their rows. */
  asset_targets: 'retired asset publisher bookkeeping, not content',
  asset_type_configs: 'retired asset publisher bookkeeping, not content',
  asset_rollouts: 'retired asset publisher bookkeeping, not content',
  asset_rollout_items: 'retired asset publisher bookkeeping, not content',
  /* The last two left the schema with the ticket admission path; Play has no games to keep, so their rows are not content. */
  play_tickets: 'retired Play admission tickets',
  play_auth_registrations: 'retired Play sign-in registrations',
  /* Left the schema after `nexus_link_moves_clear_v1` (#2971) deleted its rows, the undo records of the Nexus link move. */
  nexus_link_moves: 'the undo record of a one-off production migration',
  /* Left the schema in f0cf05e83, which kept its rows in production: private game notification delivery state. */
  play_game_discord_nudges: 'retired private game notification delivery state',
  /* Left the schema with the homepage demo table (#3121), after `homepage_tickets_delete_v1` deleted its rows; the empty table stays in production until #1576. */
  homepage_tickets: 'retired homepage admission tickets',
} satisfies Record<string, string> & { [Table in TableNames]?: never };

/**
 * Convex components the app installs in `convex/convex.config.ts`, each dropped by name with its reason.
 * Codegen writes the same names into `components` in `convex/_generated/api.d.ts`, so a component added or removed there fails typecheck until it is classified here.
 */
export const installedComponents = {
  migrations: 'migration progress, which belongs to the deployment that ran it',
  rateLimiter: 'rate limits keyed by user',
  statistics: 'derived counts and the ids they count, which the loaders rebuild',
  profileDiscovery: 'a derived index, which the loaders rebuild',
  profileActivity: 'derived counts per user and the ids they count, which the loaders rebuild',
  catalogueOrder: 'derived catalogue order, which the catalogue backfill rebuilds',
  publicationQueue: 'derived publication queue order and counts',
} satisfies { [Name in keyof typeof components]: string };

/**
 * Components production still holds after the app stopped installing them, each dropped by name.
 * Convex keeps an unmounted component's data until the component is deleted in the dashboard, and the export carries it.
 * A key that is also an installed component fails typecheck.
 * #1576 tracks deleting these components from production.
 */
export const retiredComponents = {
  /* Unmounted in 41c443122f2 (#176). */
  homepageCommunity: 'the retired homepage aggregate: derived counts and the ids they count',
} satisfies Record<string, string> & { [Name in keyof typeof components]?: never };

/**
 * The one owner every kept user reference points at, and the snapshot's only account and profile.
 * A local load hands its factions and groups to local user A, as #1539 does, and cloud dev leaves everything with it.
 * It carries no email and no sign-in account, so nobody can sign in as it.
 */
export const placeholderOwner = {
  creationTime: Date.UTC(2024, 0, 1),
  user: (): WithoutSystemFields<Doc<'users'>> => ({ account_state: 'active' }),
  profile: (userId: Id<'users'>): WithoutSystemFields<Doc<'profiles'>> => ({
    user_id: userId,
    username: 'Snapshot owner',
    account_state: 'active',
    slug: 'snapshot-owner',
    created_at: '2024-01-01T00:00:00.000Z',
    updated_at: '2024-01-01T00:00:00.000Z',
  }),
};
