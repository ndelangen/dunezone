# Authentication

## Auth flow

```mermaid
flowchart TD
    User[User] --> Login["Login Page<br/>/auth/login"]
    Login --> ConvexAuth[Convex Auth]
    ConvexAuth --> UsersRow["users row created/updated"]
    UsersRow --> ProfileRow["profiles row ensured"]
    ConvexAuth --> Session[Session Created]
    Session --> Mutations[Mutations Check Auth]
    Mutations --> DB[(Database)]

    OAuth[OAuth Provider] --> ConvexAuth
```

Convex Auth handles authentication. Domain mutations enforce authorization inside Convex functions.

Stored sessions are checked alongside the signed identity. Revoked sessions cannot read owner-only
data or start account deletion. Mutations reject both absolute and idle session expiry immediately.
Each new session receives a scheduled expiry job, and a one-time migration registers existing
sessions. The job rechecks refreshed deadlines and removes expired sessions and refresh credentials
in bounded batches. There is no recurring authentication poll. Queries never read the clock and
lose private access when the job removes the session. A delayed job can therefore allow new private
reads until removal; mutations and Play enforce their deadlines independently. An unexpired JWT
retains ordinary account access when its refresh branch has been invalidated, until session cleanup
or JWT expiry. Play requires an unused refresh token.

Connecting or disconnecting a sign-in method, and starting account deletion, need a session that
signed in within the last ten minutes (`requireRecentSignIn` in `convex/lib/policy.ts`). Refreshing
keeps a session's creation time, so only a real sign-in counts. An older session gets a "Sign in again"
prompt, which goes through `/auth/login?reauthenticate=true` and comes back. This stops a stolen or
forgotten session from adding a sign-in method that would outlast "Sign out on all devices".

Disconnecting a provider revokes every existing session for the account. A revocation checkpoint
blocks private reads, writes and token refresh before asynchronous cleanup finishes. A later sign-in
with a remaining provider creates a usable session. The profile edit page clears its local tokens
after disconnection.

## Account bans

Administrators manage a ban from `/admin/account/$profileSlug`, reached from the Accounts list.
The list can show active or banned accounts. The administrator chooses an active replacement owner
or removal, writes an optional reason visible only to administrators, and holds the Ban control.
The account and profile become banned in that transaction. The operation records its administrator
and reuses account deletion's bounded ownership snapshot and application batches.

A ban preserves the account's linked providers and revokes all existing sessions. Open tabs that
receive the ban status clear their sign-in, and new sign-in attempts through linked providers are
refused while the ban is active. A minimal session query supplies the ban flag to the root page gate. Public queries remain viewer-independent and
serve the same anonymous facts to everyone; a ban does not make public catalogue data private.
Existing Play sessions receive a durable cutoff. The retired homepage table's server still applies
its own cutoff to edit leases issued before the ban, until #3121 removes it (no page opens that table
since 2026-12-07). On a signed-in reload, the app waits for current account
status before displaying any route. An offline reload therefore shows "Checking account access…"
until Convex answers, including when a Play table was previously stored on the device. A page that
was already open retains its last account-status answer during a connection loss.

All directly owned Groups, factions, rulesets and assets follow the ownership choice, including
already deleted records. Hosted games are always removed, even when other players are seated.
Their addresses return the normal missing-game result, their rooms are retired, and their Discord
channels enter the existing deletion queue. In games hosted by others, the account loses access
while banned and can return after the ban is lifted. The admin page shows operation progress and offers Resume if a
batch fails. Content cleanup waits for game retirement acknowledgements; Discord
retries continue independently through the existing channel queue. The admin page reports pending
Discord deletion separately from content completion, including after the ban is lifted. Once ownership
is verified, the finalizer checks only the indexed game-delivery queue and waits until its next retry;
it does not repeat ownership scans while a room is unavailable. If a delivery stays overdue, finalization
checks slow to five-minute intervals while the existing recovery job repairs the delivery.

An administrator can lift the ban after the operation completes. The person can then sign in again
with a linked provider. Transferred and removed content stays as it is;
soft-deleted content can use its existing restore action. Hosted games stay removed.

## Convex Auth

Production sign-in starts at `https://dune.zone/auth/signin/google` or
`https://dune.zone/auth/signin/discord`. Providers return to `/auth/callback/google`
and `/auth/callback/discord` on the same origin. The publisher Worker forwards
those paths to Convex Auth's `/api/auth` handlers. `/api` on dune.zone stays available
for future application APIs.

`convex/auth.production.env` sets the public origin and path together after the
Worker deploys and passes its smoke checks. `CUSTOM_AUTH_SITE_URL` is Convex Auth's
documented origin override. The pinned `@convex-dev/auth` patch adds
`CUSTOM_AUTH_PATH` to its two URL builders, defaulting to the library's `/api/auth`
path when absent. Both compiled JavaScript and TypeScript source carry the patch;
remove it when upstream supports a public path override. Backend HTTP routes keep
their existing paths.

