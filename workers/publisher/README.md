# Scheduled asset publisher

The production Worker runs one `*/5 * * * *` Cron. Convex owns the durable
Publication jobs; the Worker only picks up work, renders it with the one deployed
Renderer, stores the result, and reports success or failure.

At the start of each invocation, Convex:

1. resets expired `in_progress` jobs to `pending` and increases their attempt count;
2. reads the administrator pickup switch once; and
3. when pickup is enabled, leases at most twenty pending jobs.

Turning pickup off only prevents new jobs from being leased. It does not interrupt
an invocation or capture already in progress. Expired work is recovered even while
pickup is off.

The Worker reuses matching captures and opens Chromium on the first miss. It
checks image dimensions and PDF size before publishing.

The Worker stages table JPEGs privately under `pending-table-images/` and asks
Convex to accept the revision. Only then does it archive the final bytes and
record their hash on the current image or the pinned leader's file marker.
A conditional write protects a newer image. Rejected captures leave the old
public file in place. If the reply or write fails, a later run checks staged
images after the five-minute job lease and a 30-second grace period. Convex
confirms the accepted token before recovery publishes a file. Pending images
wait for recovery without spending another attempt on the same job. Cleanup
removes only the temporary copy. If R2 cannot list the reservations or more
than 64 remain after recovery, the Worker postpones new captures until a
later run can tell Convex which images to skip. Rulebook jobs run separately.

Successful completion updates `publication_assets` and deletes only that job. If a
save happened while the capture was in progress, its coalesced pending successor
remains for a later Cron and captures the newest saved data. A failure or expired
lease increases `attempt_counter`; the tenth failed attempt changes the job to
`error`.

The same Cron handles one preparing Rulebook HTML artifact before it leases Browser
capture work. Convex projects the frozen Edition into the shared render document,
and the Worker renders that document to static HTML without hydration or client
JavaScript. The first successful write owns the Edition's permanent R2 key. A
retry may reuse those bytes only when the stored artifact identity, byte length,
and content digest all match.

Worker source does not import the browser-only game renderer. `publisher:assets`
compiles that renderer and its stylesheet into a generated runtime module, verifies
the module's complete static document, and then bundles it through Wrangler's
module alias. The generated runtime bytes are part of Renderer identity.

The Worker uses one executor secret for its Convex calls. Browser capture uses the
opaque job ID to read the protected embedded render payload. The executor secret is
not checked in.

## Raster originals

