---
name: release-workflow
description: How a feature, bug fix or other change travels from idea to dune.zone, where each part merges to main through its own pull request and a daily release train ships whatever merged. Use when starting work on a feature or bug, when opening, reviewing or merging a pull request, or when deciding whether something may ship now.
---

# Release workflow

A merge to `main` does not deploy. Production releases ride a **release train**: `deploy-main.yml`
polls every hour, and its `release_gate` job decides whether the train departs. A scheduled run
departs only when something merged since the last release, only from 01:00 to 12:00 UTC (the quietest
hours for open tables), and only when no run deployed since that day's window opened. It then deploys `main`'s tip
(the application Worker, the game Worker and Convex) with every waiting merge on board. Every other
run ends green at the gate in seconds. GitHub fires the schedule late and irregularly, so the exact
departure time within the window is not known in advance. The deploy runs no verification of its own;
the full CI runs on each pull request before it may merge.

So merging is cheap for players: a part merges as soon as it is ready, and players get one reload a
day. A pull request still costs a full CI run and a review round, so batch related changes into one
pull request rather than one each.

## Roles

- **Product owner**: decides product, design and architecture questions, and nothing else.
  Engineering and process are the agent's call, including what merges and when.
- **Part thread**: builds one feature or fix on its own branch, opens its pull request to `main` and
  merges it. There is no release thread or staging branch: the train is the release.

## 1. Align on the product first

For anything a player or editor can see:

