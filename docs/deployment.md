# Deployment

## Production release contract

The production Convex project slug is `dunezone` (display name `dune.zone`) and its
production deployment is `exuberant-finch-263`. Renaming the project slug does not
change its `.convex.cloud` or `.convex.site` URLs, but does require rotating
`CONVEX_DEPLOY_KEY` wherever that key is used.

The scheduled publisher has one simple execution model:

- Convex stores durable Publication jobs and the current public asset records.
- Cloudflare R2 stores one current object per published asset.
- One `*/5 * * * *` Worker Cron leases at most twenty pending jobs.
- The Worker always uses the one Renderer in the deployed release.
- A Renderer revision increase only enqueues recaptures for that asset type.
- The `/admin/jobs` administrator route controls whether future jobs may be picked up.

There is no Renderer selection, rollout state machine, deployment pause, or rollback
procedure. Fixes ship as new forward deployments. The game Worker deploys before the application
Worker, and the two move together. Until Play's public launch a change to Play's wire ships in one
release without compatibility for the other side, so a page and a game Worker from different releases
can refuse each other's messages. The game Worker is therefore never rolled back or redeployed to an
older release on its own.

Cloudflare Workers is the only frontend host. The checked-in Worker configuration
attaches the exact Custom Domain `dune.zone`; Cloudflare manages its DNS record and
TLS certificate. After the release smoke, CI sets the production Convex Auth
`SITE_URL` to `https://dune.zone`.

## Build process

**Build configuration**: [`vite.config.ts`](../vite.config.ts)

- SPA mode enabled: `spa: { enabled: true }`
- Assets directory: `public`
- Public directory: `public`

Build the unified application and capture release with:

```bash
VITE_CONVEX_URL=https://exuberant-finch-263.eu-west-1.convex.cloud bun run publisher:assets
```

This builds `dist/client`, builds the isolated capture bundle, and assembles both into
`workers/publisher/dist`. The assembly also copies TanStack's `_shell.html` to
`index.html` for browser-only pages and fails if the
final bundle violates Workers asset-count or per-file limits, or lacks the `_headers` file.

[`workers/publisher/_headers`](../workers/publisher/_headers) is copied beside the bundle and serves
every hashed file under `/public/` with `Cache-Control: public, max-age=31536000, immutable`. Without
it Static Assets answers `max-age=0, must-revalidate`, and a warm navigation revalidates every chunk
before the page can run. Files outside `/public/` keep their unhashed names and the platform default.
The file lives with the Worker, not under `public/`, so Storybook's copy of the public files never
carries it and its own `_headers` (the CSP) stays the only one in `storybook-static`.

Server-rendered pages and every Static Assets response also send
`Strict-Transport-Security: max-age=31536000` (no `includeSubDomains`, no `preload`) and
`Referrer-Policy: strict-origin-when-cross-origin`. HSTS covers the whole host once a browser has
seen it on any response. A browser that stored it refuses plain HTTP to dune.zone for a year. Sending
`max-age=0` over HTTPS withdraws it, but only for each browser as it next visits, so never serve
the site over HTTP only.

The Worker sends `X-Robots-Tag: noindex` on bundled JavaScript, CSS, web fonts and the header's
poster and video. Static Assets applies the same rule to the older header URLs, the fonts under
`/font/` and the bidding listener's engine and model files. Crawlers can still fetch these files to
render pages. Public artwork remains eligible for image search.

