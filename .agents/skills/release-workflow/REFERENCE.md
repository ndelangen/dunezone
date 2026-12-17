# Release workflow reference

Checks that are easy to miss before a pull request, and CI behaviour that is easy to trip over. Fix the
cause in the part branch.

## Checks that are easy to miss

- **Panel guidance**: `src/app/play/panels/panelGuidance.test.ts` caps a guidance's description and
  its help lines together at 4 lines, each at most 100 characters. It runs with the unit tests.
- **CodeScene**: new code with a condition that combines two branches (`a && b`, `a || b` in one
  `if`) fails the code health gate, which runs only in CI. Split the condition or name it.
- **Renderer manifest**: `bun run publisher:release:verify` reports a stale
  `renderer-manifest.generated.ts`; commit its diff before pushing.
- **Prose**: `bun run check:prose` sweeps every markdown file, skills included.

## A red or stuck run

- A red job is read before anything else: follow "A red CI run" in
  [`docs/agents/issue-tracker.md`](../../../docs/agents/issue-tracker.md). Never re-run a failed job
  to get green; a rerun replaces the artifact that explains the failure.
- The `macos-26` WebGPU shard can wait without ever getting a runner and be cancelled with no log.
  That is not a test result: re-run only the failed jobs,
  `gh api -X POST repos/ndelangen/dunezone/actions/runs/<run_id>/rerun-failed-jobs`.
- A rate-limited review bot is not a gate.

## Merging

- GitHub auto-merge does not fire while the branch is behind `main`; update the branch first.
- A merge to `main` does not deploy; the daily release train does. To ship before the next
  departure, or when a departure went missing, dispatch the workflow on `main` (see
  [`docs/deployment.md`](../../../docs/deployment.md)).
