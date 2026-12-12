---
name: release-workflow
description: How a feature, bug fix or other change travels from idea to dune.zone in batched releases, where one release thread owns a staging branch and the single pull request to main. Use when starting work on a feature or bug, when work is ready to hand over, when opening, reviewing or merging a release, or when deciding whether something may ship now.
---

# Release workflow

Every merge to `main` is a production release: `deploy-main.yml` deploys the application Worker,
the game Worker and Convex. It runs no verification of its own; the full CI runs on the pull
request before it may merge. A release costs CI minutes, review credits,
a deploy, and a reload for every player at a table. So work ships in **batches**: one release
carries many changes, and releases are spaced out. Batching is the default. Shipping a change on
its own is the exception in [When a change may ship alone](#when-a-change-may-ship-alone).

## Roles

- **Product owner**: decides product, design and architecture questions, and nothing else.
  Engineering and process are the agent's call, including what merges and when.
- **Part thread**: builds one feature or fix on its own branch. It never opens a pull request.
- **Release thread**: owns the current batch. Its branch is the staging branch, and it owns the one
  pull request from that branch to `main`. A session may push only its own branch, so the staging
  branch is the release thread's own branch, whatever its name.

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

## 3. Hand the part to the release thread

Message the current release thread with: the branch, the reviewed sha, the part's draft
[changelog](#changelog) lines, and whether it needs a migration or a production data change. The part
gets **no pull request of its own**. If no release thread exists, ask the coordinator to start one;
never open a pull request to `main` from a part thread.

If the release thread asks for a fix, push it to the part branch, review the new diff, and send the
new sha.

## 4. Run the release

The release thread:

1. Merges each handed-over sha into the staging branch (merge commits), resolving conflicts there,
   and runs `bun run publisher:release:verify` after each merge, because two clean parts can still
   leave the combined renderer manifest stale.
2. Opens **one** pull request from the staging branch to `main` once the first part lands, as a
   draft, and keeps adding parts while the batch is open. Its description lists every part, carries
   screenshots of the visible changes, and never names or quotes a playtester.
3. Updates the changelog with one entry for the release; see [Changelog](#changelog).
4. Closes the batch when it is complete and the [cadence](#cadence) allows a release. Later parts
   wait for the next batch.
5. While the pull request is still a draft, runs a high-effort code review on the whole batch and
   fixes every finding in one push. Only then marks it ready, because marking ready starts the full
   CI run and every later push runs it again. Fixes everything the review bots find in one more push,
   and replies to every review comment.
6. Merges when all of these hold:
   - required checks pass, including `ci_ok` with its three `hosted_play` shards;
   - the branch is up to date with `main`;
   - every requested review has passed and every comment has a reply;
   - if any part carries a migration or a production data change, the owner has confirmed that
     scope as [Production data](#production-data) requires.

   Merge with a merge commit. Never bypass branch protection with admin rights. A request from the
   owner to ship or deliver the batch is the approval to merge and deploy; no second "go" is needed,
   except for the migration and data scope above.
7. Checks that the `deploy-main` run finished, then tells the coordinator the release shipped, with
   its merge sha and the parts it carried. For the next batch it restarts its branch from the new
   `main`, unless the coordinator names a new release thread.

Green CI does not wake a waiting thread. After marking ready, schedule a check about 20 minutes
later instead of waiting.

## Cadence

At most one release a day (owner's decision, 2026-12-12). Whatever is reviewed and green by the
end of the day ships together as that day's release; later parts wait for the next day's batch. A
day without anything ready has no release. Only a
[live-site fix](#when-a-change-may-ship-alone) may ship a second release on the same day.

## When a change may ship alone

Only a fix for something broken on the live site (players cannot play, data at risk, a security
hole) skips the batch. In that one case the part thread opens its own pull request from its own
branch to `main`, after [Make the part ready](#2-make-the-part-ready), and merges it under the
conditions of step 4.6. It then tells the release thread, which merges the new `main` into the
staging branch so the two do not diverge.

## Changelog

Players read the changelog as the "What's new" page at `dune.zone/changelog`. Its source is
`src/shared/changelog/releases.ts`, which exports `RELEASES`, newest first, with one
entry per release (the release that first carries the page adds the first entry):

- `date`: the day the release ships, as `YYYY-MM-DD`;
- `title`: a short headline a player understands, at most 48 characters (its link preview needs
  that, and a test enforces it);
- `changes`: one line per player-visible change, each with `kind` (`new`, `improved` or `fixed`),
  `area` (`Play`, `Site` or `Tools`) and `text`, one plain sentence ending in punctuation.

Each part thread drafts its change lines in its hand-over message. The release thread writes the
entry on the staging branch before it opens or updates the release pull request, and fixes the date
on the day it merges. Lines carry no pull request numbers, links, code or playtester names. Each release gets its own
link-preview card automatically; if a change redraws `ReleaseCard.tsx`, raise `RELEASE_CARD_LAYOUT`
in `releases.ts`. A change
nobody can see gets no line.

## Production data

Administrative production writes (direct database edits, CLI or dashboard mutations, imports,
repairs) and production migrations need the owner's explicit request and confirmation of the exact
scope; see "Production data writes" in [`AGENTS.md`](../../../AGENTS.md) and
[`docs/convex-migrations.md`](../../../docs/convex-migrations.md). A request to ship a batch does not
cover them. Never create test entities on production.
Read-only checks need no approval.