The Worker adds link previews and `X-Robots-Tag: noindex` to the Play shell, including
mixed-case paths such as `/Play/create`. The same header in `_headers` covers static files
under `/play/`. The assembly writes a robots noindex meta tag into the shell for every
browser-only page. See [public discovery](technical/public-discovery.md#canonical-and-indexing-rules).
[`public/robots.txt`](../public/robots.txt) allows every
path, `/play` included, because a crawler that may not fetch a page never sees its noindex. The
Renderer manifest leaves `robots.txt` out, as it does `_headers` and the favicon
(`isRendererManifestAsset` in `workers/publisher/renderer-manifest-build.ts`).

Storybook is a separate secret-free Static Assets Worker at `https://storybook.dune.zone`.
`bun run verify:storybook-publication` builds `storybook-static`, scans the final bytes for
credentials and hosted Convex URLs, checks the CSP and exact hosting configuration, and runs the
browser-local Convex page through both the root host and a non-root served path. The build copies
the canonical `public/` files; there is no second maintained image or font source. The raster
copies among them (`m/`, `image/`, `web/`, about 260 MB and 4,400 files) are left out of the upload
by `.storybook/static/.assetsignore`, and the Worker's only code (`workers/storybook/index.ts`)
answers those prefixes by fetching the same path from `https://dune.zone`, so stories still load
images from their own origin.

For a local release rehearsal:

```bash
bun run scripts/verify-application-runtime-local.ts
VITE_CONVEX_URL=https://exuberant-finch-263.eu-west-1.convex.cloud bun run publisher:dry-run
```

The first command owns the disposable Docker backend, fixture and local artifact store. It builds
the isolated release and cleans up afterward. The second command rebuilds with the production URL.
Do not invoke `publisher:application-runtime:verify` directly without the launcher's fixture.

CI uses `bun run publisher:release:dry-run` after verifying the already-built
assets. Pull-request CI builds the same production-URL release on Linux and rejects
Renderer manifest drift.

## Public application server

The publisher bundles `dist/server/server.js` alongside its existing capture runtime. The
`application-ssr-runtime` alias points to that build output, so Worker source does not import the
browser application. The application build still emits `_shell.html` for browser-only pages.
TanStack prerenders that shell at `/`, and in doing so runs the head of every route matched there
but no loader below the root. A head that names a page, with a canonical URL, `og:url` or
description, must therefore build it from loader data, or the shell would hand that identity to
every browser-only path and every unknown URL. The homepage follows this rule, and the asset
assembly fails if the shell carries any of the three.
`src/app/routes/start.ts` makes server rendering opt-in. The document root renders on the server;
the shared layout, homepage, faction catalogue and detail, asset catalogue, type listings and detail pages
also render on the server, as do the Glossary, Future plans, Tools and Privacy pages (with each tool below /tools), the media catalogue and
its eight game galleries, which have no record behind them. Their anonymous page result supplies visible content and metadata.
The browser hydrates that result, then its existing Convex subscription supplies live content and
permissions. Management controls wait for that live result. Login-required pages stay browser-only.
Pages with no stored data (the homepage and `STATIC_PAGES` in `src/shared/staticPages.ts`: tools, blog,
tutorials, the media library and the other record-less pages except the glossary) are prerendered by the build,
to `_home.html` for the homepage and `<page>/index.html` for the rest. On a cache miss the Worker serves that file
instead of loading the server renderer, swapping in a fresh nonce; it falls back to a server render when no such
file carries the placeholder nonce. The homepage file cannot be `index.html`, which is the SPA shell. A visit with
a query string, or any other spelling of the address, still renders on the server.
Missing records return 404; backend failures remain errors. Unknown public descendants reach the
router's 404 rather than receiving a successful app shell.

The dispatcher accepts only GET and HEAD on public faction and asset paths. It creates a fresh
anonymous request, forwarding the URL but no cookies, authorization or caller headers. Other
methods and create/edit paths retain their existing owner. Responses currently use `no-store`;
[Cache anonymous public HTML and social images at Cloudflare](https://github.com/ndelangen/dunezone/issues/1719)
will add the agreed five-minute cache. Its key must include the active Worker version reported by
`X-Application-Release` and health's `application.release`. This separates HTML containing different
client chunk URLs, including two uploads of the same Git commit. The Worker bundles production React.

The publisher does not upload source maps. Its maps exceed Cloudflare's 60 MiB total per Worker
version, so the upload fails the deploy (code 10021). The bundle is not minified, so Workers Logs
stack traces keep function names, but frames show bundle file and line numbers rather than
`src/app/...` sources. The deployment contract refuses a config that turns the upload back on.

### Browser files across deployments

Each release uploads its own hashed browser files and carries those of every release that was live
within the last 24 hours (at most six), so a tab left open across a deploy can still load its own lazy
chunks. `scripts/carry-recent-bundles.ts` runs in the deploy after the raster copies are omitted: it reads
`/release-bundles.json` from the live site, downloads each listed file that this build lacks, and writes
the new list with this release first. A list or file the site cannot serve is skipped with a warning; such
a tab falls back to the stale-bundle reload. All downloads stop after ten minutes, so a slow site
cannot hold up a fix. The release being replaced is recorded as retiring two hours after the carry (the
deploy job's limit), so its files outlive the switch by a full day. About 900 files per release keep the Static Assets count well
under Cloudflare's 20,000-file limit, which `publisher:assets:check` still enforces after the carry. Stable artwork and font URLs
retain their existing delivery rules.

`publisher:application-runtime:verify` starts the assembled Worker locally and checks complete HTML,
hydration-entry availability, public dispatch, browser-only paths and protected capture delivery.
PR CI runs it through `scripts/verify-application-runtime-local.ts`, which owns an isolated Convex backend and local artifact store. Deployment does not repeat it: main only accepts a merge whose PR checks passed on an up-to-date branch, so a normal merge deploys a tree whose publisher inputs CI rehearsed, possibly by reusing an earlier pass on identical inputs (the reasoning that removed the deploy-time verify job in #286). An admin-bypass merge or a direct push to main ships without it. The rehearsal refuses to start without its loopback fixture, so it cannot silently read production. It caught truncated output from React's streaming renderer when
the shared layout was opted into SSR before its child pages. Public page rendering and the layout
now opt in together, with browser hydration checked against the assembled Worker.

The live smoke normally makes one public Dream Rulebook request and requires published HTML with at most one metadata query. It permits up to three attempts for transient failures or edge propagation. It also follows the homepage's editorial showcase links, capped at eight distinct destinations with at most one metadata query each. It does not crawl catalogues or render social images in production. Missing-artifact and renderer-fallback coverage runs against the isolated fixture.

### Forward fixes

Ship a corrected commit through the normal deployment workflow. Keep the versioned HTML identity in
place; do not replace the current release with an old asset directory. Verify health's Git SHA and application version, then fetch a public document and one
of its scripts. The combined SEO release has its own live acceptance ticket.

The release checks report both raw and compressed bundle size and measure local startup. Cloudflare's
[current limits](https://developers.cloudflare.com/workers/platform/limits/) specify 64 MiB
uncompressed and one second of startup; compressed size is reported for comparison, not as a limit.
Cloudflare's deployment validation remains the hosted check. This integration uses the existing Workers subscription and adds no service. Request and CPU costs are measured in
[Verify hosted previews, live data and operating costs](https://github.com/ndelangen/dunezone/issues/1721).

## Routing and ownership

Cloudflare Static Assets checks for files first unless a path belongs to the Worker.
With `not_found_handling` set to `none`, missing files reach the Worker even on browser
navigations. [Application routing](../workers/publisher/application.ts) requests
`/index.html` only for known browser-only pages. Register new browser routes there.
Production HTTP application reads receive a permanent HTTPS redirect with their
path and query intact. Game ingress and OAuth callbacks keep their own origin checks.

Wrangler uses the custom domain as the host in local rehearsals. The development
setting `upstream_protocol: "https"` lets the Worker see a secure request even when
the test client connects to Wrangler over loopback HTTP. Without it, the Worker
redirects the test client before the page renders.

| Namespace | Owner |
| --- | --- |
| `/published` and `/published/*` | Current public generated-asset delivery by stable pathname |
| `/__asset-publisher` and `/__asset-publisher/*` | Health and operational endpoints |
| `/publisher-capture`, `/publisher-capture.html`, `/publisher-capture/*` | Protected capture document and bundle |
| `/user-images` and `/user-images/*` | Delivery of rehosted user images from the user-image bucket |
| `/__user-images` and `/__user-images/*` | The ingest endpoint the Convex rehost action posts a source URL to |
| `/__play` and `/__play/*` | Canonical-host-only forwarding to the private game Worker |
| `/factions`, `/factions/*`, `/assets`, `/assets/*` | Public document reads reach the TanStack server; create and edit paths retain the SPA |
| `/public/*` | Hashed bundle files: a stored file gets the year-long immutable header, and a miss is an uncacheable 404, never the SPA document (#2548) |
| `/favicon.ico` | Same SVG file as `/dune-zone-favicon.svg` |
| Everything else | Static asset lookup, then 404 for unknown paths |

Faction sheets use `/published/factions/<Convex faction id>/sheet.pdf`. Rulebook
HTML uses a permanent Edition path under `/published/rulebooks/<Convex rulebook
id>/editions/` and a revalidated latest-ready path beside it. The `/published`
prefix avoids collisions with user-facing slug routes.

Generic generated assets are selected by pathname only. Any query string, including
bare, empty, repeated, arbitrary, or legacy signed `v` values, serves the same
current file. The Worker keeps a query-independent internal cache, checks the stable
R2 object's current ETag before reuse, and sends browsers `Cache-Control: no-cache`
with ETag validators. This generic contract does not change immutable Rulebook
Edition HTML/PDF delivery or its latest-ready resolver.

### Investigating unavailable faction PDFs

The public `Asset Temporarily Unavailable` response stays generic. In Workers Logs, filter
`event = asset_delivery_failure` and the faction's `assetId`, then narrow the incident time.
Each event records `operation`, `reason`, `result`, the request method and `elapsedMs` for
the failed operation. A valid `rayId` links the event to the request; Cloudflare enriches custom
logs with Worker version and request ID metadata. Every emitted delivery-failure event uses
a sampling rate of one. A failed HTTP response also emits a compact `publisher_request` event
with the release identity and Ray ID.

`r2_head` identifies a failed metadata read. `r2_get` identifies a failed object read or
distinguishes `missing_object`, `missing_body` and `etag_mismatch` after metadata was found.
Those consistency failures include the expected and returned ETags. Exceptions include bounded,
sanitized messages, stacks and causes, plus the provider's numeric code and action when present.
Oversized error details are shortened with `errorsTruncated = true` while preserving request context.
Request cookies, authorization headers and query strings are not copied into these diagnostics.

Cache failures use `cache_match`, `cache_range_match` or `cache_put`. Their `result` is
`fallback` or `cache_not_stored`, so they do not imply that the PDF request failed. A storage
failure that returns 503 has `result = unavailable`. Ordinary 404 responses for absent
publications and successful requests emit no delivery-failure event. If the provider supplies
no detailed cause, the operation and request correlation remain available for investigation.

### Request log collection

The publisher keeps every HTTP error and thrown handler exception. It also keeps responses whose
runtime-clock elapsed time reaches one second. It samples other responses at 1%, including WebSocket upgrades. The
`publisher_request` event records `reason`, `sampleRate`, `method`, `route`, `status`, `elapsedMs`,
`rayId`, `gitSha` and `workerVersionId`. The route is an allowlisted family, never a raw path.
An exception has no HTTP status because the handler did not return a response.
Streams, WebSocket lifetimes and background work are not part of this duration.
Cloudflare advances the deployed runtime clock only after I/O, so this threshold can miss CPU-only
delays. Use Workers Metrics and CPU profiling for those delays. Local workerd clocks behave
differently; see [Cloudflare's timing documentation](https://developers.cloudflare.com/workers/runtime-apis/performance/).

`observability.logs.invocation_logs` is false, while `head_sampling_rate` remains one. This removes
verbose automatic request records without sampling away application diagnostics or publishing
results. `observability.issues.enabled` keeps native failure detection enabled across deployments.
Use [Workers Issues](https://developers.cloudflare.com/workers/observability/issues/investigate/)
and Metrics for failed invocations that application code cannot catch, including resource limits.
The compact request event does not preserve the automatic record's full metadata.

To verify a rollout, compare equal observation windows on either side of the deployment. Count
stored events and their bytes for this Worker, and divide both by Worker request counts to avoid
confusing a traffic change with a logging reduction. Check that `publisher_request` samples and
unsampled errors, slow requests and `asset_publisher_cron` results arrive. Record the observation
window and sample size with the result; a short window is not a monthly billing forecast.

### Hosted gameplay

The publisher forwards the reserved `/__play` namespace only when the request origin equals
`PUBLIC_BASE_URL`. Its `GAME_SERVICE` binding targets `dunezone-game`, whose `workers_dev` and
`preview_urls` are disabled and whose route list is empty. Unknown reserved paths never become
SPA documents. The game Worker accepts only `/__play/health`,
`/__play/games/:gameId/socket|provision|account-deletion|retire`, `POST /__play/feedback/issue`
([Player feedback issues](./technical/play-bug-reports.md#player-feedback-issues)) and, once its `ALERT_EMAIL_TO`
secret is set, `POST /__play/alerts/issues`, the Workers Issues alert relay described in
[Play operations](./technical/play-operations.md#3-alert-routing), and `POST /__play/alerts/video-flagged`,
which emails the same inbox when a viewer flags a video and exists only once `VIDEO_ALERT_SECRET_SHA256`
is also set; it validates methods, origin and admission
at that boundary. Hosted gameplay requires a signed-in session and a fresh first-message connection
ticket. Players open games at `/play/<gameId>`; the retired `/play/hosted` and `/play/demo` pages
are ordinary application paths that the game route redirects to the lobby, and the release counts as
retiring them only once production no longer serves the pages.

Before calling the game binding, the publisher applies `PLAY_INGRESS_RATE_LIMIT` (namespace
`10960001`): 120 requests per ten seconds per trusted `CF-Connecting-IP`, with separate counters
for connection requests and the Convex callbacks (provisioning, account deletion and retirement,
listed once in `src/shared/play/callbacks.ts`). Only a path the game Worker would route counts as
a callback. Rotating game IDs does not change the key. The exact GET health endpoint is exempt. A refused request returns `429`, `Retry-After: 10`
and `Cache-Control: no-store` without resolving a Durable Object. This is Cloudflare's per-location,
eventually consistent ingress protection, not an exact global quota; authenticated ticket and
in-room limits are separate.

`workers/game/wrangler.jsonc` owns the `GAME_ROOMS` binding and its initial `GameRoom` SQLite
migration. The publisher owns neither game storage nor a Durable Object class. The game Worker has
three nonsecret variables: the fixed `CONVEX_URL`, `APPLICATION_ORIGIN`, and deployed `GIT_SHA`.
`CF_VERSION_METADATA` supplies the active Worker identity. Per-game secrets are provisioned through
the game protocol; no deployment bootstrap secret is installed on the game Worker. Its Worker
secret `ALERT_EMAIL_TO` is the alert relay's recipient and is set by hand in Cloudflare, as is the
optional `VIDEO_ALERT_SECRET_SHA256`, the SHA-256 of the `VIDEO_ALERT_SECRET` set on the Convex
deployment, which the backend sends when a video gets its first open flag; the
relay sends through the `ALERT_EMAIL` `send_email` binding, which `workers/game/wrangler.jsonc`
declares. `observability.issues.enabled` in the same file turns on Workers issue detection at every
deploy, and the deploy contract refuses a configuration without it.
Convex's nonsecret `PLAY_SERVICE_URL` must equal its `SITE_URL` origin, `https://dune.zone`. CI sets
the callback origin after verifying the private game Worker and before exposing the hosted frontend.
The test-only `IS_TEST` and `E2E_LOCAL_AUTH` flags must remain disabled in production, and the
test-only `PLAY_TEST_PHASE_COOLDOWN_MS`, `PLAY_TEST_START_STAGE` and `PLAY_TEST_PASSWORD_HASH` unset.

For an isolated rehearsal against an already provisioned synthetic Convex/Auth backend:

```bash
bun run play:local --convex-url http://127.0.0.1:56823 --convex-site-url http://127.0.0.1:56824 --port 8787
```

Set that backend's `SITE_URL` and `PLAY_SERVICE_URL` to `http://127.0.0.1:8787` and enable its existing
test-only local Auth configuration first. The runner does not import production data, create users
or provision a game. It builds the real app with local Auth, starts the publisher and game Worker
in one local Wrangler session, and routes the browser through the actual service binding. Worker
names, R2 buckets and persistence are unique to the session and removed on exit. Both backend
arguments must be explicit loopback origins. `--game-convex-url` can select a separate loopback
failure-injection proxy without changing the frontend backend. `--skip-build` reuses an existing
publisher asset build; use it only when that build already has the same local backend and Auth settings.
`--skip-generate` still builds but reuses the image and vector output already in the checkout, and
refuses to start when that output is missing; the OBJ pieces are always regenerated.

The `hosted_play` CI job runs `bun --no-env-file scripts/verify-hosted-play-stack.ts --skip-generate`
in three shards, each on its own runner with its own stack, and `ci_ok` requires all three through
`verify`. On a pull request the shards run their flows only when a changed file can reach them: each shard
first runs the `.github/actions/play-closure` action, which reads the diff since the merge base and matches it against the closure in
[`scripts/lib/hosted-play-closure.ts`](../scripts/lib/hosted-play-closure.ts), whose unit test holds
the list to the import graph of the play pages, both Workers, the launcher and the builds it runs.
Tests, stories and prose never count. A skipping shard passes with no flow run, a diff the action
cannot read runs the flows, and the action's own failure fails its shard and so the run. The shards
are created with every other job rather than after a gate job, so they queue for a runner once. This repository has no merge queue (GitHub offers none to a personal
account's repository, and #286 chose the up-to-date rule over one), so a change outside the closure
meets the flows after it lands: in the next pull request that reaches them, and in the daily run on
`main`. `.github/workflows/hosted-play-daily.yml` runs the four shards once a day and on manual
dispatch through the same action, which skips them when `main`'s tree already had them,
from the last daily run that checked this commit or from the pull request that merged as it when
that merge was up to date and its diff reached the closure. A red daily run opens or extends one
issue labelled `hosted-play-daily`.
Every other verify job but `lint` and the two-list diff `model_parity_compare` (`test`, `generate_and_build`, `browser_checks`, `game_release`,
`publisher_release`, each story shard, each e2e shard and each `model_parity` system) reuses an earlier pass instead of skipping on a diff. Each one hashes the git blobs of the files it
reads, as
[`scripts/lib/ci-job-inputs.ts`](../scripts/lib/ci-job-inputs.ts) lists them, and its last step
uploads a `ci-pass-*` record named by that hash, holding its coverage report. On a pull request, a
job whose hash matches a record from a run of this repository's own branches restores the record,
skips its checks, and uploads the restored report under its usual flag. Codecov therefore receives
every flag on every full run, and coverage never depends on carryforward from `main`, which uploads none.
`model_parity` looks for both systems' records from a Linux job (`model_parity_reuse`) first, so a pull request
that changes no model input never waits for a macOS runner.
The unit test of that file holds each job's list to the import graph of its suites and entry
points. A file a job reads without importing it must be listed by hand.
Prose and the files only agents, editors and other services load (`.agents/`, `.claude/`,
`skills-lock.json` and the like) count for no job but `lint`, so a pull request that changes only
those reuses every other job's pass from `main`. The unit test flags references to those paths
in scripts, configurations and workflows. It allows lint checks, exclusion rules and the
independent scanner workflows that install tools from `.github/requirements`.
`test` records a pass only from a full run, since a draft runs only the affected unit tests.
The visual review runs only when the merge commit gives the story job another key than the base branch
does; otherwise every story renders as it does on `main`.
On a draft pull request only `lint`, `test` and `game_release` run, and the closing job reports
as `ci_draft` instead of `ci_ok`, so a draft's run never satisfies the required check. Codecov
then receives only the `unit` and `game` flags. Marking the pull request ready for review starts
the full run, and every later push runs in full
([#1921](https://github.com/ndelangen/dunezone/issues/1921)).
Each flow in [`scripts/verify-hosted-flows.ts`](../scripts/verify-hosted-flows.ts) names
its shard, and each shard runs `--shard <name>`: `regular` runs the regular flow, `catalogue`
public-controls and battles, and `protocol` private-spice-reserves, decks and results. The `regular` and
`catalogue` shards add `--browser-only`; in the `protocol` shard the protocol verifier runs first on
the same stack. Each shard passes `--browser` with Playwright's full Chromium rather than its headless
shell, and `--expect-renderer webgl2-swiftshader`, the renderer that browser draws with on the Linux
runner.
The launcher passes `--skip-generate` to the runner, because the job's generated-images step has
already restored the images and written the vectors. Each shard verifies the checksum of the pinned
native Convex backend release, creates a fresh database, configures real local Auth, builds the app,
then runs its verifiers through both actual Workers.
No hosted deployment credentials or production snapshots are used. Its generated private keys,
admin key, SQLite database and local Worker persistence are removed on exit. Each shard keeps its
logs and browser reports as its own artifact for 14 days. Its step summary has a row for each of its
flows, a flow that never started included, and one for the protocol verifier where it runs. A flow's
row gives its result, seconds, seconds to Turn 1, renderer kind and Chromium build from its report.
A failed flow's row also gives its failing step, as the source line of the error and the check it
passed last, and the error message on one line. The same table is printed in the job log.
The same command runs locally on supported platforms.
For a protocol-only local rehearsal, leave out `--flow`. `--backend-binary` can then select an existing
native executable and `--skip-build` can reuse the publisher bundle; that shortcut does not verify the
bundle's frontend backend URL.

The `hosted_play_webgpu` job runs the `webgpu` shard's render check on a pull request, and the
`regular` shard on the daily run, on GitHub's standard `macos-26` runner, with
`--expect-renderer webgpu` in place of `webgl2-swiftshader`. Standard runners
cost nothing on a public repository, while a larger macOS runner is billed even there, so the job
stays on a standard label. On that runner full Chromium draws the Play table with WebGPU on the
runner's Metal device, and a table that falls back to WebGL2 fails the job. The Linux shards draw
WebGL2 on SwiftShader and cannot see a defect only WebGPU shows, such as the vertex buffer validation
error of [#1272](https://github.com/ndelangen/dunezone/issues/1272). `ci_ok` requires this job
through `verify` as it does the shards. It keeps its own evidence artifact and summary table.

Run the headless browser proof against a fresh synthetic backend with:

```bash
bun --no-env-file scripts/verify-hosted-play-stack.ts --browser-only --flow all
```

The launcher builds the app and starts the stack once. Without `--browser-only` it runs the protocol
verifier first. It then runs each selected browser flow in turn through
`scripts/verify-hosted-play-browser.ts`. Before the flows it seeds a synthetic ruleset
(`playTesting:seedRealGameCatalogue`) and installs its publication bytes; each flow signs in fresh
accounts, none of them Administrators, and creates its own real game. `--flow` repeats, `all` selects every flow in
[`scripts/verify-hosted-flows.ts`](../scripts/verify-hosted-flows.ts), `--shard <name>` selects the
flows that file assigns to one CI shard in place of `--flow`, and `--browser-only` without either
runs only the regular flow; the named flows are described under
[Verification](./technical/play-hosted.md#verification). A failed verifier does not stop the flows
after it, and the run fails at the end naming each failed verifier. A run with browser flows rebuilds the
frontend for this run's backend URL, so it rejects `--skip-build`. `--backend-binary` can still select
an existing native backend executable, and `--browser /absolute/path/to/chromium` can select a
Chromium executable instead of Playwright's installed browser. `--expect-renderer` passes each flow
the renderer its first table must use (`webgpu`, `webgl2-swiftshader` or `webgl2-other`); a flow whose
table rendered with another fails there, naming both, and without the option no renderer is enforced.
With or without it, a flow fails when three.js logged an uncaptured WebGPU error on any of its pages.
Each browser flow has its own timeout, ten minutes for the regular flow and eight for each named flow;
protocol verification has three. All use the same stack cleanup.

Reports and screenshots remain in `test-results/hosted-play/browser/<flow>-<timestamp>/`, with each
report path printed on completion. Each flow's output remains in `test-results/hosted-play/<flow>.log`,
Worker output in `test-results/hosted-play/worker.log`, and Wrangler's own log for that Worker in
`test-results/hosted-play/wrangler.log` instead of Wrangler's global log directory. The Worker output
marks each workerd process's start and exit with `[workerd <pid>]` lines: the exit code or signal,
whether Wrangler stopped it, and the end of its stderr when it stopped on its own
([`scripts/workerd-exit-record.ts`](../scripts/workerd-exit-record.ts)). When the Worker exits
before the launcher stops it, the launcher prints those lines in its own output. Local account
credentials and the backend environment file stay inside the private temporary runtime and are
removed with its database and keys on exit. This mode uses only the new local backend, with no
hosted data or deployment credentials.

## Environment variables

Set as secrets on the GitHub `production` environment (deployment branch policy:
`main` only, so no other ref can receive them):

- `CONVEX_DEPLOY_KEY`
- `CLOUDFLARE_API_TOKEN`

Set as GitHub `production` environment variables (public identifiers, not secrets):

- `CLOUDFLARE_ACCOUNT_ID`
- `CONVEX_DEPLOYMENT`
- `VITE_CONVEX_URL`

Set as GitHub repository secrets (used outside the `production` environment):

- `CLOUDFLARE_READ_API_TOKEN` (Cloudflare live-drift audit)
- `CODECOV_TOKEN` (coverage uploads in PR CI)
- `CONVEX_DEV_DEPLOY_KEY` (passed to the `dev_rebuild` job that follows a production deploy)

Auth values (`AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`, `AUTH_DISCORD_ID` /
`AUTH_DISCORD_SECRET`, `JWT_PRIVATE_KEY` / `JWKS`) live on the Convex deployment
itself, not in GitHub. So does `ASSET_PUBLISHER_ACTIVATION_SECRET`, which `convex/http.ts` reads and
`scripts/publication-revisions.ts` fetches with `bunx convex env get … --prod`.

The Worker secret `ASSET_PUBLISHER_EXECUTOR_SECRET` remains installed directly in
Cloudflare. CI validates its name but never reads, rotates, or reinstalls its value.
The retired `ASSET_PUBLISHER_CACHE_TOKEN_SECRET` may remain installed after this
release because Wrangler does not delete undeclared secrets during deployment. The
live-drift report identifies that one retired name without relaxing checks for any
other missing or unexpected secret. Its later deletion is a separate operator
change after the public delivery release is verified.

## GitHub Action

**Workflow**: [`.github/workflows/deploy-main.yml`](../.github/workflows/deploy-main.yml)

A merge to `main` does not deploy. The workflow runs as a release train: an hourly schedule polls,
and it also runs by hand on `main` (see
[Departing early or after a missed departure](#departing-early-or-after-a-missed-departure)). GitHub
fires this repository's schedules late and irregularly (7 to 20 hours late in December 2026), so the
cadence lives in the gate. For a scheduled run's first attempt, `release_gate` ends the run green
without reading production when it starts outside 01:00 to 12:00 UTC, and after the checks below it
also ends it green when another run of this workflow on `main` ran its `deploy` job (green or red)
since that day's window opened. A scheduled run that cannot read a production health endpoint, or the
Actions API for that lookup, fails the gate instead of guessing. A dispatch or a rerun skips all three
rules. A window that gets no fire from GitHub moves the train to the next day. So every merge since the
last release rides the next departure, a day's merges ship together as one release, and a day with no
merge has none. A scheduled run that fails in any job opens or comments on the open `release-train`
issue. Its `release_gate` job runs first and reads the commit each production Worker reports on `https://dune.zone/__play/health` and
`https://dune.zone/__asset-publisher/health`. The run ends green without deploying when either Worker
already reports a later commit than the run's. On the run's first attempt it also ends green when
both already report the run's own commit and an earlier run of `deploy-main.yml` for that commit
finished green, which the gate reads from the Actions API with the job's `actions: read` token. The
run asking is left out of that list, and a run still queued or in progress has no conclusion yet, so
it does not count. On a dispatch or a rerun, an endpoint that does not answer, a commit git cannot
place, or an Actions API answer the gate cannot read lets the deploy go ahead. Only the gate's answer `false` skips the
`deploy` job, so a missing answer deploys too, and a gate job that fails ends the run red without
deploying. In every other case the `deploy` job runs:

1. Install dependencies, then verify schema-narrowing prerequisites
   (`migrations:narrow-check`). This runs *before* the Convex deploy and blocks
   it.
2. Deploy Convex and run required migrations. Since Convex 1.47, `convex deploy` exits before
   pushing when it would create or change an index on a table of 100,000 documents or more, because
   CI cannot answer its confirmation. Stage such an index (`staged: true`) and enable it in a later
   release once it has backfilled.
3. Create `admin_settings` when absent, with pickup disabled and the checked-in
   Renderer revision map. Existing settings are unchanged.
4. Validate the exact Worker release contract.
5. Check generated Worker bindings and typecheck the release.
6. Regenerate and verify generated output, meaning images (`verify:images`),
   vectors (`verify:vectors`) and OBJ pieces (`generate:objs`), then log the
   output digest.
7. Build the SPA and capture bundle once with the production Convex URL.
8. Remove raster copies served from R2. Check the final
   Static Assets file count and reject generated-source drift. Local rehearsals keep the raster
   copies because their buckets start empty.
9. Dry-run both Worker releases with their exact checked-in configurations.
10. Deploy the private game Worker first. Require its exact tagged version to be active, then verify
    its bound SQLite namespace, configuration and lack of public ingress before deploying the publisher.
11. Publish the release's raster variants before it goes live (#1888). The job mints a one-off
    `MEDIA_PUBLISH_TOKEN`, installs it on the live publisher Worker, then runs
    `bun run media:publish --await-token`.
    This probes authentication with invalid JSON, which cannot write a release record, and waits up to
    one minute for the new bearer to reach the Worker. A secret update succeeded before the previous
    token stopped serving requests in the #2037 reproduction; the new token became usable after 9.4
    seconds. An unexpected refusal stops the check, and a token that never becomes usable fails at
    the deadline. Once ready, `bun run media:publish --rotated-token` uploads the
    variants R2 lacks to `/m`. It HEADs only the variants the `media-verified-*` Actions cache has not
    already proved: R2 objects are create-only, so a proved variant stays stored, and a cache miss
    HEADs them all. A failure here leaves the
    previous release serving; see [Media runbooks](./technical/media-runbooks.md).
    During that command's first minute, a write that reaches a stale bearer rechecks readiness and
    retries the identical write. That window is shared by the whole command, and ordinary publishing
    without `--rotated-token` still refuses an unauthorized request immediately.
12. Deploy the publisher, then wait for Cloudflare's control plane to report its tagged version as
    the active deployment, reading the deployments list every ten seconds for up to twenty minutes,
    then smoke the workers.dev and `dune.zone` health endpoints. The game health request goes through
    `https://dune.zone/__play/health` and must report the merged SHA, matching tag and control-plane
    version ID with `Cache-Control: no-store`. The publisher's service binding can reach the previous
    game version for some seconds after the control plane reports the new one active, so the smoke
    reads the endpoint up to twelve times, five seconds apart, and fails only when the last read is
    still wrong. The complete deploy job allows 120 minutes for both bounded active-version gates,
    migrations and release work.
13. A `storybook_build` job, running beside the deploy job after the same gate, builds and verifies the
    secret-free Storybook artifact. Once the deploy job has finished, steps 14 to 16 included, `storybook_deploy` deploys that
    artifact to `storybook.dune.zone` and smokes its manager, page index, preview entry, CSP, and shared
    public assets. It waits because Storybook proxies `/m`, `/image`, `/web` and `/published` to
    `dune.zone`, which must already serve this release's media. A failure in either job fails the run.
14. Read the stored Renderer revisions. If any checked-in revision is higher,
    activate all higher revisions in one mutation and schedule bounded
    regeneration scans. CI does not wait for scanning or capture.
15. Set Convex Auth `SITE_URL` to `https://dune.zone`.
16. Verify the published variants and mark the release deployed in the media ledger
    (`media:publish --verify`, then `--deployed`). The verify downloads only the entries the
    `media-verified-*` Actions cache has not already proved, plus a random sample; `--verify --all`
    or deleting that cache forces a full check.
17. A follow-on `dev_rebuild` job (`needs: [release_gate, deploy]`) pushes main's functions to the
    dev deployment, and when the data needs rebuilding, reloads it from a fresh anonymised snapshot,
    never from raw production; see [`dev-rebuild.yml`](../.github/workflows/dev-rebuild.yml) and
    [Anonymised snapshot](#anonymised-snapshot). It measures its change range from the release
    production served before the run, as `release_gate` read it.

The revision step rejects a checked-in value lower than production. Equal values
are a no-op. A revision activation stores the new values before scheduling scans,
so ordinary saves and later scans share the same job-coalescing behavior.

Wrangler receives only the Cloudflare deployment credentials. Its checked-in
configuration remains the deployment contract; CI only overrides `GIT_SHA` with
the merged commit SHA.

## Departing early or after a missed departure

A departing scheduled run deploys the commit `main` points at when it starts, which carries every merge since
the last release. GitHub runs a schedule from the default branch only and documents that a fire can be
delayed or dropped under load, so a departure can come late or not at all; a dropped one moves that
day's merges to the next day's departure.

To ship now instead, because a fix for the live site cannot wait or because a departure went missing,
check that no deploy run is queued or in progress and compare production with `main`:

```sh
gh run list --workflow deploy-main.yml --status in_progress
gh run list --workflow deploy-main.yml --status queued
curl -s https://dune.zone/__asset-publisher/health | jq -r .identity.gitSha
gh api repos/ndelangen/dunezone/commits/main --jq .sha
```

If the two commits differ, deploy `main` by hand:

```sh
gh workflow run deploy-main.yml --ref main
```

The dispatched run deploys the commit `main` points at when you dispatch it, so it also carries every
other merge waiting for the train. It also counts as the day's departure when it runs inside that day's
window. GitHub disables a schedule after 60 days without repository activity; re-enable it
under Actions > Deploy production.

Do not recover by rerunning an earlier deploy run. A rerun keeps that run's `GITHUB_SHA`, so it
redeploys that older commit rather than `main`'s tip. "Re-run failed jobs" keeps the gate's first answer
and deploys the older commit even over a later release. "Re-run all jobs" asks the gate again, which
stops the run once production has a later commit.

To finish a deploy that failed partway, for example a smoke that failed after both Workers went out,
rerun that run. "Re-run failed jobs" picks up at the failed job: after a failed Storybook deploy it
reruns just `storybook_deploy`, and after a failed Storybook build it reruns the build and then the
deploy. The built Storybook is kept for seven days, so a later deploy-only retry needs "Re-run all
jobs" or a new run. "Re-run all jobs" deploys the commit
again from the start, because the gate stops a commit production already has only on a run's first
attempt. A dispatched or scheduled run is a first attempt: while both
Workers report that commit, it stops at the gate only if an earlier run for the commit finished
green, and otherwise deploys it again from the start, which finishes the release too.

When two runs for one commit queue in the `deploy-production` group, such as a dispatch behind a
scheduled run, the second starts after the first one finishes. Before the train, on 2026-10-01, a
duplicated push event for #1618's merge started runs 36923609357 and 36923879225 this way. The first deployed both Workers and failed at "Deploy isolated Storybook" on a
Cloudflare API error (code 10500), and the second stopped at the gate because both Workers already
reported the commit. Storybook, the Renderer revision activation, `SITE_URL` and the dev rebuild
waited for a manual "Re-run all jobs" on the first run. A second run in that position finds no green
run for the commit, so it deploys. A run for the commit that is still queued or in progress when the
gate reads the list, such as a rerun waiting behind the run asking, does not count: the run asking
deploys, and the waiting run deploys again when it starts, unless it is a first attempt and the run
before it finished green, in which case it stops at its own gate.

## Recovering from a dashboard edit to `dunezone-game`

Every scheduled deploy runs `wrangler deploy --strict` for `dunezone-game`. When the Worker was last
changed outside wrangler (adding a secret or variable in the dashboard creates a new version),
wrangler compares the checked-in config with that version and, under `--strict` in CI, aborts when the
checked-in config modifies or removes anything in it; an added field alone does not abort. `GIT_SHA` always changes, so every deploy fails at "Deploy exact game Worker release"
until one deploy replaces the dashboard version. Both Workers keep serving the last good release
meanwhile, but `Deploy Convex` and its migrations run before that step, so Convex is already on the
new commit: recover promptly. This happened on 2026-10-01: setting `ALERT_EMAIL_TO` in the
dashboard blocked run 36934067755, and dispatched run 36937790739 recovered it.

To recover, dispatch the workflow on `main` with the override, which drops `--strict` for that one
game deploy (Actions > Deploy production > Run workflow, tick `replace_dashboard_game_config`):

```sh
gh workflow run deploy-main.yml --ref main -f replace_dashboard_game_config=true
```

Dispatch after a scheduled run has failed this way: `release_gate` stops a dispatch whose commit an
earlier run already finished green. Without `--strict`, wrangler accepts every remote-conflict
prompt for that deploy, not only the dashboard diff, so dispatch it only for this case. Secrets
stay: Cloudflare's Wrangler configuration docs say wrangler does not delete secrets unless
`wrangler secret delete` runs. Scheduled runs stay strict.

Avoid editing `dunezone-game` in the dashboard. Wrangler also refuses a strict deploy after an edit
through the script API, and whether `wrangler secret put` counts as one has not been checked. The
publisher and Storybook deploys use `--strict` too and have no override yet.

## Publication controls

`admin_settings.publication_pickup_enabled`, which `convex/publicationAdmin.ts` reads and writes
as `publicationPickupEnabled`, is the sole pickup switch. Administrators toggle it at `/admin/jobs`.

The Worker reads the value once at the start of each Cron invocation. Turning it
off therefore:

- prevents that and later invocations from leasing pending jobs;
- does not cancel already leased work; and
- does not prevent expired jobs from being reset to pending.

The same page shows stored Renderer revisions and paged job status. It requires
`users.isAdmin === true`, and the page reads that from the session before it asks for any job data:
signed-out visitors see the sign-in prompt, and authenticated non-admin users see the "You cannot
view publication jobs" refusal. `publicationAdmin:listing` is an `adminQuery`, so it refuses anyone
else who calls it directly.

## Pull-request Cloudflare drift guard

`.github/workflows/cloudflare-live-drift.yml` compares production Cloudflare state
with trusted `main` on every pull request. The expected config (`workers/publisher/wrangler.jsonc`,
`workers/game/wrangler.jsonc`, `infra/cloudflare-live-contract.json`) comes from the commit production
reports on `/__asset-publisher/health`, because a merged config change waits for the release train;
main's files stay when that commit cannot be read or fetched. The audit script is always main's, so a
pull request that changes the contract's format together with the script dispatches the train right
after it merges; until then every other audit would read production's old format with main's script. It runs on `pull_request`, because GitHub
blocks `pull_request_target` in public repositories from 2 December 2026. It checks out
the base branch, not the pull request head, so the audit script is always main's. A fork
pull request gets no secrets, so its audit fails; open such a change from a branch in this
repository instead.

Configure `CLOUDFLARE_READ_API_TOKEN` with only:

- Workers Scripts Read;
- Queues Read; and
- Workers R2 Storage Read.

Do not reuse the write-capable deployment token. The drift script performs only
authenticated `GET` requests and checks the Worker Custom Domain, bindings, active
secret names, Cron schedule, repository-owned Queue inventory, and private R2 state
declared in `infra/cloudflare-live-contract.json` and
`workers/publisher/wrangler.jsonc`. It reports the one retired cache-token secret
while it remains installed; every other missing or unexpected secret still fails
the audit.

The same audit checks the publisher's exact `GAME_SERVICE` target and the game Worker contract in
`workers/game/wrangler.jsonc`. It compares the bound namespace ID with Cloudflare's complete namespace
inventory, requiring one `GameRoom` namespace owned by `dunezone-game` with `use_sqlite: true`. It
requires the `ALERT_EMAIL` `send_email` binding, which ships with every deploy, and allows
`ALERT_EMAIL_TO`, `VIDEO_ALERT_SECRET_SHA256` and the three `BUG_REPORT_GITHUB_*` secrets as game
secrets, which may be missing because they are set by hand. It rejects any other game secret, and schedules, Custom Domains, routes, workers.dev or preview ingress. The
deploy runs the same game audit in its `Require active game Worker before binding publisher` step.
Namespace inventory uses Workers Scripts Read; no storage contents or secret values are read. A successful
configuration/health check proves deployment wiring, not multiplayer behavior; Stage B's real
Auth, command, projection and browser tests remain separate delivery evidence.

## Anonymised snapshot

`.github/workflows/anonymised-snapshot.yml` runs once a week and on manual dispatch, from `main`
only, in the `production` environment (#1559). Its one step runs `scripts/anonymised-snapshot.ts`,
which exports production the way `dev-rebuild.yml` does, anonymises the export through
`scripts/snapshot-anonymise.ts`, and scans the written snapshot. Its schedule ticks daily, and
`scripts/snapshot-refresh-due.ts` skips every tick after the first run that succeeds since Monday 00:00 UTC,
so a run stopped by a failed release recovers the next day. A manual dispatch always runs.
Cloud dev reloads from the snapshot only when no successful run reloaded it in the last 25 days
(`devRefreshDue` in the same script, which reads each run's reload step), so every fourth week, and
on a manual dispatch. A reload that fails stays due until one succeeds.
The reason: a reload replays every required migration over the whole snapshot, which
read 160 to 190 MB of dev database I/O each week in November 2026, about a third of the month's
Convex usage (Norbert, 22 November 2026). Cloud dev data can therefore be up to four weeks old; the
local snapshot artifact stays weekly.
The script reads the raw export into memory and deletes it before anonymising, whether the read
succeeded or not, and the job's last step deletes its directory whatever happened before.

The step summary gives the leak scan result, then each table with its policy, its rows in and
out, and the field names the snapshot keeps. It never shows a value, because Actions logs on this
repository are public.

The upload step runs when `SNAPSHOT_UPLOAD` in the workflow is `"true"`, which it has been since
Norbert approved it after a dry-run report on 30 September 2026 (#1559). It uploads the snapshot
file alone as the `anonymised-snapshot` artifact, kept for eight days (Norbert, 18 October 2026: weekly runs, so local data can be up to a week old), which any signed-in GitHub
account can download. Setting the value back to `"false"` makes every run a dry run again.

Two consumers load the snapshot, and both check the file before they clear or import anything.
They refuse a file without the anonymiser's manifest, with row counts that differ from it, without
rows in `factions`, with anything besides the placeholder owner's row in `users` or `profiles`,
with any other table the policy does not keep, or with a leak scan finding. So neither can load a
raw export, or a file the snapshot rebuild contract would reject after the import:

- `dev-rebuild.yml` runs `scripts/anonymised-snapshot.ts` itself when dev's data needs rebuilding,
  in the same job and without uploading anything, so it never waits on or reads the public
  artifact. The production key reaches that step alone. The next step, holding only
  `CONVEX_DEV_DEPLOY_KEY`, runs `provision dev --stage data --snapshot-file` on the written file: it
  clears dev, pushes main's functions, imports the snapshot with `--replace-all`, checks the snapshot
  rebuild contract in [`convex/lib/provisioningContract.ts`](../convex/lib/provisioningContract.ts)
  and runs the migration guards, which rebuild the migration state and aggregates the snapshot
  leaves out. The last step deletes the job's directory whatever happened before. Dev keeps no
  account from production, so everyone signs in to dev afresh after a rebuild; see
  [Keeping the cloud dev deployment usable](./README.md#keeping-the-cloud-dev-deployment-usable).
- `bun run app:dev --local --data=snapshot` downloads the newest artifact the job uploaded from
  `main` and deletes the download once it is imported, or loads the file `--snapshot-file` names;
  see [Disposable local app development](./README.md#disposable-local-app-development).

Production stays the only raw copy. No command imports a raw export outside production, and the
only command that exports production is the job's script, which needs `CONVEX_PROD_DEPLOY_KEY`
rather than a Convex login.

## Migrations on every `main` deploy

After `bun run convex:deploy`, the workflow runs `bun run migrations:deploy`. This
starts and waits for all widen migrations listed in
[`convex/migration-guards.json`](../convex/migration-guards.json).

For a breaking Convex change, follow
[`docs/convex-migrations.md`](./convex-migrations.md):

1. Widen schema and deploy compatible reads/writes.
2. Run bounded production migrations.
3. Verify zero unmigrated rows remain.
4. Narrow schema and remove temporary compatibility code later.

Release 1 of the Publication cutover intentionally does not migrate legacy
publication rows. The new tables start clean, and a later Renderer revision bump
is the one supported way to request fresh captures.

## Post-deploy observation

After a publisher release:

1. Require health smoke to report `maxItems: 20`, schedule `*/5 * * * *`, the
   current Renderer identity, and the merged full Git SHA.
2. Check a known generic public asset through its bare URL, arbitrary queries, and
   legacy `v` query. Require the same current ETag and `Cache-Control: no-cache`, then
   require `304` for `If-None-Match` with that ETag.
3. Confirm the Cloudflare dashboard shows one `*/5 * * * *` Cron.
4. Open `/admin/jobs` as an administrator and confirm the pickup switch has the intended
   value and no unexpected error jobs appeared.
5. Observe an `asset_publisher_cron` event. With pickup off, expect a disabled
   result after expiry recovery. With pickup on and no eligible jobs, expect an
   empty result without a Browser session.
6. If higher revisions were activated, observe the asynchronous job count grow and
   drain. CI intentionally does not wait for this work.

## Application smoke test

After each production deploy:

- Confirm the site loads and routes resolve.
- Verify OAuth login (Google and Discord).
- Verify profile bootstrap/update works.
- Verify faction and ruleset create/update flows.
- Verify FAQ create/question/answer flow.

## Generated images

`public/m/**`, `public/image/**` and `public/web/**` are generated from the raster originals by
`scripts/generate-images.ts`, apart from the committed files named in `COMMITTED_WEB_FILES` (see
`src/shared/assetRules.ts` for that list and for the per-category rules). The originals are not in
git (#1888): `media/raster.lock.json` records each by SHA-256, and R2 holds the bytes behind
`/__media/src/<sha256>`. Every encoded variant is content-addressed as
`<src20>.<recipe10>.<ext>` in the variant store: `.cache/media/local` on CI, and one store per
machine (`~/.cache/dunezone/media/v`, or `MEDIA_STORE_DIR`) everywhere else, so every worktree on a
machine shares what any of them fetched (`scripts/lib/media-store.ts`). The originals work the same way:
`media:sync` keeps each one by SHA-256 in `~/.cache/dunezone/media/src` and clones it into a worktree's
`media/` from there, so a new worktree downloads nothing another worktree already has. A store that is missing many
variants fills from the deploy's variant packs first, which takes about 17 requests (see
`workers/publisher/README.md`).

CI restores that store from the Actions cache (`media-variants-<encoder>-*`), keyed on the lock, the
rules, the generator, `scripts/media-variants.ts` and the versions sharp reports; vectors and the
rest of `bun.lock` stay out of that key. A miss restores the closest earlier store. The generator
then downloads any missing variant from `https://dune.zone/m/` (`MEDIA_FILL_ORIGIN`), keeping it only
when it matches its integrity headers, and encodes only what is still missing, fetching that
original from R2 and checking it against the lock. Jobs check out the whole tree, whose
`media/image` now holds only provenance notes; the sparse checkout that left it out (#1923) made
checkout a blob-less partial clone with an unretried lazy fetch (#2605). CI verifies the generated tree structurally
(`bun run verify:images`) without re-encoding to compare bytes. A PR that adds an original to the
lock must have uploaded it first with `bun run media:sync`; the blocking `media:gate` step fails
otherwise. The
renderer identity in `workers/publisher/renderer-manifest.generated.ts` (schema
v2) hashes those same ingredients plus the capture code and PDF contract, with
per-component digests so a deploy log can attribute an identity change to
sources, toolchain, code, or contract. An identity change recaptures nothing by itself: only raising
a number in `src/shared/asset-publishing/renderer-revisions.ts` does.

### Browser JavaScript budgets

The minified app and publisher capture builds enforce a 500,000-byte limit per emitted JavaScript
file. `scripts/lib/browserBundleBudgets.ts` checks final minified bytes, including JavaScript emitted
as static assets. Unknown oversized files fail the build. The plugin uses each environment's resolved
`build.minify` setting. E2E coverage builds deliberately use `--sourcemap --minify false` for accurate
V8 coverage mapping, so those unminified files are outside the delivery budget, even in production
mode. Production release builds retain minification and the same enforced limits.

The script every page loads before it hydrates, the browser entry and every chunk it imports statically, has a
budget of its own: 1,250,000 bytes, measured at about 1.16 MB. The same check fails the build when jsts, Three or
sql.js lands in that closure, since only lazy pages use them. A route file's import that only a type names once leaked
the game table's code into it; `vite.config.ts` sets `oxc.typescript.onlyRemoveTypeImports: false` so such imports drop.

The startup chunks hold every module the entry reaches through static imports, used or not, so one stray import in a
route definition or the root ships a whole data module to every page. Route loaders split into a chunk of their own,
fetched alongside the page's component chunk (`codeSplittingOptions` in `vite.config.ts`, and `['loader']` as its own
group in a route's own `codeSplitGroupings`). The build fails when a page data module under `src/app/db/` reaches the
startup chunks. A local function
that a route file names only in a type (`ReturnType<typeof useThing>`) stays in the route definition with its imports,
so move such a function to a co-located module and derive the type from the import, which the build drops. The theme configures components with a typed `extend` of its own, not
`Checkbox.extend`, which would import each component it styles.

Four payloads have separate limits:

| Payload | Measured bytes | Limit | Identity check |
| --- | ---: | ---: | --- |
| Three WebGPU, nodes, core (and TSL) | 1,148,985 | 1,175,000 | Only Three's prebuilt WebGPU modules, at least core, webgpu and nodes, with no application modules |
| Draco decoder | 719,410 | 740,000 | Bytes match an installed Three decoder |
| sql.js asm.js build | 1,359,668 | 1,400,000 | The sql.js build alone in its chunk |
| Browser-local Convex worker | 1,158,751 | 1,200,000 | The `convexStorybook_worker` file name; Rolldown 1.5 bundles the worker as one file |

The WebGPU runtime is already distributed as prebuilt modules. The Draco decoder is copied vendor
JavaScript. Their larger budgets preserve the renderer's module resolution. The client build's `three` chunk group
(`THREE_BUILD`, shared with the budget) holds Three's WebGPU modules together, whichever chunks import them. The build reports each
verified payload and its budget. Vite's own 500 kB advisory is switched off (`chunkSizeWarningLimit`), because these
budgets already fail any oversized client chunk.
A dependency upgrade that changes these identities or exceeds a budget needs another measured review.

Client chunks import each other through an import map (Vite's `build.chunkImportMap`): each import names a key
without a content hash, and the map points it at the deployed file. A release therefore
renames only chunks whose code changed; before, one changed chunk renamed every chunk that imported it, directly or not
(237 of 735 files for a one-component change). Googlebot's renderer keeps fetched files by URL, so stable names leave
its daily allowance for pages. `scripts/lib/chunkImportMap.ts` hands the map from the client build to the server build,
and the server entry (`src/app/routes/server.ts`) writes it first into every HTML document's `<head>`, ahead of the preloads
React hoists: SSR pages, prerendered tool pages and the SPA shell alike. The client build fails if a stylesheet ends up
loaded by nothing, which is what the bare Rolldown flag (without Vite's option) did to every lazy chunk's CSS.

Icons that two or more chunks use share one `lucide` chunk (~70 kB), so a page requests its icons once.
Icons only the media route's Lucide gallery (`LucideIcons.tsx`) uses go to `lucide-catalogue` chunks that only
that gallery loads. This relies on `LucideIcons.tsx` being the only importer of the whole catalogue: a second
one would move every icon into the shared chunk. The Rulebook capture validation graph uses a bounded,
entry-aware chunk group.
The client build marks TypeScript under `src/shared`, `src/app/db` and `src/app/ui` side-effect free
(`APP_MODULES_WITHOUT_SIDE_EFFECTS` in `vite.config.ts`), so schema and component modules a page never
uses stay out of its bundle. A module there must not rely on running just because it is imported.
Capture builds resolve static URLs against `public/` with `copyPublicDir: false`; the existing
publisher assembly supplies those files once. Generate vectors as well as images before comparing
asset counts or unresolved-URL warnings.

The build's plugin timing report remains useful evidence. React Compiler and TanStack transforms
account for most callback time; no filter hides those reports. Vite's development advice about the
header's relative `public/video` imports also remains. Those imports deliberately produce matching
hashed URLs in browser and SSR builds; changing them to `/video/` would lose immutable delivery.

Wrangler also reports one ignored bare `lucide-react` import in the generated SSR router. Route
splitting leaves that import after removing unused UI bindings. Lucide declares `sideEffects: false`,
and Wrangler drops it while preserving the named icon imports used by server-rendered routes.
The advisory remains visible; bundling all Lucide icons into the SSR output only to remove it
would add unnecessary intermediate code.