The routing gate checks that sign-in accepts GET only and that both providers'
cancellation callbacks redirect home without caching. These probes need no credentials
and create no accounts. A sign-in request with no verifier is unsuitable as a probe:
the pinned library reports it as a server error.

Steam signs people in with OpenID 2.0, which Convex Auth's OAuth round trip cannot carry. The
browser leaves for Steam directly and returns to the app page `/auth/steam`, which the Worker does not
proxy. The tab must hold the random state it left with. The page passes Steam's assertion to the
`steam` credentials provider in `convex/auth.ts`. The backend accepts only a positive Steam answer
addressed to `SITE_URL`'s `/auth/steam` page, under five minutes old and signed over the identity,
return address and nonce. It then asks Steam to confirm it with `check_authentication` and spends the
nonce once (`steam_openid_nonces`). Steam is offered whenever `SITE_URL` is set. With the optional
`STEAM_WEB_API_KEY`, new accounts take the player's public Steam name and avatar; without it they start
unnamed. The key is a Convex environment variable and is never committed. Returning sign-ins keep the
profile's chosen name. Use Resync in profile settings to refresh it from a linked provider.

`steam_profile_lookups` keeps the latest sign-in lookup outcome and check time for each Steam identity.
It distinguishes failed requests, missing profile fields, and complete results without storing request
addresses or exception messages. A failed profile lookup does not prevent sign-in, and snapshots omit
these diagnostic rows.

The token issuer, signing keys, auth tables and Convex client URL remain unchanged.
Existing sessions can refresh through the same backend. Keep each provider's old
callback registration for rollback. Removing the two `CUSTOM_AUTH_*` variables
returns new sign-ins to the Convex address; a sign-in already in progress during
either switch may need to restart.

The auth proxy forwards only the selected provider's OAuth cookies, preserves
individual `Set-Cookie` headers and browser redirects, and never caches responses.
Its handler does not log request URLs, codes or cookies. Platform request logging
is separate from handler logging.

Google and Discord share the approved site icon and the name "Dune Zone". Discord's
description is "Homebrew tools for the Dune board game." The exports live in
[`technical/auth-domain-branding/`](technical/auth-domain-branding/); their source
is [`public/dune-zone-favicon.svg`](../public/dune-zone-favicon.svg). Google's
published display name and logo depend on its brand-verification status.

Discord also lists the support address and links to the privacy page.
Both providers use `https://dune.zone/privacy` for their privacy and Terms of Service
links; that page includes the conduct, copyright and service terms. Google's private
developer-contact notices also use the support address.
`support@dune.zone` is the public contact for support and privacy questions. Cloudflare
Email Routing forwards it to the existing verified owner inbox. The old
`requests@dune.zone` address remains a compatibility alias through the existing Email
Worker, which forwards to the same inbox without reading the message. The site's
footer and privacy page use only the support address.

Google's public support-email selector accepts a Google account or a managed Google
Group, rather than an arbitrary forwarding address. Its existing owner Gmail address
remains selected until a Google identity for the support address is available.

**Client**: [`src/app/db/core/index.ts`](../src/app/db/core/index.ts)

```typescript
export const convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL!);
```

## Authentication in mutations

Auth is enforced server-side in Convex mutations:

```typescript
const userId = await requireAuthUserId(ctx);
```

**Examples**: [`convex/members.ts`](../convex/members.ts), [`convex/profiles.ts`](../convex/profiles.ts)

## Auth routes

The visual auth routes live under the `_app` layout, so they carry application chrome; only the
non-visual hand-off sits outside it:

- `_app/auth/login.route.tsx` → `/auth/login` - Login form
- `_app/auth/error.route.tsx` → `/auth/error` - Auth error page
- `_app/auth/index.tsx` → `/auth` - Auth landing
- `auth/oauth.route.tsx` → `/auth/oauth` - Legacy compatibility redirect, outside `_app`

## Profiles

A `profiles` document is created in Convex when an auth user is created or updated: `callbacks.afterUserCreatedOrUpdated` in [`convex/auth.ts`](../convex/auth.ts) calls `ensureProfileForUser` (see [`convex/lib/profileBootstrap.ts`](../convex/lib/profileBootstrap.ts)) using the patched `users` row (`name`, `image`).

If a legacy user has no profile, the client's `useCurrentProfile()` calls `profiles.bootstrapCurrent` once when `profiles.session` returns a `userId` whose `profile` is still `null`. For bulk repair, missing profiles are backfilled by the **`profiles_from_users_v1`** Convex migration (see [`convex/migrations.ts`](../convex/migrations.ts)), which runs with the rest of the widen migrations via `bun run migrations:deploy` / `bun run migrations:dev-strict` and appears on [`/admin/migrations`](../src/app/routes/_app/admin/migrations.route.tsx).