`/__media/src/<sha256>` is the store for raster originals in the private
`dunezone-media-src` bucket (#1888). `GET` and `HEAD` need no credential and serve
only what ingest stored, with `X-Media-SHA256` and `X-Media-Bytes` as the integrity
contract. `PUT` is the maintainer-only ingest: it takes the `MEDIA_UPLOAD_TOKEN`
Worker secret as a bearer token, re-hashes the body, accepts only PNG or JPEG, and
creates the object only if it is absent, so an identical re-upload answers 200 and a
disagreeing stored object answers 409. Until the secret is set with
`wrangler secret put MEDIA_UPLOAD_TOKEN`, ingest answers 503 and reads still work.
`bun run media:backfill` uploads every original the lock lists, and
`bun run media:backfill --verify` downloads each one back and compares it with the
lock. `bun run media:sync` is the authoring command over the same endpoint: it
downloads originals missing locally and uploads new or changed ones before writing
the lock.

## Raster variants

`/m/<src20>.<recipe10>.<ext>` serves encoded variants from the
`dunezone-media` bucket, stored at `v/<src20>.<recipe10>.<ext>` (#1888). `src20` is
the start of the original's SHA-256 and `recipe10` names the encoding recipe, so a
URL never changes meaning and every hit is served `immutable`. Each variant carries
its output SHA-256 and byte length as `X-Media-SHA256` and `X-Media-Bytes`; a stored
variant without them answers 502 instead of an unverifiable body. Any other path
under `/m`, including the bare namespace, answers an uncacheable JSON 404 rather
than app HTML. A name R2 lacks is served from the release's own `m/` static files
when it bundles one (local and CI Workers have empty buckets), without integrity
headers, so the deploy's parity check still catches a variant that was never
published. `resolveAsset` emits these URLs for every locked raster (#1888 step 5);
the legacy `/image/...-<tier>.<ext>` paths keep serving for URLs already issued.

Legacy raster URLs, `/image/...` and `/web/...` at a canonical name or a `-small`,
`-large` or `-print` tier, run through the Worker too. A URL the raster lock lists
answers 200 from the variant it stands for in R2 (the capped `canonical` re-encode for
a canonical name, using `MEDIA_CANONICAL_RECIPES` in the committed map), cached for an
hour rather than immutably, because the lock can point the URL at a new original. Any
other file under those prefixes, such as a committed SVG or a raster not yet published,
comes from the release's static files, and the SPA fallback's HTML answers 404.
Rulebook illustrations load artwork through the same path.
If the R2 read fails, a bundled static copy can still answer the legacy URL.
Without that copy, the request answers 503 with `Cache-Control: no-store`, so an outage is not mistaken for a missing image.

`PUT /m/<name>` is the only way in. It takes `MEDIA_PUBLISH_TOKEN` as a bearer
token, checks the body against the image type its extension names, and creates the
object only if it is absent. An identical re-publish answers 200, and a stored
variant with different bytes answers 409 and is never overwritten. Each production
deploy mints a fresh random token, installs it on the live Worker with
`wrangler secret put`, and runs `bun run media:publish` through that Worker before the
new release deploys with the same token (`--secrets-file`). The production release
carries no raster copies (`bun run publisher:omit-static-rasters`, #1888 step 7b), so every
variant it names is in R2 before it goes live. After the deploy,
`bun run media:publish --verify` checks that `/m` and the legacy URL serve the stored
bytes. It downloads every entry no earlier deploy proved plus a random sample of 128 of the
rest, and the deploy keeps the proved entries in the Actions cache (`media-verified-*`);
`--all` downloads every entry. Publishing uses the same record and asks R2 only about the entries
it lacks, since R2 objects are create-only and a proved entry stays stored; `--all` asks about
every variant. The monthly media report (`bun run media:gc`) watches that assumption: it fails when
a variant any release record lists is missing from the bucket listing or stored at another size. [`docs/technical/media-runbooks.md`](../../docs/technical/media-runbooks.md)
covers a deploy that stops here. No person holds the token. Local and CI Workers keep the
raster copies, because their buckets are empty.

## Media release ledger

`dunezone-media-releases` holds one immutable record per release at
`releases/<commit-sha>-<run-id>.json` (#1888). Each record lists every variant the
release serves, with its key, source SHA-256, output SHA-256 and byte length, and
retention keeps everything any record names. `PUT /__media/releases/<release-id>`
writes the `prepared` record and `PUT /__media/releases/<release-id>/deployed` the
`deployed` marker, which names the record's SHA-256 and is refused until the record
exists. Both take `MEDIA_PUBLISH_TOKEN`, create the object only if it is absent,
answer 200 for an identical repeat and 409 for different contents. There is no read
route: the ledger is read with wrangler. The deploy writes the record with
`media:publish` (`MEDIA_RELEASE_ID` set) and the marker with `media:publish --deployed`.

## Variant packs

The same bucket holds variant packs for local setup (`media-pack.ts`). After marking the
release deployed, the deploy runs `media:packs`, which groups every variant by the first hex
digit of its name into 16 packs of about 15 MB. Each pack is stored at
`packs/<sha256>.bin`, along with the index `packs/latest.json`, which lists each variant's
offset, length and SHA-256. `GET /__media/packs/latest.json` and
`GET /__media/packs/<sha256>.bin` need no token. `PUT` takes `MEDIA_PUBLISH_TOKEN`. A pack is
created only if it is absent, and the index is refused while it names a pack that R2 lacks.
A fresh checkout's `generate:images` reads the packs that hold at least 16 of its missing
variants, about 17 requests in all, and fetches the rest from `/m`. Packs never decide what
production serves. Superseded packs stay in R2 until someone removes them by hand. Retention
reads only `releases/*.json`.

## Renderer revisions

There is one deployed Renderer for each asset type. A checked-in Renderer revision
is not a selectable Renderer version: increasing it tells Convex to enqueue fresh
captures for that asset type.

After the Worker has deployed and passed its release smoke, CI compares the
checked-in revision map with `admin_settings`. Higher checked-in values are
activated together and schedule bounded background scans. CI does not wait for
those scans or captures to finish.

## Runtime telemetry

Capture readiness waits for fonts, HTML images, SVG resources, and CSS artwork,
including generated content and masks. It rechecks resources after painting so
artwork added during loading also settles. A failed decode or an expired capture
deadline refuses publication. Decoding a URL is not proof that the element using
it painted it, so readiness also waits for Element Timing to report each visible
element's own background artwork, and refuses a capture whose artwork never
painted.

The scheduled handler emits one bounded `asset_publisher_cron` JSON event per
invocation. Completed events report job and Browser-session counts; failures contain
bounded diagnostics. Capture and public-delivery failures emit separate sanitized
events.

HTTP telemetry emits compact `publisher_request` records for every HTTP status of 400 or above,
every thrown handler exception, and every handler with at least 1,000 ms of runtime-clock elapsed time.
Other responses, including WebSocket upgrades, are sampled at 1%. Each record names its `reason`
and `sampleRate`, with the method, allowlisted route family, status, elapsed time, validated Ray ID
and release identity. Raw paths, query strings, cookies and request headers are omitted.
Timing ends when the handler returns; it does not measure streaming completion, WebSocket lifetime
or background work. Existing background-operation diagnostics retain their own failure coverage.
The deployed runtime clock advances only after I/O, so CPU-only delays can escape the threshold.
Use Workers Metrics and CPU profiling to investigate them.

Automatic invocation records are disabled. Cloudflare's log sampling stays at 100%, so it keeps
every application diagnostic and publishing result that the Worker emits. Workers Issues is enabled
for uncaught exceptions and failed invocations that application code cannot catch, such as platform
resource exhaustion. Consult Issues and Workers Metrics for those failures; compact request logs
do not replace the removed invocation records' full metadata.

`/__asset-publisher/health` is the no-store release identity endpoint. It reports
the twenty-job limit, Cron schedule, Renderer identity, Worker version metadata,
and deployed Git SHA used by release smoke checks.

Publications use a stable path such as
`/published/factions/<faction-id>/sheet.pdf`. The path always selects the current
object. Query parameters do not select a version: bare URLs, arbitrary queries,
empty or repeated `v` values, and legacy signed `v` values all resolve the same
file. The optional cache buster only changes the URL seen by a client.

The bucket stays private and contains one current object per published asset. The
Worker checks the current R2 ETag before reusing its query-independent internal
cache. Ordinary image responses allow one hour of browser caching. Revalidation
with a matching ETag returns `304`.

Play batches artwork lookups at `POST /published/files/resolve`. A TTS
starter asks for the same file addresses with `?files=1` on catalogue reads.
Larger sets return a page number and a snapshot hash. If a later page has a
different snapshot, the starter keeps the original URLs for the remaining files.
The Worker gives artwork up to eight seconds within the catalogue deadline and
keeps incomplete responses out of the cache. Logical paths identify the
pieces in saved games. The Worker hashes the final bytes after any conversion
and serves them at `/published/files/<sha256>.<extension>` with a one-year
immutable cache lifetime. OBJ downloads negotiate gzip. The file hash always
covers the decoded bytes. The monthly media report checks previous inventories,
saved references and the live starter against the R2 listing using read-only credentials.

The deployment archives generated table files from the live release before
replacing it and archives the new files after activation. During that handover,
the Worker can also serve a matching file from its own release. Keep the
`table-files/` objects in R2 across releases. A saved game may still need a file
that the current catalogue no longer lists. Rulebooks keep their edition
addresses so the Worker can check access on each download.

Rulebook HTML uses two public paths with different cache contracts. The permanent
`/published/rulebooks/<rulebook-id>/editions/<edition-number>/rulebook.html` path
serves immutable bytes with `X-Robots-Tag: noindex`. The revalidated
`/published/rulebooks/<rulebook-id>/rulebook.html` path resolves the highest ready
Edition on every request and supplies its canonical URL. A failed or preparing
newer Edition cannot move that selection backward, and a soft-deleted Rulebook is
not delivered even though its R2 bytes remain.

The Worker sends `X-Rulebook-Indexing: 1` when resolving the latest HTML or PDF.
Convex can then flag a starter Edition or test Ruleset for `X-Robots-Tag: noindex`.
Older Workers reject extra fields, so Convex omits the flag unless requested.
If Convex rolls back, the Worker still accepts the original response.

Administrators inspect jobs, change the pickup switch, and see Renderer revisions
at `/admin/jobs`. That route exposes no embedded `asset_data` and provides no manual job
actions.

## Local checks

```bash
bun run publisher:types
bun run publisher:types:check
bun run publisher:typecheck
bun run publisher:test
bun run publisher:assets
bun run publisher:assets:check
bun run publisher:font-regression
bun run publisher:capture-contract-regression
bun run publisher:dry-run
bun run publisher:manifest:verify-changed
bun run publisher:release:verify
bun run publisher:startup
```

`publisher:capture-contract-regression` serves the built capture bundle the narrow
Browser DTO in Chromium and verifies capture readiness, payload identity, physical
page bounds, corrupt-resource rejection, and the two-page PDF contract.

`publisher:release:verify` is the exact pre-PR publisher gate. It assembles and dry-runs the
unified Worker release, regenerates the Renderer manifest, and rejects an uncommitted manifest
change. The Renderer identity covers the capture bundle, renderer static assets, runtime closure,
and PDF contract. It deliberately excludes application-only SPA shell and hashed chunk files so
ordinary application UI changes do not create platform-specific Renderer identities.

The standard `bun run check` suite runs `publisher:manifest:verify-changed`. It compares the branch
with its main-branch merge base and skips the publisher build unless a Renderer-identity input
changed. The input classifier lives beside the manifest builder so the check includes capture
source, runtime files, static source assets, generators, and pinned toolchain versions. When an
input changed, the check runs the publisher dry-run and fails if that regenerates the tracked
Renderer manifest. The failure prints the exact rebuild and commit instructions.

The pull-request publisher job runs the same command on Linux with the production Convex URL.

The protected `main` workflow deploys Convex, initializes absent Publication
settings, builds and deploys the Worker with the merged Git SHA, smokes both public
origins, then asynchronously activates only higher checked-in Renderer revisions.
It never pauses current work and never selects an older Renderer.
