# Local and hosted multiplayer load runs

The status of the load work, its spending limit and each hosted batch's approval are on
[Prepare bounded hosted runs for the full multiplayer matrix](https://github.com/ndelangen/dunezone/issues/1164).

## Run a bounded probe

```sh
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile baseline
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile separated --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-case peak --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-case reconnect --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-case trace --load-max-bytes 536870912 --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile separated --load-case trace --load-max-bytes 536870912 --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-case multitab --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile baseline --load-case slow --load-max-bytes 536870912 --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-case browser --load-max-bytes 536870912
```

Run these sequentially. Each invocation owns one temporary backend and one test game. The first
build creates local app assets; `--skip-build` is for protocol runs only, because those assets still
refer to the first invocation's backend. Browser measurements require a fresh build for their
backend. `--backend-binary /absolute/path/to/convex-local-backend` can use the pinned cached backend
instead of downloading it. The default download verifies its checksum.

The stack starts a disposable loopback backend with synthetic Password accounts. It deploys the
checked-out Convex code there and starts local Workers through the existing publisher service
binding. It imports no production snapshot, uses no hosted deployment credentials and never changes
the shared development deployment. Admission with seat passes, command validation, persistence
and recipient delivery use the existing application path. An admitted player's room calls Convex
only for its seat-limit read, so a load run's Convex traffic comes from admissions, directory
summaries and the catalogue. Its queries and mutations may
run longer than a hosted deployment allows, as [Local checks](play-hosted.md#local-checks)
describes, so a function that would stop at the hosted limit can finish in a local run.

The stack runs the coordinator under Node 22 or later from the bundle that
[`scripts/play-load/bundle.ts`](../../scripts/play-load/bundle.ts) writes.

The runner accepts explicit `http://127.0.0.1:PORT` origins by default. The separate hosted preparation path below requires a private run file and a deployment-scoped key.
Synthetic fixture creation also enforces the isolated-backend guard. The profile is not stored
with the game. For `stacked` and `separated`, the local stack runs the game Worker's load entry,
[`workers/game/load-entry.ts`](../../workers/game/load-entry.ts), with the profile in its
`LOAD_PROFILE`. A hosted activation names the profile in its cell. Every fixture that Worker
provisions seats the load players on that profile. The production Worker never imports the entry,
and the baseline runs the production Worker.
The browser case opens the provisioned fixture at the ordinary game address, `/play/<slug>`, and
reads its access through the same game query every page uses. Fixture creation is a guarded
internal test control that refuses a second live game on the hosted load backend and cannot run against production.

## Fixture and workload

[`loadWorkload.json`](../../src/shared/play/loadWorkload.json) records the versioned workload.
The baseline keeps six pieces, 17 items and the original two player seats. Its smoke adds one
observer and one secondary player tab. It is not the expanded audience.

Both expanded arrangements take their audience from `players`, `observers` and `secondaryTabs` in
`loadWorkload.json`.
The runner asserts distinct users and seats, observer roles and shared seats for secondary tabs.
Their 750 item identities are the same. The stacked arrangement has 294 pieces; the separated
arrangement has 750. The synthetic pieces occupy a dense area of the table, with a clear position
for the action piece. This layout is provisional and is not real catalogue or device acceptance.

Every room, loaded or not, allows a total of `TABLE_SECTOR_COUNT` (18) simultaneous carries, and
at most one per connection. A reset rebuilds the hosted fixture's table, so the runner never
resets a load fixture. A restart retains the room's configuration and saved contents. The live fixture is not selected or modified by these controls.

`probe` uses six moving players, or two in the baseline, rotating groups every ten seconds.
`peak` uses all 18 primary players. Motion transmits at the existing 20 Hz cadence for pointers and
carries. Delayed coordinator ticks are counted as coalesced synthetic inputs instead of causing a
catch-up burst. Rotation gaps and budget-stop gaps have separate counters. These counters do not
measure a browser's own input coalescing. Every scheduled pointer and pose input is accounted for
by phase and source, including inputs not dispatched before a failed run ends.

Expanded normal runs offer two saved actions per second through a secondary protocol connection,
cycling a move, rotation, flip, token split, merge, deck draw and return of the drawn card. The
return keeps repeated cycles supplied. Preparation moves two action stacks into clear space; the
separated profile first merges two loose items of each kind through normal carry commands. The
initial fixture counts are checked before this setup. Baseline and peak runs retain rotation and
flip as their durable work, one flip in every four actions on the same piece. The room refuses a
flip within 520 ms of the previous one by its own clock, so flips are at least two seconds apart.
The peak keeps its full 18 carries without adding a nineteenth carry
for a saved move. Scheduled intents, dispatches, accepted commands, rejections, failures and skipped slots are distinct.
The scheduler offers a slot every 500 ms independently of response latency. The current command
contract requires the prior durable revision, so this ordered trace has an explicit one-interaction
in-flight limit. A busy slot is recorded as `prior-interaction-in-flight` and fails the workload;
it is never postponed or recovered with a burst. The next dispatched slot continues the next valid
trace operation. Coordinator lateness and a previous failed interaction have their own skip reasons.
Recipient application does not hold this command slot: slow recipients are correlated independently.
The complete schedule and its outcome remain in `actionScheduleSlots` and `actions.schedule`.

`roomTiming` splits each saved command at the moment the room began handling it. The room keeps
that moment, by its own clock, for its last 1,024 saved commands, and the metrics request returns
the requester's own. The runner reads them at the end of the run, including a failed one, while
its sockets are open. `toRoomMs` runs from the coordinator's send to that moment and `fromRoomMs`
from it to the coordinator receiving the answer, so it holds the room's own work and the path
back. Both include the unknown offset between the two clocks, so a slow command is read against
the median of its leg. A Worker's clock stands still while its code runs, so the room cannot
separate its own work from the path back. Its readings also wander: in the second 28 September
slow cell, `toRoomMs` spanned 1.2 s while most round trips took 150 to 300 ms. One command's split
is therefore a hint rather than a measurement.

Two readings in `roomTiming` separate the room's own causes. `durableMs` runs from handling to the
moment the room saw the command's storage write confirmed, both by its own clock. Frames the room
sends after a write leave only once the write is durable, so a long `durableMs` means the answer
was held. `stalls` lists the recent moments the room's one-second sweep ran more than 250 ms late,
which happens when the room is busy running code. The sweep runs only while an admission, a carry
or a pointer can expire, so a quiet room records no stalls. In the third 28 September run, every recipient's
motion stopped for about 2 s at once while the coordinator stayed on schedule, and nothing recorded
which of the two held it. `motionDropped` counts pointer and pose frames the room dropped because
their sender's motion bucket was empty. Motion has its own bucket so that a busy room, whose clock
stalls and then sees a steady mover's frames as a burst, drops frames instead of closing the socket
with 4413 as it did in that run's peak cell.

Neither reading sees a room that is busy all the time. A room's clock moves only when it does I/O
or a timer fires, so in a saturated room it stands still between the 50 ms activity pass and the
one-second sweep. Its handling and durable times then fall on those steps, and the sweep never
looks late by its own clock. Compare `activityDeliveries` with about 20 per viewer per second of
motion instead: in the fourth 28 September run the peak room sent 4,225 against roughly 26,400,
and 45 of its 60 actions were late. That room spent its time on upkeep it ran for every message,
including two queries over every viewer's seat. Pointer and pose frames now skip that upkeep and
check only their own sender's seat, which leaves the rest to the activity pass and the sweep. A
frame from a connection held by an account check is dropped instead of waiting for the check,
since the next one supersedes it.

`host` covers the other side. `idleBefore` is the share of the machine's CPU that was idle in the
second before the run, and the runner warns when it is under half. `stalls` lists the moments the
coordinator's own 100 ms tick ran more than 250 ms late, by the same clock as every send and
receive, and `eventLoopDelayMs` and `cpuIdle` summarize the whole run. An idle process reads about
10 ms of event-loop delay, which is its sampling interval. `timeOrigin` turns those readings into
wall-clock time, the clock the room's `stalls` use. A delivery stall that lines up with a host
stall was the client's; one that lines up with a room stall or a long `durableMs` was the room's. Start a hosted run on a machine that is mostly idle.

Every protocol socket sends the page's keepalive frame every 30 s, as the page does. The room
answers it without waking, so it counts as traffic in `keepalives` and the byte totals but not as
a delivery or against the room's message ceiling. Without it, Cloudflare closes a socket that
carries nothing for 100 s with code 1006. That ended the second 28 September browser cell, whose
early connections sat idle while the browsers signed in. The runner creates every account before
any connection or browser starts, through `playTesting:provisionAccounts`. Each account then signs
in once for its protocol connections, and each browser once through the login form, with no retry,
so no connection or browser creates an account.

`trace` runs two complete action cycles without background motion, checks item conservation and
compares every recipient's public durable snapshot once each holds the last confirmed revision. Private spice reserve projections are not expected
to match across factions. `multitab` checks each secondary tab and its primary
tab independently carrying and cancelling. A preflight checks command replay and durable-snapshot
convergence. `reconnect` interrupts one connection,
then six, then all 44 for ten seconds each. Initial admission is paced; each reconnect group begins
at once and retains refusals and retry timing.
Seat-pass request errors use the browser's one-second retry delay and remain in the report.
Every reconnect outcome is collected before cleanup, including failures.

`steady` selects the manifest's 60-second warm-up and five-minute measurement. Select one repetition
with `--load-repetition 1`, `2` or `3`; the default seed advances with the repetition, and
`--load-seed` records an explicit override. Run each profile and repetition separately. The default
128 MiB budget still applies, so selecting `steady` alone will usually stop during warm-up. Supply
an explicit `--load-max-bytes` budget for longer local work. A hosted run takes its budget from
its approved cell file instead.

`slow` constrains one observer's game connection for 60 seconds through a loopback TCP proxy. The
proxy adds 250 ms in each direction and caps downlink wire bytes at 256 kbit/s, with pipelined delay
and a bounded queue. Wire bytes include WebSocket compression and differ from application-payload
bytes. It records buffering and checks the observer's durable revision and final carries after
restoration. It does not simulate packet loss or operating-system TCP retransmission behavior.

`browser` replaces one observer protocol connection and one secondary player tab with headless
Chromium pages, keeping the expanded total at 44. They sign in through the real local Auth page.
The observation hook reports after the real game message handler applies the received projection;
Playwright transport and instrumentation overhead remain in the timing. Frame intervals, long
tasks, memory, browser, viewport, host hardware and the actual WebGL renderer are recorded separately.
Software rendering is identified in the report and is not representative device acceptance.
Each browser records image loads after clearing its cache and on a repeat navigation with cache
enabled. Synthetic fixture image traffic does not represent final catalogue images.

## Bounds and evidence

The sizing probe stops after 30 measured seconds or 128 MiB of aggregate application payload. Its
byte limit cannot be overridden. Other cases accept an explicit positive byte limit. A separate
240-second wall deadline bounds short cases; steady runs have 480 seconds, including preparation.
The parent also supervises the runner. The byte threshold
terminates sockets. Frames already in flight can overshoot that threshold, and the report includes
that overshoot. This is a local stop mechanism, not a hosted billing guarantee.

Stop manually with Ctrl-C in the foreground stack process. Normal completion and interruption
terminate the owned Workers and backend, retire the fixture and remove the private temporary
storage. A forced process kill can interrupt cleanup. The console names the temporary local URLs,
and the worker log names its state directory; only the processes and directories belonging to
that invocation should be removed. Reports remain under a unique timestamped directory in
`test-results/play-load/`. Keep failed runs; subsequent invocations do not overwrite them.

Each report records the base Git revision, tracked diff digest, untracked-source digest, manifest
digest, seed, local origins, roles, admission attempts, checks, rejections, byte totals, the
coordinator's sent message count, recipient message counts, missing observations and timing
distributions. `observations.ndjson` contains
correlated timing samples without credentials or complete game frames. Raw rows stream to disk
with a 1 MiB queue limit; reaching it stops the run as incomplete. In-memory histograms report
quantiles in one-millisecond buckets and retain an exact maximum. Pending observations expire
after 30 seconds, count as missing and leave an expiry row in the raw file. At most 30,000
correlation records remain pending; reaching that bound also stops the run. The report names
these limits and any expired or dropped observations. Source sequence numbers
identify transmitted motion. One coordinator measures dispatch through recipient parsing and
projection application; its scheduling overhead remains in the result.
`source-state.json` preserves the tracked patch and untracked source text for new runs. Credentials
remain in the stack's private temporary directory and are not included. Warm-up and measured
latencies have separate distributions, and the last transmitted update's missing recipients stay
visible. Browser captures and frame samples remain diagnostic even when a byte stop interrupts play.

`interactions.ndjson` records each dispatched interaction's scheduled intent, dispatch, carry
request and admission where applicable, command send, saved confirmation, applied revision per
recipient and completion. `interactions.byPhase` separates preparation, warm-up and measurement.
It reports dispatch delay, carry admission, saved-command timing, intent-to-confirmation and the
full interaction through the last recipient. Missing confirmations and applications remain explicit.
The runner retains at most 128 recent revision timestamps per recipient; the bounded run schedules
at most 720 interactions, with one command path in flight. No raw game frames or credentials enter
these rows.

`updates` sizes every update a protocol recipient applied against what the room sent for it. Each
update is `empty` (no visible change for that recipient), `activity` (carries or pointers only),
`durable` (saved state only) or `both`, per recipient class, with the frame bytes, the bytes of its
snapshot change, its pieces (the whole changed ones, the moves of the others, the removed ids and
any new order) and its activity change, and beside each the size of a merge patch of the same view:
nested partial objects holding only the changed leaves, arrays of
identified entries (pieces, their items, events, carries, pointers) as maps by id with a removal as
null, or whole when that is smaller, other arrays replaced whole, under the envelope as sent plus
the two wrapper keys. That minimal size is a lower bound for a patch that addresses entries by id,
before compression, not a proposal. `repeatedShare` states one minus minimal over sent for all
bytes, snapshot changes, pieces and activity; `emptyDeliveryShare` states the share of applied
updates that changed nothing visible; the first three empty updates of each class are kept whole so
the report shows what such an envelope carried, and the three largest piece patches of each class
(one per room revision) are kept as excerpts beside what the room sent for them. In a 29 September
local stacked probe, with moves counted, 79% of piece bytes repeated what the recipient already
held, and the largest piece patches were deck flips, which the room sends as whole pieces. Updates
that arrived during a resync are counted as `unclassified`, and
`coordinatorMs` is the wall time the sizing calls took on the coordinator, preemption included and
garbage collection outside them excluded, since they share the loop with the timings the report
holds. The report also records `startedAt` and `finishedAt`, the coordinator's own window, for the
provider capture below.

Motion reports include per-client and recipient-class distributions. `diagnosticTargets` evaluates
those separately, alongside the aggregate, and reports missing observations as incomplete. A fast
protocol majority cannot turn a slow browser into a passing result. Saved-command confirmation and
intent-to-confirmation are both compared with the initial 500 ms target; full recipient completion
is reported separately without inventing another acceptance threshold. These diagnostics do not
establish hosted capacity, European-client coverage or supported-device acceptance.

The compact transport coalesces movement for up to 50 ms and sends only changed activity fields.
Snapshots use revisioned patches from the first full view. Initial admission, reconnection and a
missing patch base use a full view. Saved changes and final drops are sent immediately.
Authorization is checked again when each queued broadcast sends. Movement timers stop when the room
becomes idle.

Intermediate positions replaced by a newer observed sequence are recorded as
`supersededDeliveries`, with raw sequence evidence. They are separate from missing deliveries.
The latest sample from each source must still reach every expected recipient. Before rotating movers
or finishing, the runner waits up to five seconds for those observations before cancelling carries.
The report records each drain duration and outstanding recipients; a timeout fails the run. Rotation
drains pause motion input, and skipped scheduled input is recorded as `skippedRotation`, separately
from coordinator-coalesced input. New-group carry admissions run concurrently; the report records
the scheduled group, admission duration, active time, drain time and achieved cadence. Timing quantiles
cover observed samples and must be read alongside both counters.

The default `--load-compression on` requests standard WebSocket compression. Use
`--load-compression off` for an otherwise identical protocol comparison. Browser runs retain the
browser's negotiation and refuse the off option. Per-connection reports record the negotiated
extension and underlying TCP stream bytes, including the upgrade and WebSocket framing. These
exclude TCP/IP headers, retransmissions and browser connections. The original application-payload
counter remains the stop budget and counts decompressed message sizes. Compression savings must
come from those measured stream bytes, not from assuming a ratio for JSON.

`motionForwarded` counts accepted source updates. `activityDeliveries` counts sent updates that
carry no snapshot, while the protocol recipients independently count messages and bytes. Socket send
counts alone do not prove recipient delivery. Local process CPU totals and resident memory are
recorded around motion; they include the local runtime processes and do not substitute for hosted
billing or isolate-level profiling.

A budget stop is `incomplete`, never a performance pass. Missing deliveries at that boundary stay
visible. Extrapolated traffic covers the two steady profiles and their warm-up and repetitions;
it excludes reconnect, slow-client, browser/image and diagnostic work. It is an estimate, not an
approved resource budget.

Cloudflare's Workers Paid subscription is per account. An additional test Worker does not require
another subscription. Workers has no bandwidth or egress charge. Incoming WebSocket messages count
as Durable Object requests at the documented 20:1 ratio and outgoing messages are free, so a cell's
request units follow its sent message count plus its upgrades, provision and controller calls, and
its duration follows the object's active time. The per-cell sizing and the batch estimate live on
[the preparation ticket](https://github.com/ndelangen/dunezone/issues/1164); compare them with
remaining account allowances, not just the advertised monthly totals. Convex usage is separate. See
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and
[Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

## Limits in an isolated game room

`workers/game/load-limits.fixture.ts` supplies a separate test entry around the real `GameRoom`.
The production entry does not import it. A generated isolated entry passes the same `LoadLimits`
to `BoundedLoadRoom` and `boundedLoadFetch`; the latter refuses every other game ID before looking
up a Durable Object. It still delegates accepted routes to the production Worker, including its
origin and provisioning checks. It introduces no admission or command bypass.

The limits name one game and a fixed start and expiry, no more than twenty minutes apart, and the
room's ceilings for that game: simultaneous sockets, HTTP requests reaching the game object,
incoming WebSocket messages and incoming message data. `loadRoomCeilingSchema` in
`src/shared/play/loadTarget.ts` fixes the maxima in code: 44 sockets, 1,000 requests, 120,000
messages and 32 MiB of incoming data. A cell selects its ceilings at or below them, and a hosted
activation above them leaves the Worker parked. These are engineering ceilings, not permission to
run the full matrix or to spend beyond the approved budget. The coordinator counts incoming and
outgoing application messages toward its byte stop, including hosted runs. The room independently
enforces incoming limits only: outgoing traffic follows incoming input almost entirely (alarms and
authorization refreshes are the exceptions, and they are few and small), and the room's own expiry
ends the run whatever the coordinator does.

The object stores its configuration and budget reservations in SQLite. It reserves up to 128
messages and 64 KiB of input at a time, while each HTTP request consumes one durable reservation.
Unused reservations are lost on restart, so a restart can stop a test earlier but cannot refill
its budget. `loadStatus()` reports reserved amounts, which can exceed actual received amounts;
the recipient and coordinator reports remain the source for actual traffic. The added reservation
reads and writes are test overhead and must be included when interpreting storage or CPU results.
A different configuration cannot replace the ledger of an existing game.

An in-memory deadline and a durable alarm stop the fixture even without another client message.
Per-request and per-message deadline checks also refuse expired work. HTTP body reads accept at
most 8 KiB and finish within three seconds, or the remaining run lifetime if shorter. The fixture
cancels an unfinished upload before delegating to the game handler, so a stalled client cannot
hold teardown open. An operation that finishes after stop receives HTTP 410.
It keeps the earlier provisioning-retry alarm while needed, then restores its own deadline. Stop first marks
the ledger, closes the sockets, and waits for outstanding admission and provisioning work. It then removes the alarm and synthetic game records. One small
stopped ledger remains so subsequent requests or a restart cannot reopen the run. Removing the
isolated Worker and namespace remains the final storage cleanup; a cleanup error is surfaced and
can be retried through `stopLoad()`.

`load-controller.fixture.ts` adds a secret-protected controller for the fixed game at
`/__play/games/<gameId>/load-control`. GET reads its cell, ceilings, reservations, row counts,
alarm and the room's failure counts per operation; DELETE stops it and returns the same evidence.
The failure counts live in the object instance, so they cover the time since its last start: a
new Worker version (publishing an activation creates one) or an eviction resets them, and a report
that shows none says only that none happened since then. Both require the separate 64-hex-character
`LOAD_CONTROL_SECRET`. The controller remains available after expiry, uses the application service
binding, and cannot select another game. Controller calls are trusted operator work outside the
fixture HTTP-request budget. Only the native test adapter exposes `/native-test/*`; never deploy it.

Run the boundary checks with:

```sh
bunx vitest run workers/game/load-limits.native.test.ts
```

These use native workerd, SQLite and the real game class with a controlled Convex protocol peer.
They cover wrong targets, connection caps, budget stops, lost reservations on restart, expiry
without more input and cleanup during an outstanding confirmation. They supplement the real Auth
and 44-connection local probes; they do not establish hosted latency or a completed hosted smoke.

## Preparing a hosted batch

The hosted path runs one approved cell at a time. A cell is one case of the matrix with its
profile, repetition, compression setting, application-byte budget and room ceilings, and it names
the owner's approval. A batch is the list of cells the owner approved together. Every cell gets its
own game, run window, activation and durable ledger, so the protections of the first hosted probe
apply to each cell separately. Local runs retain their loopback check, and production has no
controller or hosted synthetic-auth switch.

The approved cell is a private JSON file (mode 0600) validated by `hostedCellSchema`:

```json
{
  "profile": "stacked",
  "case": "steady",
  "repetition": 1,
  "compression": "on",
  "maxApplicationBytes": 1073741824,
  "ceilings": { "messages": 100000, "incomingBytes": 16777216, "requests": 1000, "connections": 44 },
  "approval": "https://github.com/ndelangen/dunezone/issues/1164#issuecomment-APPROVAL"
}
```

The activation carries the cell's identity (profile, case, repetition, compression) and ceilings
to the parked Worker, the room stores both in its ledger on first use, and the controller reports
them. The coordinator refuses to start when its `--profile`, `--case`, `--repetition` or
`--compression` differ from the cell, when an explicit `--max-bytes` differs from its budget, when
a `--seed` is supplied, or when the controller reports another cell or other ceilings. It takes the
cell's budget as its byte stop (at most 2 GiB) and refuses a run window with less than the case's
wall bound and a minute remaining; the minute is for retiring the fixture, which the copied backend
accepts only inside the window. A browser cell keeps the browser's compression negotiation.

`src/shared/play/loadTarget.ts` validates a target record containing `project`, `reference`,
`backendName`, `backendOrigin`, `applicationOrigin`, `gameWorker`, `namespaceId` and `sourceRevision`.
Names must belong to the dedicated load project and load-worker prefixes. Known production and
shared-development targets are rejected. Names alone do not prove ownership: before deployment,
read back the selected Convex project/deployment, Cloudflare service bindings and namespace, and
verify that the backend and namespace are empty. Stop if they are not. Record that readback with
the run, without credentials. Check current included allowances and the deployment's usage limits
before arming it; engineering limits do not establish a billing allowance.

Start from a clean reviewed commit. Create a mode-0700 directory under the operating system
temporary directory, reported by `node --input-type=module -e "import { tmpdir } from 'node:os'; console.log(tmpdir())"`. In the commands below,
`/PRIVATE_TEMP` means that private directory; it must be replaced with its absolute path. Input
JSON files must be mode 0600. Generate a backend copy in a new directory:

```sh
bun --no-env-file scripts/prepare-hosted-play.ts backend \
  --target /PRIVATE_TEMP/target.json --directory /PRIVATE_TEMP/backend
```

The copy contains tracked Convex and shared code with two generated modules, both recorded in
`load-source.json`. Its `convex/lib/playSynthetic.ts` binds the synthetic guard to the selected
backend and application origin, lets Password Auth accept only 38 fixed synthetic emails during the
run, and makes fixture creation refuse a second live game. Its `convex/crons.ts` registers no cron.
Every other file is production source. Real hashing, sessions, JWTs, admission, authorization and
commands remain in use, except at account creation: the runner hashes each password itself and
writes the account through the test control `playTesting:provisionAccounts`. It sends Scrypt and
PBKDF2, and the copy keeps Scrypt, because only a loopback backend checks PBKDF2
([Local checks](play-hosted.md#local-checks)). That control checks
the run window but not the 38 emails or the password length. Password still checks both at every
sign-in, so an account outside that list can be written but can never sign in. No environment
files or data are copied. Production source retains its loopback-only synthetic guard. The
additional guard and resource-ledger work must be included in the reported test overhead.

Mint a development deploy key using the full explicit project and deployment reference in a
sanitized environment. Save it to a private file and check its `dev:<backendName>|` prefix without
printing it. Use only that key to deploy the generated backend. Configure fresh Auth signing keys,
`IS_TEST=true`, `E2E_LOCAL_AUTH=true`, `SITE_URL` and `PLAY_SERVICE_URL` for the isolated application.
Do not arm `PLAY_LOAD_RUN` yet.

Build application assets with `VITE_CONVEX_URL` set to the isolated backend. Generate both Workers
once for the batch, with an already-expired placeholder run, a placeholder game ID and the first
cell, then deploy their code and assets without `LOAD_ACTIVATION`. Both stay parked. Code uploads
must finish before creating a fixture because they can take longer than its one-minute provisioning
lease. The same command generates each cell's activation file once its game ID is available:

```sh
bun --no-env-file scripts/prepare-hosted-play.ts workers \
  --target /PRIVATE_TEMP/target.json --run /PRIVATE_TEMP/window.json \
  --cell /PRIVATE_TEMP/cell.json --game-id GAME_ID \
  --assets /PRIVATE_TEMP/assets --directory /PRIVATE_TEMP/workers
bunx wrangler deploy --dry-run --config /PRIVATE_TEMP/workers/game.jsonc
bunx wrangler deploy --dry-run --config /PRIVATE_TEMP/workers/application.jsonc
```

The game entry has no public route. The application entry serves the actual built assets and passes
the fixed game's requests through the publisher's service binding and ingress limiter. It has no
publishing, image or production storage bindings. Asset responses restrict browser connections to
the selected synthetic backend and the application itself, so a mismatched bundle cannot contact
production. Both entries disable invocation logs and schedules,
and cap CPU at 1,000 ms per invocation. Deploy with a fresh controller secret, verify the bindings,
source revision and parked HTTP 410 response, and confirm the namespace is still empty.

Then run the cells one at a time. For each cell:

1. Set the backend's `PLAY_LOAD_RUN` to a fresh window: a random 32-hex-character `runId`,
   `startsAt` and `expiresAt` at most twenty minutes apart, long enough for the case's wall bound
   (480 seconds for `steady`, 420 for `browser`, 240 otherwise) plus setup. Synthetic account emails are
   `load-<0..37>-<runId>@example.invalid`; passwords contain 32 to 128 characters. Each cell creates
   its own accounts.
2. If an earlier cell's game is still `ready` because its coordinator did not reach cleanup, retire
   it now with `playTesting:retireFixture` under this window. The copied backend refuses a second
   live game.
3. Create exactly one fixture through `playTesting:createFixture`. The activation's cell names the
   profile its room is laid out on. The browser cell opens that game at `/play/<slug>`, the address
   the response names.
4. Regenerate into a fresh private directory using the returned game ID, this window and this
   cell. The generated `activation.json` is mode 0600 and contains the `LOAD_ACTIVATION` secret
   binding with the cell's ceilings. Publish it to each already-uploaded Worker with
   `wrangler secret bulk`, using its generated config. This updates only a small binding; do not
   redeploy the bundles during the provisioning lease. Missing or invalid activation leaves the
   Worker parked. Expired activation permits only the authenticated cleanup controller.
5. Write the private run file `{ target, run, game, cell, controlSecret }` (mode 0600);
   `game` is the complete pending-provision response. Start the coordinator before the fixture's
   original one-minute lease expires. An expired lease is a failed preparation attempt; do not
   extend or silently retry it. Publishing the activation creates a new Worker version, and for a
   few seconds a request can still reach a version holding the previous activation (HTTP 404, since
   the paths name another game) or none (HTTP 410). The coordinator therefore reads the controller
   until three consecutive reads, a second apart, reach this cell's game, for at most 20 seconds
   and never within the last 20 seconds of the fixture's provisioning lease, and records the reads
   that did not as `placement.unsettledActivationReads`. A read that reaches this game is held to
   the full attestation at once; only reads that reached another activation or none are repeated. One passing
   operator readback is not proof that every request sees the activation: the 22 September browser
   cell failed on a 404 one read after a passing one.
6. After the coordinator exits, read the controller once more: stopped, no alarm, zero game rows.
   Only then start the next cell.
7. Capture the providers' counters for the cell beside its report:

   ```sh
   CLOUDFLARE_ANALYTICS_TOKEN=... CLOUDFLARE_ACCOUNT_ID=... node scripts/play-load/provider-usage.ts \
     --report /ABSOLUTE_CHECKOUT/test-results/play-load/stacked-steady-1789262547416 \
     --baseline /ABSOLUTE_CHECKOUT/test-results/play-load/PREVIOUS_CELL/provider-usage.json
   ```

   The token is a separate read-only analytics token, not the deploy key. The script reads the
   Cloudflare GraphQL schema first and then, for each Durable Objects dataset, sums every `sum`
   field and keeps the largest `max` field for the game namespace inside the report's window, each
   bound moved to the start of the bucket the dataset's filter compares (a minute, five, fifteen, an
   hour or a day; the bounds used are in the capture): CPU
   time, wall and active time, inbound and outbound WebSocket messages, storage read and write
   units, stored bytes and the exceeded-limit error counts, under the names the API uses. A
   dataset whose filter cannot name the namespace and a window is recorded as skipped with the
   filter names it offered. It also runs `convex deployment usage --json`: with the isolated
   `CONVEX_DEPLOY_KEY` loaded the CLI resolves the deployment from the key, otherwise the script
   passes the deployment reference and the CLI needs an account login. That reports the
   deployment so far, so the baseline is the previous cell's capture and before the first cell the
   CLI's own output saved to a file under `test-results/play-load/`; both arguments are names of
   entries in that tree (a report directory serves as the baseline through its own capture), never
   paths elsewhere. The cell's share is the difference of the month counters (the day counters
   reset at the deployment's midnight and are left out). The capture holds no credentials.

Bundle the runner immediately before each cell, so the bundle is built from the tree the report
describes. With only the isolated `CONVEX_DEPLOY_KEY` loaded, a steady cell runs as:

```sh
bun --no-env-file scripts/play-load/bundle.ts && node scripts/play-load/run.bundle.mjs \
  --origin https://dunezone-play-load-RUN.ndelangen.workers.dev \
  --profile stacked --case steady --repetition 1 --hosted-run /PRIVATE_TEMP/run.json \
  --report-dir /ABSOLUTE_CHECKOUT/test-results/play-load/stacked-steady-1789262547416
```

The runner attests the controller's game, backend, origin, source revision, deadline, cell and
ceilings before Auth or provisioning. It admits the real 18 player identities, 20 spectators and six
additional player tabs, applies the normal trace and terminates connections in cleanup. It retires
the directory fixture and calls DELETE on the controller, requiring zero remaining game rows and no
alarm. Namespace analytics supply hosted compute measurements; local CPU profiles are refused here.

Each hosted report records the cell, the window and the placement the edge reports for the
coordinator: the client's country, the edge location serving it and the one that answered the
controller, and the negotiated HTTP and TLS versions, without the client address. The provider
does not expose the Durable Object's own location there.

The slow-observer cell reaches the hosted origin through the same loopback relay as the local case.
The relay carries the TLS stream to port 443 unchanged, the client pins the origin's hostname for
its server name and certificate check, and the report records the relay's upstream. Relay byte
totals therefore include TLS framing as well as WebSocket compression.

The browser cell's Chromium resolves only the application and backend hosts. Requests to those
origins stay direct and cacheable; a local proxy rejects every other destination, including requests
from workers and popups. The report records rejected HTTP origins as `blockedOrigins` and CONNECT
destinations as `blockedTunnels`, since a tunnel request reveals only its host and port. It also
records the resolver rule beside the hardware, browser and renderer facts. The pages sign in with
the cell's synthetic accounts through the isolated application, whose asset responses limit browser
connections to the isolated backend.

For an interrupted coordinator, call the same controller DELETE with its secret from a private
header file. Keep that capability until the controller reports stopped, no alarm and zero game
rows. After the batch, delete the dedicated application and game Workers through their generated
configs, delete the disposable Convex deployment, revoke the scoped key, and remove private
credential files. Verify resource deletion through the providers. A stopped ledger or expired Auth
window is not final storage cleanup. Retain reports, target/version readbacks, usage measurements
and cleanup evidence without secrets. A failed cell stays in the evidence alongside any later
approved attempt.

The copied backend can first be checked entirely on loopback:

```sh
bun --no-env-file scripts/verify-hosted-play-stack.ts \
  --load-profile stacked --load-hosted-backend --skip-build
```

## Local CPU profiles

Add `--load-cpu` to a local stack command to capture `game.cpuprofile` beside its report.
For example:

```sh
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile baseline --load-cpu --skip-build
bun --no-env-file scripts/verify-hosted-play-stack.ts --load-profile stacked --load-cpu --skip-build
```

This diagnostic requires `ps` and `lsof`. It discovers only loopback listeners belonging to
workerd descendants of the stack's Worker process, then requires exactly one synthetic game
Worker target. It does not attach to Wrangler's publisher debugger or accept a remote inspector
URL. The socket has a 32 MiB response limit and debugger commands time out after ten seconds.
A requested profile that cannot be captured makes the run fail and retains its error.

Recording starts after admission and the initial metrics read, and ends after the workload,
including its final metrics read. Account creation, sign-in and admission are outside that
window. The report includes the target identity, recording duration, sample counts per frame and sample gaps.
The raw profile preserves call stacks for inspection with DevTools.

These are diagnostic samples, not per-handler CPU durations. In the first local baseline,
495 samples over 31 seconds had a median gap near 49 ms and a maximum gap above one second.
Assigning those gaps to a frame as CPU milliseconds would misrepresent time while the isolate
was yielding. The summary therefore ranks frames by sample count. Keep profiled repetitions
separate from responsiveness measurements because debugger overhead can change the result.

Cloudflare documents [local CPU profiling](https://developers.cloudflare.com/workers/observability/dev-tools/cpu-usage/)
and the [timer restrictions in deployed Workers](https://developers.cloudflare.com/workers/runtime-apis/performance/).
The [V8 profiler format](https://chromedevtools.github.io/devtools-protocol/v8/Profiler/#type-Profile)
defines sample gaps as elapsed intervals. This capture does not replace the outstanding exact
handler/serialization timings, storage accounting, authorization-call/error measurements or
hosted resource-use evidence.