Each sign-in also records what the provider reported, by provider, in `linked_account_profiles`
(`convex/lib/linkedAccountProfiles.ts`): the OAuth callback keeps Google's and Discord's name and picture,
and the Steam sign-in keeps the player summary. The settings page's toolbar **Resync** action
(`convex/accountResync.ts`) pulls from those records: Steam is asked live through the Web API, since
its public profile needs no token from the reader, while Google and Discord offer what they sent at the
last sign-in with them, because no OAuth token is kept. One method with something to offer is applied
at once; several are offered on their rows and the reader takes one, which ends the offer. A method whose
last sign-in came before these records existed has nothing to offer; its row offers a sign-in with it, which
makes it report and returns to the tab, and nothing is applied on its own while such a method is connected. A provider name is reduced to a display name
(letters and digits, five to thirty, not all capitals) or left out when it cannot be; a new picture goes
through the avatar rehost, and a rename records the former address like a save from the form.

**Hooks**: `useCurrentProfile()`, `useDefaultGroupPreference()`, `useProfileBySlug(slug)`,
`useProfileDirectoryPage(args)`, `useUpdateCurrentProfile()`. Profile lookups are slug-based, never by id.

**Example**: [`src/app/db/profiles.ts`](../src/app/db/profiles.ts)

## Connected sign-in methods and merges

A profile may also have a public BoardGameGeek profile link, edited in the Profile tab and saved
with the rest of the draft. Its ownership is unverified. It cannot sign anyone in, satisfy the
last-method guard or authorize a profile merge. Clearing the URL and saving removes the link.
Only HTTPS BoardGameGeek profile URLs (`/user/<name>` or `/profile/<name>`) are accepted; saves store them
as `https://boardgamegeek.com/profile/<name>` without query strings or fragments.
The kept profile retains its own link during a merge.

The profile owner manages Google and Discord in the Sign-in methods tab on the profile edit page.
They can connect an available provider, or disconnect one while another configured provider remains connected. Disconnection uses the kit's hold-to-remove action. The last-method check runs in the disconnect transaction. Disconnecting signs the account out on every device. Account
deletion remains on the profile's deletion page.

Connecting starts with an authenticated session that signed in within the last ten minutes.
Starting a new connection, signing out on all devices, or disconnecting ends any pending one. The server issues a random connection
credential, stores only its digest, and caps its lifetime at ten minutes and the session's expiration.
After OAuth, a fresh session proves control of the other account. Convex Auth replaces the original
session during this login, so the saved intent carries the first proof. The original account must
still be active. The user reviews the two profiles before confirming the merge, and each intent can
be accepted once. Its progress credential expires at the same ten-minute deadline, including after
a completed or failed merge, but not while the merge is still running: the expiry is checked again
every minute until the merge settles, so the page never reports a running merge as expired. The deployment backfill expires older accepted credentials whose
deadlines have already passed. Failure details stay in the administrator view. The original profile keeps its name, avatar, address and preferences.

Administrators can choose which profile to keep at `/admin/accounts`. Both accounts must be active,
and neither may participate in an unfinished merge or ownership transfer from account deletion.
The source account stops accepting writes. Indexed batches transfer credentials, ownership,
memberships and contributions. A failed batch rolls back before the job records failure; an admin
can resume it. The source's sessions are revoked, and its old profile address resolves to the kept
profile. Merges cannot be undone through the product.

Play retains historical actor identities and authorizes them through the kept account's session.
Routing records preserve at most 32 actor identities per game. Account deletion reaches every
retained identity. A merge refuses two occupied seats in the same ongoing game, more than 200
source routing or creation records, and a source game whose provisioning has not finished.

### Recover a failed merge

A failed merge remains locked because earlier batches may already have transferred content. There
is no safe cancellation by clearing the locks: overlapping memberships are combined and duplicate
routing rows are removed. Recovery completes the transfer into the chosen profile.

1. Open `/admin/accounts` with an administrator account. Read the failed job's error, and inspect
   its `account_merge_operations` record in the Convex dashboard. Its `phase` identifies the next
   batch in `MERGE_BATCHES` in `convex/lib/accountMerge.ts`.
2. Inspect the Convex error log for `accounts:advanceBatch` and the named batch. For a deterministic
   code or validation failure, fix its cause and deploy that correction through the normal review
   and CI gates. Preserve the stored phase numbers, profile aliases and game actor identities. Do
   not skip the failing batch, clear account locks or move already-transferred rows back.
3. Select **Retry merge** in Accounts. Each batch drains the remaining indexed source rows, so
   completed batches stay completed and a partially completed phase continues with its remaining
   rows. The failed batch's transaction has rolled back before the failure was recorded.
4. Wait for **Completed**, then verify both sign-in accounts reach the kept profile, the old profile
   address redirects, and the transferred content appears. Completion revokes source sessions and
   removes the account-management locks. If the same error recurs, retain the lock and return to
   step 2 rather than repeatedly retrying the same deterministic failure.

The kept account stays active while recovery is pending; its existing sign-in method and ordinary
content access remain available. An administrator who is merging their own profile retains admin
access on the kept account and can sign in with that account's existing method to resume the job.