1. Build it on the part's branch until it renders. Do not polish code, run review or chase CI yet:
   reviewing code that may be product-incorrect is waste. The kit and its lint rules are not polish:
   build from the kit and run the
   [guards for showing UI](../ui-create-standards/SKILL.md#before-anyone-sees-it) before step 3.
2. For new UI, implement 4 to 8 real variants, each its own story. When the owner picks one and
   tweaks a part of it, change only that part.
3. Show it live in Storybook on the owner's machine, not as screenshots. Open **one** tab, on the
   recommended story, and list the other variants as links. Add `&globals=motion:on` to every link,
   because the owner runs with reduced motion. Show Panels and overlays as isolated stories, not
   inside the whole table.
4. Ask product questions one at a time, each with a proposal, and only the ones whose answer is not
   obvious. Never ask "can I merge?" or "do you want this improvement?".
5. Iterate on the branch until the owner approves. Then go on to
   [Make the part ready](#2-make-the-part-ready).

Changes nobody can see (refactors, fixes with an obvious right answer, CI work) skip this step.

## 2. Make the part ready

1. Bring the branch up to date with `main`.
2. Run the checks the change touches: `bun run check`, `bun run typecheck`, the unit tests and
   story files it affects, `bun run check:prose` for markdown, and `bun run publisher:release:verify`
   when it changes application code, publisher code or release assets. See
   [REFERENCE.md](REFERENCE.md) for checks that are easy to miss.
3. Run a high-effort code review (in Claude Code, `/code-review high`) on the branch's diff against
   `main`. Fix **every** finding in the same
   branch, in one batch per round. No follow-up issues for findings.
4. Push the branch.

## 3. Open the pull request and merge

1. Open a pull request from the part's branch to `main`, as a draft. Its description lists the
   changes, carries screenshots of the visible ones, and never names or quotes a playtester.
2. Add the part's [changelog](#changelog) lines in the same pull request.
3. Mark it ready, because marking ready starts the full CI run and every later push runs it again.
   Fix everything the review bots find in one more push, and reply to every review comment.
4. Merge when all of these hold:
   - required checks pass, including `ci_ok` with its `hosted_play` shards;
   - the branch is up to date with `main`;
   - every requested review has passed and every comment has a reply;
   - if the part carries a migration or a production data change, the owner has confirmed that
     scope as [Production data](#production-data) requires;
   - if the part is the second half of a two-release change (a schema narrow after its widen, or
     removing a query or key after the release that stopped using it; see `AGENTS.md` and
     `docs/convex-migrations.md`), production already runs the first half: the `gitSha` on
     `https://dune.zone/__asset-publisher/health` contains the first half's merge. Merging both on
     one day puts them on one train.

   Merge with a merge commit. Never bypass branch protection with admin rights. A request from the
   owner to ship or deliver the work is the approval to merge; no second "go" is needed, except for
   the migration and data scope above. The merge needs no deploy step: the next departure carries it.
5. Tell the coordinator the part merged, with its merge sha, and that it ships on the next departure.

Green CI does not wake a waiting thread. After marking ready, schedule a check about 20 minutes
later instead of waiting.

## Cadence

At most one release a day (owner's rule, 2026-12-12; a scheduled train since 2026-12-17). The gate
enforces it for scheduled runs, and counts dispatched deploys too. Whatever merged before a departure
ships on it; a later merge waits for the next. A day without a merge has no release. Only a
[live-site fix](#when-a-change-may-ship-alone) departs outside the train.

A departure that fails opens or extends the `release-train` issue. The next scheduled departure waits
for the next day's window after a red deploy job, so a thread that sees the issue fixes the cause and dispatches the
train, as in [When a change may ship alone](#when-a-change-may-ship-alone). A run that failed only
after its deploy job (Storybook, dev rebuild) is finished by "Re-run failed jobs" on that run; see
`docs/deployment.md`.

A merge that changes the Cloudflare config (`workers/*/wrangler.jsonc`,
`infra/cloudflare-live-contract.json`) is fine to leave for the train: the required `audit` check
compares live Cloudflare with the config of the commit production runs, not `main`'s tip.

## When a change may ship alone

Only a fix for something broken on the live site (players cannot play, data at risk, a security
hole) skips the wait. The part merges as in [step 3](#3-open-the-pull-request-and-merge), then
dispatches the train on `main` (`gh workflow run deploy-main.yml --ref main`, or
`gh api -X POST repos/ndelangen/dunezone/actions/workflows/deploy-main.yml/dispatches -f ref=main`),
checks that the run finished, and tells the coordinator. The early departure carries every other merge
waiting on `main` too, and counts as the day's departure when it runs inside that day's window.

## Changelog

Players read the changelog as the "What's new" page at `dune.zone/changelog`. Its source is
`src/shared/changelog/releases.ts`, which exports `RELEASES`, newest first, with one
entry per day of merges:

- `date`: the UTC day its changes merged, as `YYYY-MM-DD`;
- `title`: a short headline a player understands, at most 48 characters (its link preview needs
  that, and a test enforces it);
- `changes`: one line per player-visible change, each with `kind` (`new`, `improved` or `fixed`),
  `area` (`Play`, `Site` or `Tools`) and `text`, one plain sentence ending in punctuation.

Each pull request with a player-visible change adds its lines to the entry dated the UTC day it
merges, before its last push: if the top entry has that date, it adds its lines there and rewrites
the title when the title no longer covers the entry; otherwise it adds a new entry at the top. If the
merge slips to another day, it moves its lines on its update from `main`. A train that carries several
days' merges shows them as several entries, which is fine: the page lists what changed by day. The page
is served by the deployed Worker, so an entry goes live with the train that carries it. Lines carry no
pull request numbers, links, code or playtester names. Each entry gets its own link-preview card
automatically; if a change redraws `ReleaseCard.tsx`, raise `RELEASE_CARD_LAYOUT` in `releases.ts`. A
change nobody can see gets no line.

## Production data

Administrative production writes (direct database edits, CLI or dashboard mutations, imports,
repairs) and production migrations need the owner's explicit request and confirmation of the exact
scope; see "Production data writes" in [`AGENTS.md`](../../../AGENTS.md) and
[`docs/convex-migrations.md`](../../../docs/convex-migrations.md). A request to ship does not
cover them. Never create test entities on production.
Read-only checks need no approval.
