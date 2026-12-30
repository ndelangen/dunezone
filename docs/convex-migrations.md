# Convex migrations runbook

Required process for all breaking Convex schema and data migrations in this repo.

## When this runbook is required

Use this process when a change can invalidate existing production documents, including:

- adding a required field to an existing table;
- changing a field type or shape;
- renaming or removing a persisted field; or
- moving data between tables.

## Required rollout: widen -> migrate -> verify -> narrow

1. **Widen**
   Deploy schema and code that accept both legacy and new shapes.

2. **Compatibility window**
   New writes emit the new shape. Reads tolerate both shapes. Do not narrow here.

3. **Migrate**
   Run bounded, idempotent backfill or retirement work in production.

4. **Verify**
   Prove that no unmigrated rows remain and that the new invariants hold.

5. **Narrow**
   Remove legacy schema branches, compatibility reads, and temporary migration entrypoints in a
   later release.

## Production policy

- Administrative production data writes require an explicit user request for the operation and the
  user's confirmation of the proposed action and scope. This applies to migrations, stock content
  creation, and repairs. General feature delivery requests do not authorize administrative writes.
  See [Production data writes](../AGENTS.md#production-data-writes).
- Before executing a production migration, present the production target, affected records and
  fields, any ownership or identity used, why the migration is necessary, committed code, local
  verification, and a recovery plan. An earlier request and confirmation remain valid within their
  stated scope, including when the deployment workflow runs the approved migration.
- Migration code is committed and deployed with app code.
- Production deploy automatically runs required widen migrations.
- Deployment entrypoints are internal functions invoked by the Convex CLI with its deploy key.
- The browser dashboard returns migration data after proving the viewer is an active administrator.
- Browser-triggered snapshot sync requires an administrator; deployment uses its internal twin.
- A narrowing deploy is blocked until verification reports zero remaining legacy state.

## Guard manifest contract

Source of truth: [`convex/migration-guards.json`](../convex/migration-guards.json)

```json
{
  "entries": [
    { "id": "groups_slug_v1", "phase": "widen", "requires": [] },
    { "id": "groups_slug_narrow", "phase": "narrow", "requires": ["groups_slug_v1"] }
  ]
}
```

Rules:

- `id`: unique migration or narrow guard identifier
- `phase`:
  - `widen`: auto-started in deploy
  - `narrow`: schema-narrow checkpoint added with the later release that performs the narrowing
- `requires`: widen migration ids that must be `success + isDone=true` before narrow is allowed

## Automated production flow

The `play_game_names_narrow` checkpoint follows the approved disposable-game cleanup instead of a
backfill. A read-only production check found zero game records before contraction, and every
deployed creation path, including the retained `createGame` mutation, supplies both `name` and
`slug`. Its prerequisite list is empty because no migration was needed. Convex validates any
records present at deployment before activating the required schema, then rejects writes that
omit either field. The release records the before-and-after invariant checks on
[the contraction ticket](https://github.com/ndelangen/dunezone/issues/1941).

1. Before changing the deployed schema, the deploy workflow runs
   `bun run migrations:narrow-check` against the currently deployed migration entrypoints.
2. Deploy widen- or narrow-compatible Convex code: `bun run convex:deploy`.
3. Deploy workflow runs `bun run migrations:deploy`.
4. That command starts every listed widen migration, polls all of them to readiness, and syncs status snapshots.
5. Deploy fails if any narrow prerequisite or required migration is incomplete, failed, or times out.

## Strict branch and integration startup

Use `bun run app:dev --local --data=snapshot` to validate a branch against its own production-shaped
database. The command creates a separate Convex stack per launch, pushes the checked-out schema and
functions, imports the anonymised snapshot, seeds a draft for each Rulebook from its current Edition,
checks the snapshot rebuild contract, and runs the required migration guards before starting the app. Plain `bun run app:dev --local` starts from
fixture data, which shows nothing about how a migration treats production rows. The snapshot holds
published rows only, so it cannot show how a migration treats users, drafts, FAQ answers, group
memberships or deleted rows. For those, reason from the schema and the migration's tests. A local
watcher pushes later function and schema edits to that stack without changing `.env.local`. Restart
after changing a migration module or the guard manifest. This creates a fresh disposable database
and reruns `dev-strict`. See
[`Disposable local app development`](./README.md#disposable-local-app-development) for what the
snapshot holds, where it comes from and when the download is deleted.

The snapshot carries no migration state, so every load replays every widen migration in the
manifest over rows production has already migrated. That holds for local loads and for the cloud
dev rebuild alike. Each listed migration therefore has to be safe to replay. A verify reads the
shapes it accepts from the current schema. A list written into the verify goes stale when the
schema gains a member, which is how the preset cardback stopped the dev rebuild after #1573, and
with it every later migration in the series, the aggregate rebuilds among them. Once production
has run a backfill whose second pass would change a row, such as one that multiplies a stored
value, its body becomes a no-op and its id stays. The same holds once a narrow removes the legacy
field a move read from, while its verifier keeps the check that still means something.

A one-off migration may be removed, with its tests, its manifest entry and the narrow entries that
only require it, once production has recorded it as succeeded and done, the weekly snapshot was
cut after that, and no remaining narrow entry requires it. A snapshot file cut before a pruned
migration ran can hold rows the current schema refuses; load a newer one. Production keeps the
component's states and the `migration_runs` rows for pruned ids as history, and `/admin/migrations`
shows only the ids the code still lists. Never reuse a pruned id: production keys the component's
state by module and function name and `migration_runs` by the bare id, so a re-added id in the same
module would never run in production, and one in another module would share its history.
The migrations that rebuild derived tables (statistics, catalogue entries, profile discovery and
activity, faction cards, board readiness, the publication queue) stay, because every load needs
them: the snapshot leaves most of those tables out, and the faction cards and board readiness rows
it keeps may predate the current projection. The 4 November 2026 cleanup removed 38 such one-offs and the 5 November one 12 more. The 10 November one removed the emblem, Arrakis and queue-order families (29 ids and 3 narrow entries), the 16 November one the Nexus link move family (3 ids), the 23 November one the one-off duplicate faction merge (1 id), the 6 December one the enhance token retirement family (4 ids) and the October profile backfill with its narrow entry, and the 27 December one the ruleset cover, profile avatar and homepage retirement families with their narrow entries, the board listing no-op and the Play entry backfill (6 ids and 3 narrow entries; `board_readiness_listing_narrow` stays, requiring only `board_readiness_v1`). The 28 December one removed the Harkonnen Treachery family (`harkonnen_treachery_count_v1`, `harkonnen_hand_limit_v1`) and its module, `convex/factionTreacheryMigrations.ts`, after the anonymised snapshot export of 28 December 14:15 UTC (run 52312974066) followed the 27 December release that ran them. `rulebook_edition_artifacts_v1` stays as a rebuild: the snapshot keeps only ready artifact rows, so each load re-creates the others through it. `convex/migrations.snapshotReplay.test.ts` replays the manifest
over rows in their migrated shape, with a row for every deck cardback mode and every token back
mode. Those rows are keyed by mode, so a mode added to either union fails
typecheck until the test has a row that wears it.

- `bun run convex:dev` runs `bun run migrations:dev-strict` before starting the configured Convex
  deployment's watcher. It is reserved for deliberate integration work because a feature branch can
  replace the shared cloud dev functions and schema.
- `dev-strict`:
  - reads `convex/migration-guards.json`
  - starts required migrations for the local deployment
  - polls `migrations:assertReadyForNarrow`
  - syncs `migration_runs`
  - exits non-zero on timeout or failure

### Failure modes and diagnostics

- timeout before required work completed;
- auth or deployment mismatch; or
- manifest mismatch between code and requested ids.

On failure, the command prints the required ids, latest statuses, and the exact retry command.

## PR and release checklist

- [ ] Widen phase implemented and deployed first
- [ ] Compatibility reads and writes cover the migration window
- [ ] Backfill or retirement work is bounded and idempotent
- [ ] Each listed migration replays cleanly over migrated rows, because every snapshot load reruns
      the whole manifest
- [ ] Verification exists and proves the target invariants
- [ ] Narrow phase is separate and waits for verified completion
- [ ] Temporary fallback and migration code has a later cleanup plan

## Commands

```bash
# Deploy widen or narrow-compatible Convex code
bun run convex:deploy

# Start or resume required manifest migrations and wait for readiness
bun run scripts/migration-guards.ts deploy 2700000 5000 --prod

# Check narrow prerequisites only
bun run scripts/migration-guards.ts narrow-check --prod

# Strict startup preflight for the selected deployment
bun run scripts/migration-guards.ts dev-strict 300000 2000

# Alias of migrations:dev-strict, for manual local catch-up.
# (convex:dev runs `migrations:dev-strict && convex dev` — it does not call this alias.)
bun run migrations:run-local-required

# Static guard. PR CI runs it only when the diff narrows a slug field, and it then fails unless
# the manifest holds a narrow entry whose required migration ids all exist.
bun run migrations:static-check
```

## Templates and references

- Migrations live in [`convex/migrations.ts`](../convex/migrations.ts),
  [`convex/catalogueMigrations.ts`](../convex/catalogueMigrations.ts) for newer catalogue backfills and
  [`convex/publicationMigrations.ts`](../convex/publicationMigrations.ts) for the publication queue listings.
  A migration's module path is part of its identity in the component, so moving one runs it again
  in production; each stays in the module it was born in.
  A new module for a one-off family (the November 2026 emblem rename, Arrakis move and Nexus link move each
  had one) is deleted once all its ids are pruned.
  All share the one migrations component and `MIGRATION_IDS`, which spreads each module's own ID map, so the
  guard script runs them alike. The `migrations:run` runner only prefixes `migrations:`, so name a migration in
  another module in full by hand, e.g. `{"fn":"catalogueMigrations:catalogue_entries_rulesets_v1"}`.
- Convex template scaffold: [`convex/migrationsTemplate.ts`](../convex/migrationsTemplate.ts)
- Team migration skill:
  [`.agents/skills/convex-migration-helper/SKILL.md`](../.agents/skills/convex-migration-helper/SKILL.md)

## Shared card-back presets

Issue #1230 adds `cardback_presets` and the explicit deck back `{ mode: 'preset', key }`.
The four keys are `treachery`, `spice`, `traitor` and `alliance`. Existing custom,
reference and legacy untagged backs remain readable and writable. No migration infers
a relationship from artwork. An author selects a shared preset explicitly when editing a deck.

The isolated production snapshot inspected on 21 September 2026 contained three live decks,
all with custom backs. Those definitions, deck identifiers and slugs stay unchanged.
A snapshot launch includes the new table through the usual snapshot import; relaunching discards
local Administrator edits along with the rest of the local data.

Activating renderer revision 1 seeds only missing preset definitions and queues their
publications through the existing regeneration scan. Repeating activation preserves saved
Administrator edits. A failed replacement leaves the previous publication and cache token
usable. Each successful replacement changes the shared URL's cache token; linked decks
resolve that publication without rewriting or republishing every deck.

The Administrator editor is `/admin/presets`. Published images use
`/published/cardback-presets/<key>/cardback.jpg`. Play's faction capture reads the published
Traitor and Alliance backs through the catalogue; existing retained game definitions are
not rewritten. Missing fronts still block complete faction readiness.

Rollback must retain the additive schema and preset-aware readers once any deck has saved
a preset link. Reverting to a reader that only understands custom and reference backs is
unsafe. Stop further edits or publication pickup while repairing the release, keep the last
usable publications, and deploy the fix forward. No production data repair or automatic
conversion of linked decks into custom compositions is part of this release.

## Renaming a key every runtime reads (the emblem rename)

Production deploys Convex and runs its migrations 15 to 40 minutes before the game Worker and the
app and publisher Worker. A rename of a key or path that Convex answers with therefore reaches
Workers and open tabs one release behind, whose decoders are strict. The emblem rename
(`logo` to `emblem`, `/vector/logo/` to `/vector/emblem/`, November 2026) shipped in two releases:

1. **Reader first** (PR #2653). Every Convex client seam (the browser and server clients in
   `src/app/db/core`, the game Worker's HTTP client, the publisher's executor client and the
   capture page) read answers under the next names back to the current ones, and the publisher
   Worker served `/vector/emblem/*` from `/vector/logo/`. No data changed.
2. **Rename and migrate.** Code, UI and artwork move to the new names; `emblemMigrations.ts` (since pruned)
   rewrites every stored row, `faction_cards_v2` (also pruned) rebuilds the cards under
   `FACTION_CARD_PROJECTION` 2, and the verify migrations fail the deploy while any row still holds
   an old name. The reader from step 1 is removed in the same release.

What stays after the rename is the publisher Worker's `/vector/logo/*` route, which answers with the
renamed file and never redirects (an SVG `<use>` does not follow one). Published rulebook HTML names
it and can never be rewritten, so the route is permanent. Every decoder takes the new names only.

Narrowing later: once every verify migration has succeeded in production, the migration bodies
may become no-ops with their ids kept (snapshot replay), and the readers over rows the migration
rewrote can go back to the exact schemas. `CanonicalFactionStoredObject` (Convex reads) and the save schema
(`FactionWriteSchema`) went exact on 4 November 2026, so a tab older than the rename can no longer
save a faction. Faction imports (raw JSON and content packages) went exact on 5 November 2026, so a
faction file exported before the renames no longer imports. The emblem migrations were pruned after
the 9 November 2026 snapshot, and every remaining reader of the old names went with them: capture
jobs, Edition and draft Contents, asset writes and imports, rulebook files exported before the
rename, and game captures (games started before 4 November 2026 may stop opening). The
`discovery_presets` and `cardback_presets` validators, which list every stock artwork path, are
widened to `v.any()` for the artwork fields in the rename release, because a strict validator
refuses the deploy while rows still name `/vector/logo/`. They were narrowed back in the next
release, after both verify migrations succeeded in production, behind the
`emblem_rename_presets_narrow` guard entry (pruned with the rename on 10 November 2026). A snapshot cut before 9 November 2026 cannot load, since no
migration remains to rewrite its old names; load `--data=fixture` or a newer `--snapshot-file`.

Since the `faction_family_narrow` release (#2933), every faction row must name its Faction and its variant
(`family_id`, `variant_name`, `variant_slug`). A snapshot cut before Faction families reached production
cannot load either, because the schema refuses its faction rows before `faction_families_v1` can run.

The deploy runs every widen id in alphabetical order (`deploySet` in
`scripts/migration-guards.ts`); `requires` on a widen entry does not order anything. Name a
verify migration so it sorts after the migrations it checks.

## Retiring the legacy ruleset cover (`image_cover`)

Until December 2026 a ruleset's cover was dual-written: the rehost stored `cover` and copied its
delivery URL into the legacy `rulesets.image_cover` string, so bundles from before the rehost
kept rendering. A read-only production check on 6 December 2026 found 11 rulesets and no row
whose `image_cover` was a string while `cover` was missing or null, so every cover lives in
`cover` and nothing depends on the legacy channel's data. The retirement ships in two releases:

1. **Widen and migrate.** `image_cover` becomes optional in the schema and nothing reads or
   writes it: readers use `cover` only, the rehost no longer dual-writes, and the ingest ledger's
   pinned `expected_echo` is compared with `cover.url`. The legacy backfill entrypoints
   (`rulesetCovers.listLegacyCovers`, `backfillLegacyCovers`) are gone. The widen migration
   `ruleset_image_cover_unset_v1` unsets the field on every row and writes nothing to a row
   without it, so snapshot replays stay no-ops; the anonymiser drops the field, so a snapshot
   carries rulesets with or without it. `api.rulesets.update` takes `cover: null` to clear a
   cover, and both `create` and `update` still accept the deprecated optional `image_cover`
   with its old meaning (`null` clears, an echo of `cover.url` changes nothing, any other string
   is refused), so a tab opened before the release can still save.
2. **Narrow.** Shipped in #3119, after the migration succeeded in production on
   6 December 2026: `image_cover` left the schema, and `create` and `update` lost the deprecated
   argument, so a tab opened before the widen release can no longer create a ruleset or clear its
   cover until it reloads (other edits never sent the argument). The `ruleset_image_cover_narrow` guard entry and
   `ruleset_image_cover_unset_v1` were pruned on 27 December 2026. The snapshot policy no longer
   classifies the field, so an export that still carried it would be refused; production holds
   none. A snapshot cut before 6 December 2026 still holds `image_cover`, so the narrowed schema
   refuses its ruleset rows on import and no migration remains to unset them; load
   `--data=fixture` or a newer `--snapshot-file`. On 27 December 2026 the consume lost its `expected_echo` check, which nothing had minted
   since, and `ingest_tokens_expected_echo_unset_v1` stripped the field from old ledger rows. Once it
   succeeded in production, the field left the capability validator behind the
   `ingest_tokens_expected_echo_narrow` guard entry, and the migration's body became a no-op.

## Retiring the legacy profile avatar URL (`avatar_url`)

Until December 2026 a profile's avatar was split over two fields: a save or a sign-in wrote the
external URL into `profiles.avatar_url` and set `avatar: null`, the page rendered that URL, and the
rehost's consume wrote the stored `avatar` and dual-wrote its delivery URL back into `avatar_url`.
A read-only production check on 6 December 2026 found 85 profiles: 83 with a stored avatar, whose
`avatar_url` is only the delivery echo, and 2 with no `avatar` and a string `avatar_url`, rehosts
that never landed. Those two are why this retirement moves data instead of only unsetting it. It
ships in two releases:

1. **Widen and migrate.** `avatar` becomes a union of the stored shape (`url`, `source_url`,
   `width`, `height`) and a pending shape (`source_url` only), told apart by the presence of `url`.
   `null` means no avatar by choice (today only a legacy empty `avatar_url` migrates to it, since
   the settings form requires a URL); absent means none was ever set, so a sign-in may
   still fill it from the provider. Every reader renders `profileAvatarUrl` from
   `src/shared/profiles/avatar.ts` (the stored URL, else the pending source, else none), and every
   writer writes the pending shape: the settings save, the sign-in bootstrap, the linked-account
   resync. `patchStoredAvatar` writes only `avatar`, and the ingest consume takes a result only while
   the profile's avatar is still pending on the source the token pinned; a newer source, a cleared
   avatar or an avatar already stored bounce as superseded. The operator backfill
   (`profileAvatars.listLegacyAvatars`, `currentAvatarEcho`, `backfillLegacyAvatars`) is gone. The
   widen migration `profile_avatar_source_v1` turns a row with no `avatar` and a non-empty
   `avatar_url` into a pending avatar and schedules its rehost when the account is active, keeps an
   empty string's meaning as `avatar: null`, and unsets `avatar_url` on every row. A row without the
   field is never written and gets nothing scheduled, so snapshot replays stay no-ops; the
   anonymiser drops the profiles table and its placeholder profile carries no `avatar_url`.
   Until the migration reaches a row, `profileAvatarUrl` falls back to its legacy `avatar_url` when
   `avatar` is absent, so the two pending profiles keep rendering during the rollout.
   `api.profiles.updateCurrent` keeps its `avatar_url` argument, the form's avatar image URL, and
   its echo guard compares it with the URL the profile renders. So that a tab opened before the
   release keeps prefilling and saving the settings form, `profiles.session` and `updateCurrent`
   return the profile row with `avatar_url` set to that rendered URL (`withLegacyAvatarUrl`), as do
   `bootstrapCurrent`, `getById` and the profile page's `pageBySlug`. API
   projections named `avatar_url` or `avatarUrl` (profile summaries, asset owners, the resync result)
   are response shapes, not the field, and keep their names.
2. **Narrow.** Shipped in #3119, after the migration succeeded in production on
   6 December 2026: `avatar_url` left the schema, along with `withLegacyAvatarUrl`, the legacy fallback
   in `profileAvatarUrl` (no `avatar` now renders nothing), the bootstrap's check for a legacy
   `avatar_url`, and the ingest consume's legacy pending branch. Profile rows sent to the browser
   no longer carry `avatar_url`, so a tab opened before the widen release prefills an empty avatar
   field until it reloads. The `profile_avatar_url_narrow` guard entry and
   `profile_avatar_source_v1` were pruned on 27 December 2026.
   `api.profiles.updateCurrent` keeps its `avatar_url` argument and the API projections keep their
   names.

## Retiring the homepage demo table's data (#3121)

The homepage's live demo table was removed from the page on 7 December 2026 (#3120), and #3121
removed its server side: the game Worker's `HomepageRoom` (deleted by the `v5` Wrangler migration,
which deletes its stored table) and the Convex admission tickets and ban cutoffs. Norbert approved
deleting the leftover production data on 7 December 2026. It ships in two releases:

1. **Widen and migrate.** Nothing reads or writes `homepage_tickets`,
   `account_deletion_operations.homepage_cutoff_token` or `homepage_cutoff_at` any more. The widen
   migration `homepage_tickets_delete_v1` deletes every ticket (each lasted thirty seconds), and
   `homepage_cutoff_unset_v1` unsets both fields on every account operation. Neither writes a row
   that is already in the retired shape, so snapshot replays stay no-ops.
2. **Narrow.** Shipped after both migrations succeeded in production on 7 December 2026: the
   table and the two fields left the schema and the provisioning contract. Production kept the
   empty `homepage_tickets` table, which the snapshot policy dropped by name in `retiredTables`,
   until it was deleted in the dashboard on 27 December 2026. The `homepage_retirement_narrow` guard entry and both
   migrations were pruned on 27 December 2026.

## Retiring the GF9 leader skills stock record (`leader_skill_stock_sets`)

Nothing reads or writes `leader_skill_stock_sets` since December 2026: it recorded which deck and
cards a one-time GF9 stock install created, and those are ordinary assets that stay. Norbert chose
on 27 December 2026 to delete the record. It ships in two releases:

1. **Widen and migrate.** `leader_skill_stock_sets_delete_v1` (#3204) deletes every row, so a replay
   over the emptied table writes nothing.
2. **Narrow.** Once that migration succeeded in production, the table left the schema, the
   provisioning contract and the e2e reset behind the `leader_skill_stock_sets_narrow` guard entry,
   and the migration's body became a no-op. Production keeps the empty table until it is deleted in
   the dashboard, so the snapshot policy drops it by name in `retiredTables` until then.
