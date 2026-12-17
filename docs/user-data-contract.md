# User data contract

## Purpose

Define which user-related fields belong to Convex Auth tables vs app-level profile tables.

## Source of truth by table

- `users` (from `authTables`)
  - Auth-owned identity record.
  - Provider-sourced identity defaults (`name`, `image`, `email`, phone fields).
  - Primary key is Convex `Id<"users">` (stored as string in app-facing records).
- `authAccounts` (from `authTables`)
  - Provider linkage metadata (`provider`, `providerAccountId`, secrets/verification fields).
  - Internal to authentication and account-linking.
- `profiles` (app-owned)
  - Public/app-facing user profile model.
  - Editable fields and URL semantics:
    - `username`
    - `avatar`: stored (`url`, `source_url`, `width`, `height`, our delivery URL over the rehosted
      image) or pending (`source_url` only, the external URL shown until its rehost lands). `null`
      means the person cleared it; absent means none was ever set. Pages render
      `profileAvatarUrl(profile)` (`src/shared/profiles/avatar.ts`): the stored URL, else the pending
      source. The legacy `avatar_url` field was removed in #3119 (December 2026) (see
      [`convex-migrations.md`](convex-migrations.md#retiring-the-legacy-profile-avatar-url-avatar_url)).
    - `slug`
    - `created_at`, `updated_at`
  - One profile per auth user (`profiles.user_id` maps to `Id<"users">`).

## Identifier conventions

- Convex `_id` is the canonical internal identifier for domain entities (`profiles`, `groups`,
  `factions`, `rulesets`, `faq_items`, `faq_answers`).
- URL-facing lookups should use slug fields (for example `profiles.slug`, `factions.slug`) rather
  than exposing internal `_id` semantics in presentation logic.
- Relation fields should use Convex references (`v.id(...)`) rather than custom app-level ids:
  - `group_members.group_id -> Id<"groups">`
  - `ruleset_factions.ruleset_id -> Id<"rulesets">`
  - `ruleset_factions.faction_id -> Id<"factions">`
  - `faq_items.ruleset_id -> Id<"rulesets">`
  - `faq_answers.faq_item_id -> Id<"faq_items">`

## Why `profiles` exists

- We need app-owned read/write semantics independent from auth internals.
- We need a stable, unique public slug with deterministic regeneration rules.
- We need explicit public-facing profile queries (`by_slug`) and update policies.
- We avoid coupling product behavior to provider data shape changes.

## Mutation rules

- Authentication/authorization is enforced with `getAuthUserId()` and `requireAuthUserId()`.
- **On sign-in**, Convex Auth runs `afterUserCreatedOrUpdated`, which ensures a `profiles` row via `ensureProfileForUser` from the `users` document (no reliance on `ctx.auth` identity in that internal mutation).
- **`createProfileIfMissing`** (used by `bootstrapCurrent` and `updateCurrent`) merges JWT/session identity with the `users` row, then delegates to `ensureProfileForUser` for insert or backfill of a missing `username` / `avatar`.
- If an existing profile is missing `username`, or has never had an `avatar` (the field is absent),
  bootstrap backfills those two fields only, from the identity / auth user. The image becomes a
  pending avatar and its rehost is scheduled; an avatar the person cleared (`null`) is kept.
- `slug` is allocated **once, on insert**, by `slugify` plus a uniqueness walk on `profiles.by_slug`
  (`allocateUniqueProfileSlug`). Bootstrap never re-slugs an existing row; only `updateCurrent`
  recomputes it, and it does so on every save from the submitted username, so an unchanged name
  keeps its slug unless the uniqueness walk now finds a shorter one free. The insert-time fallback
  username is `nameless`.
- `updateCurrent` lets users edit `username` and the avatar image URL (its `avatar_url` argument); every save recomputes the slug from the username, and both display name and avatar URL are required.
  An avatar URL equal to the one the profile already renders changes nothing; any other becomes a pending avatar
  whose rehost runs after the save commits.

## Query rules

- UI and app domain hooks should read profile data from `profiles`, not directly from `users`.
- Auth tables are treated as internal auth state except where bootstrap/backfill requires them.

## Do / do not

- Do add new public profile fields to `profiles`.
- Do keep slug constraints and generation logic in `profiles` mutations.
- Do not use `authAccounts` for user-facing profile reads.
- Do not expose or mutate auth-internal provider linkage as profile data.
