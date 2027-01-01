import type { Doc, TableNames } from '../_generated/dataModel';

type RebuildContract = {
  /** Tables that must hold no rows once the data stage has finished. */
  empty: readonly TableNames[];
  /** Tables the snapshot leaves out and the load then seeds from the published rows it kept, before the contract is checked. */
  seeded: readonly TableNames[];
  /** Tables that must hold rows; an empty one means the data never landed. */
  required: readonly TableNames[];
  /** Tables that must hold exactly one row, the snapshot's placeholder owner. */
  placeholderOnly: readonly TableNames[];
};

/**
 * What a deployment must hold once its data stage has loaded the anonymised, published-only snapshot (#1559), which `provisioningChecks:assertRebuildContract` checks.
 * Cloud dev and `app:dev --local --data=snapshot` load that snapshot, and nothing outside production loads a raw export.
 *
 * The snapshot leaves the `empty` and `seeded` tables out, and `import --replace-all` empties every table the file leaves out.
 * The load then seeds each `seeded` table from published rows alone: every live Rulebook gets a draft holding its current Edition as the public reader shows it, so its editor opens.
 * Of `users` and `profiles` it carries only the placeholder owner, which owns every kept row.
 * The snapshot policy in scripts/lib/snapshot-policy.ts drops exactly the tables on the `empty`, `seeded` and `placeholderOnly` lists, and typecheck holds them to each other.
 *
 * `satisfies` turns a table rename into a compile error, so the check never probes a table name the schema no longer has, which would always read as empty.
 */
export const SNAPSHOT_REBUILD_CONTRACT = {
  empty: [
    'content_import_receipts',
    'rulebook_edition_illustrations',
    'authAccounts',
    'authSessions',
    'authRefreshTokens',
    'authVerificationCodes',
    'authVerifiers',
    'authRateLimits',
    'play_game_entries',
    'play_games',
    'play_game_discord_channels',
    'play_discord_cooldown',
    'play_discord_route_buckets',
    'play_discord_rate_limits',
    'play_discord_settings',
    'play_game_slug_reservations',
    'play_game_slug_cursors',
    'play_game_accounts',
    'play_account_deletions',
    'play_session_cutoffs',
    'play_feedback',
    'user_image_ingest_tokens',
    'account_connections',
    'steam_openid_nonces',
    'steam_profile_lookups',
    'linked_account_profiles',
    'account_merge_operations',
    'account_deletion_operations',
    'account_deletion_items',
    'group_members',
    'faq_answers',
    'videos',
    'video_flags',
    'video_suggestions',
    'video_players',
    'video_channels',
    'publication_jobs',
    'publication_job_listings',
    'publication_assets',
    'admin_settings',
    'counters',
    'former_slugs',
    'migration_runs',
    'catalogue_entries',
    'profile_standings',
    'group_standings',
  ],
  seeded: ['rulebook_drafts'],
  required: ['factions'],
  placeholderOnly: ['users', 'profiles'],
} as const satisfies RebuildContract;

/** Whether a `users` row says who someone is; the snapshot's placeholder owner carries no email, phone, name or image. */
export function identifiesSomeone(user: Doc<'users'>) {
  return [user.email, user.phone, user.name, user.image].some((value) => value !== undefined);
}
