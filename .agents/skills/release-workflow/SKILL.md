---
name: release-workflow
description: How a feature, bug fix or other change travels from idea to dune.zone, where each part merges to main through its own pull request and a daily release train ships whatever merged. Use when starting work on a feature or bug, when opening, reviewing or merging a pull request, or when deciding whether something may ship now.
---

# Release workflow

A merge to `main` does not deploy. Production releases ride a **release train**:
`deploy-main.yml` runs once a day at 09:37 UTC on a schedule, and its `release_gate` job checks for
passengers. When something merged since the last release, the train departs and deploys `main`'s tip
(the application Worker, the game Worker and Convex) with every merge of that day on board. When
nothing merged, the run ends green without deploying. The deploy runs no verification of its own; the
full CI runs on each pull request before it may merge.

So merging is cheap for players: a part merges as soon as it is ready, and players get one reload a
day at most. A pull request still costs CI minutes and a review round, so related changes still share
one pull request rather than one each.

## Roles

- **Product owner**: decides product, design and architecture questions, and nothing else.
  Engineering and process are the agent's call, including what merges and when.
- **Part thread**: builds one feature or fix on its own branch, opens its pull request to `main` and
  merges it. There is no release thread or staging branch: the train is the release.

## 1. Align on the product first

For anything a player or editor can see:

1. Build it on the part's branch until it renders. Do not polish code, run review or chase CI yet:
   reviewing code that may be product-incorrect is waste.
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
   - required checks pass, including `ci_ok` with its three `hosted_play` shards;
   - the branch is up to date with `main`;
   - every requested review has passed and every comment has a reply;
   - if the part carries a migration or a production data change, the owner has confirmed that
     scope as [Production data](#production-data) requires.

   Merge with a merge commit. Never bypass branch protection with admin rights. A request from the
   owner to ship or deliver the work is the approval to merge; no second "go" is needed, except for
   the migration and data scope above. The merge needs no deploy step: the next departure carries it.
5. Tell the coordinator the part merged, with its merge sha, and that it ships on the next departure.

Green CI does not wake a waiting thread. After marking ready, schedule a check about 20 minutes
later instead of waiting.

## Cadence

The train departs once a day at 09:37 UTC (owner's rule of at most one release a day, 2026-12-12;
scheduled since 2026-12-17). Whatever merged before a departure ships on it; a later merge waits for
the next day's. A day without a merge has no release. A departure GitHub delays or drops moves that
day's merges to the next one, or to a dispatch. Only a
[live-site fix](#when-a-change-may-ship-alone) departs early.

## When a change may ship alone

Only a fix for something broken on the live site (players cannot play, data at risk, a security
hole) skips the wait. The part merges as in [step 3](#3-open-the-pull-request-and-merge), then
dispatches the train on `main` (`gh workflow run deploy-main.yml --ref main`, or the equivalent
`gh api -X POST repos/ndelangen/dunezone/actions/workflows/deploy-main.yml/dispatches -f ref=main`),
checks that the run finished, and tells the coordinator. The early departure carries every other merge
waiting on `main` too, and the next scheduled run finds no passengers unless something merged since.

## Changelog

Players read the changelog as the "What's new" page at `dune.zone/changelog`. Its source is
`src/shared/changelog/releases.ts`, which exports `RELEASES`, newest first, with one
entry per release:

- `date`: the day the release departs, as `YYYY-MM-DD`;
- `title`: a short headline a player understands, at most 48 characters (its link preview needs
  that, and a test enforces it);
- `changes`: one line per player-visible change, each with `kind` (`new`, `improved` or `fixed`),
  `area` (`Play`, `Site` or `Tools`) and `text`, one plain sentence ending in punctuation.

Each pull request with a player-visible change adds its lines to the entry for the departure that will
carry it: today's date before 09:37 UTC, otherwise tomorrow's (a pull request still open at a departure
moves its lines to the next day's entry when it updates its branch). If that entry exists, it adds its
lines there and rewrites the title when the title no longer covers the release; otherwise it adds a new
entry at the top. The page is served by the deployed Worker, so an entry dated ahead goes live only
with its departure. Lines carry no pull request numbers, links, code or playtester names. Each release
gets its own link-preview card automatically; if a change redraws `ReleaseCard.tsx`, raise
`RELEASE_CARD_LAYOUT` in `releases.ts`. A change nobody can see gets no line.

## Production data

Administrative production writes (direct database edits, CLI or dashboard mutations, imports,
repairs) and production migrations need the owner's explicit request and confirmation of the exact
scope; see "Production data writes" in [`AGENTS.md`](../../../AGENTS.md) and
[`docs/convex-migrations.md`](../../../docs/convex-migrations.md). A request to ship does not
cover them. Never create test entities on production.
Read-only checks need no approval.
