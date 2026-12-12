---
name: release-workflow
description: How a feature, bug fix or other change travels from idea to dune.zone in batched releases, where one release thread owns a staging branch and the single pull request to main. Use when starting work on a feature or bug, when work is ready to hand over, when opening, reviewing or merging a release, or when deciding whether something may ship now.
---

# Release workflow

Every merge to `main` is a production release: `deploy-main.yml` deploys the application Worker,
the game Worker and Convex, and runs the full CI first. A release costs CI minutes, review credits,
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
5. Iterate on the branch until the owner approves. Then move to step 2.

Changes nobody can see (refactors, fixes with an obvious right answer, CI work) skip this step.

## 2. Make the part ready

1. Bring the branch up to date with `main`.
2. Run the checks the change touches (`bun run check`, the relevant tests, `bun run check:prose` for
   markdown). See [REFERENCE.md](REFERENCE.md) for checks that fail in CI but not locally.
3. Run `/code-review high` on the branch's diff against `main`. Fix **every** finding in the same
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

1. Merges each handed-over sha into the staging branch (merge commits), resolving conflicts there.
2. Opens **one** pull request from the staging branch to `main` once the first part lands, as a
   draft, and keeps adding parts while the batch is open. Its description lists every part, carries
   screenshots of the visible changes, and never names or quotes a playtester.
3. Updates the changelog with one entry for the release; see [Changelog](#changelog).
4. Closes the batch when it is complete and the [cadence](#cadence) allows a release. Later parts
   wait for the next batch.
5. Marks the pull request ready, runs `/code-review high` on the whole batch, fixes every finding,
   and replies to every review comment.
6. Merges when all of these hold:
   - required checks pass, including `ci_ok` with its three `hosted_play` shards;
   - the branch is up to date with `main`;
   - every requested review has passed and every comment has a reply.

   Merge with a merge commit. Never bypass branch protection with admin rights. A request from the
   owner to ship or deliver the batch is the approval to merge and deploy; no second "go" is needed.
7. Checks that the `deploy-main` run finished, then tells the coordinator the release shipped, with
   its merge sha and the parts it carried. The next batch starts on a fresh staging branch.

Green CI does not wake a waiting thread. After marking ready, schedule a check about 20 minutes
later instead of waiting.

## Cadence

> Placeholder until the owner decides: at most one release every two days, and only when the batch
> is complete.

## When a change may ship alone

Only a fix for something broken on the live site (players cannot play, data at risk, a security
hole) skips the batch. It still goes through steps 2 and 4, and the release thread merges it into
the open batch afterwards so the two do not diverge.

## Changelog

Players read the changelog as the "What's new" page at `dune.zone/changelog`. Its source is
`src/app/routes/_app/changelog/releases.ts`, which exports `RELEASES`, newest first, with one
entry per release:

- `date`: the day the release ships, as `YYYY-MM-DD`;
- `title`: a short headline a player understands;
- `changes`: one line per player-visible change, each with `kind` (`new`, `improved` or `fixed`),
  `area` (`Play`, `Site` or `Tools`) and `text`, one plain sentence.

Each part thread drafts its change lines in its hand-over message. The release thread writes the
entry on the staging branch before it opens or updates the release pull request, and fixes the date
on the day it merges. Lines carry no pull request numbers, code names or playtester names. A change
nobody can see gets no line.

## Production data

Administrative production writes (direct database edits, CLI or dashboard mutations, imports,
repairs) need the owner's explicit request and confirmation of the exact scope; see "Production
data writes" in [`AGENTS.md`](../../../AGENTS.md). Never create test entities on production.
Read-only checks need no approval.
