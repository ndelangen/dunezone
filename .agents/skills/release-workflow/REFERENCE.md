# Release workflow reference

CI behaviour that is easy to trip over. Fix the cause in the part branch, before hand-over.

## Checks that fail in CI

- **Panel guidance**: each `panelGuidance` help line is at most 100 characters, and a Panel has at
  most 4 help lines.
- **CodeScene**: new code with a condition that combines two branches (`a && b`, `a || b` in one
  `if`) fails the code health gate. Split the condition or name it.
- **Prose**: `bun run check:prose` sweeps every markdown file, skills included.

## Flaky or stuck jobs

- The `macos-26` WebGPU shard can wait without a runner and get cancelled. Re-run only the failed
  jobs: `gh api -X POST repos/ndelangen/dunezone/actions/runs/<run_id>/rerun-failed-jobs`.
- A `hosted_play` failure the diff did not cause is logged on the Play map issue (#1007), and on
  #1045 for `hosted_play`, then re-run.
- A rate-limited review bot is not a gate.

## Merging

- GitHub auto-merge does not fire while the branch is behind `main`; update the branch first.
- Only a merge to `main` deploys. If a merge recorded on `main` started no `deploy-main` run,
  dispatch the workflow on `main` (see [`docs/deployment.md`](../../../docs/deployment.md)).
