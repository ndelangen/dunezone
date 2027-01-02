# Automatic code-health reports

The extra checks run through GitHub and CI. They need no manual review request or agent instruction.
The tools use free offerings, and the workflows use standard GitHub-hosted runners for this
public repository. Axe-core is excluded.

## Repository settings for advisory reviews

Keep review tools outside the required checks. They can report findings on a pull request.
Leave automatic fixes and approvals off. When a free allowance runs out, reviews can wait for
the next reset. A skipped review tells us nothing about the change.

The [React Doctor workflow](../../.github/workflows/react-doctor.yml) runs on pull requests
ready for review. The action reads the full list of changed files with Git and skips analysis
when none qualify. GitHub's path filters only check the first 300 files, so we leave them off.
The job summary shows new findings. A red job means the scan failed. Findings leave the job
green. Neither result blocks a merge.

The [advisory reviews](../../.github/workflows/advisory-review.yml) compare the proposed merge
with its first parent. Each tool lists up to 25 new findings in the GitHub Actions job summary.
The job has read-only access. It posts no PR comments, applies no fixes and never gates a merge.
Findings leave the job green. A red job means a scan failed to run or finish.

- dependency-cruiser flags new runtime cycles and direct or indirect paths from the kit to the
  database or from shared and server code to the browser app.
- zizmor checks GitHub workflows and local actions offline.
- Stylelint checks authored CSS under `src` for [invalid properties and values](../../.github/stylelint.json)
  and shorthand declarations that override earlier properties. It skips generated stylesheets.
- Lychee checks relative file links and heading anchors in Markdown offline. It scans both complete
  trees so deleting a target shows up even when the document linking to it stays the same.
  External websites and site routes such as `/admin` stay out of the report.

To update zizmor, copy the version and SHA-256 digest of the x86-64 Linux wheel from
[PyPI](https://pypi.org/project/zizmor/#files) into [zizmor.txt](../../.github/requirements/zizmor.txt).
Check that a new workflow finding still shows its filename and line number. The report
([advisory-review.ts](../../scripts/advisory-review.ts)) reads the scanner's JSON fields directly. Bun locks dependency-cruiser and Stylelint with the
other development tools. When updating Lychee, pin the Linux x86-64 archive and its SHA-256
digest from the [release](https://github.com/lycheeverse/lychee/releases) together in the workflow.

Vortex and PR Quorum post review comments. Their GitHub Apps can read code and post checks
without permission to push commits. Keep Vortex findings neutral and leave Auto patch and
Auto land off for this repository.

[MergeHarbor](../../.mergeharbor.yml) reviews pull requests when they open or reopen.
It skips drafts until the author marks them ready. It posts up to three findings inline
and lists the rest in the summary. Test gap estimates can miss tests that exercise a
function through its callers, so we keep those estimates on the dashboard. If a summary
is missing, check the dashboard for errors. To request a fresh review after a failure
or a later push, comment `@mergeharbor review` on the PR.

[cubic](../../cubic.yaml) also reviews pull requests automatically. Both tools leave
descriptions intact and cannot approve or block merges under these settings. Authors
and reviewers decide when to resolve threads.
[CodeAnt](../../.codeant/quality_gates_conditions.json) has its quality gate disabled.
These settings take effect on `main` for apps connected to this repository.

DeepSource reviews JavaScript and TypeScript with its failure conditions off. Qlty posts
inline comments on new issues. Leave its formatting and coverage checks off.

## Source and test reports

The [Code health workflow](../../.github/workflows/code-health.yml) runs on source-changing pull
requests, weekly on Tuesday at 04:17 UTC, and when its configuration lands on `main`. It also has a
manual run button for checking configuration changes.

Semgrep Community Edition scans `src`, `convex`, `workers` and `scripts` with the community security
audit rules. It uses no account, API token, AI credits or hosted paid features. Generated files stay
out through [`.semgrepignore`](../../.semgrepignore). Findings appear in
[GitHub code scanning](https://github.com/ndelangen/dunezone/security/code-scanning), and the run's
`code-health` artifact retains the SARIF report. Fork PRs retain an artifact without trying to write
to the repository's security dashboard.

The scanner version lives in [semgrep.in](../../.github/requirements/semgrep.in). Its
[requirements lock](../../.github/requirements/semgrep.txt) pins the full dependency set and SHA-256
hashes. CI installs wheels only and requires every package to match a committed hash. Changes to
either requirements file run the Code health workflow on pull requests and on `main`. The input also
constrains installation, so a scanner version that differs from the lock fails CI.

Rule-specific `nosemgrep` comments record reviewed exceptions beside the expression: fixed test
fixtures, loopback publication probes, and the Rulebook reader's publisher-generated markup.
The reader accepts only permanent Edition paths, rejects redirects, and checks the artifact for
active content before insertion. Its tests cover executable URLs hidden with character references
and browser URL whitespace handling. This parser relies on the publisher's trusted HTML and CSS;
it is not a general sanitizer for arbitrary HTML. The publisher writes stylesheet text through
React's style escaping, including protection against a closing `</style>` sequence.

Stryker mutates `src/shared/play/loadTarget.ts` and runs its existing seam suite. This trial checks
the guards that keep load tests away from application deployments and bound their lifetime and
accounts. It uses a standalone Vitest configuration with relative imports and no application or
backend startup. The sandbox excludes the root tsconfig because Stryker's compiler API discovery
can resolve the native TypeScript package through Bun's shared dependency directory. The ordinary
application typecheck still uses the native compiler.

Stryker's instrumenter has a scoped Babel 8 override; the application build keeps Babel 7.
A Babel 8.0.6 trial on the same source reduced React Compiler success events from 967 to 871.
Defaulted destructured parameters hit the upstream [React Compiler issue #36868](https://github.com/react/react/issues/36868).
Both builds completed, so a successful build alone does not establish compatibility.
Revisit the application upgrade when the stable compiler handles those parameters without losing optimizations.
Run `bun run test:mutation` locally with Node 26. The artifact includes `mutation.html` and
`mutation.json`, which identify the code changes the tests missed. The mutation score is advisory;
an initial test failure or scanner failure still fails the reporting job. Mutation coverage stays
in this report, while Codecov keeps ownership of ordinary code coverage.

## Updating the scanner

Edit `.github/requirements/semgrep.in`, then regenerate the lock with uv 0.13.7:

```bash
uv pip compile --python-version 3.14 --python-platform x86_64-manylinux_2_39 \
  --only-binary :all: --generate-hashes \
  --output-file .github/requirements/semgrep.txt .github/requirements/semgrep.in
```

The target matches the Ubuntu 26.04 runner's architecture and Python version; `manylinux_2_39` is a glibc floor that runner meets. The existing
lock keeps compatible dependency versions; use `--upgrade-package NAME` when deliberately updating
a dependency. Review version changes under the repository's dependency policy.

Verify the lock in a clean Linux x86_64 environment with Python 3.14:

```bash
python -m pip install --only-binary=:all: --require-hashes \
  --constraint .github/requirements/semgrep.in \
  --requirement .github/requirements/semgrep.txt
python -m pip check
semgrep --version
```

Commit the input and generated lock together. The Code health workflow exercises the scanner with
the repository's security rules before publishing its findings.

## Repository security

The [Scorecard workflow](../../.github/workflows/scorecard.yml) runs weekly on Wednesday at 04:43
UTC and when its configuration lands on `main`. It checks repository and workflow practices,
publishes findings to GitHub code scanning, and retains a SARIF artifact. Findings
retain their original severities and fingerprints. A normalization step replaces Scorecard's
invalid repository-wide location placeholder with the repository root, without inventing a source
file or line. The artifact retains both the original and normalized SARIF. Its published results
also appear in the [Scorecard viewer](https://scorecard.dev/viewer/?uri=github.com/ndelangen/dunezone).
It uses the workflow token and GitHub OIDC rather than a personal access token.

These reporting jobs are outside `ci_ok` and do not add required merge checks. Their findings need
source review before a fix; a score is not a reason to weaken a rule or rewrite working code.

## Dependency safety and updates

The Socket GitHub app checks dependency changes automatically and reports suspicious package
behaviour on PRs. Install it only on `ndelangen/dunezone` and keep the free plan. Its settings and
scan quota live in [Socket](https://socket.dev/dashboard).

The Renovate GitHub app reads [`renovate.json`](../../renovate.json). Routine updates run on Monday
before 07:00 in Amsterdam, after a three-day release delay that matches Bun's `minimumReleaseAge`. Our own
`storybook-addon-convex` is exempt from both delays, because Storybook's tests check each release.
One routine update PR stays open, with at most one created per hour. Security fixes have a separate
one-PR budget and form one group. Every other update, majors included, arrives in one weekly "All
dependencies" PR, except for these approval groups, which wait on the Dependency Dashboard:
- the Vite+ toolchain (Vite+, Vitest, Oxlint, Oxfmt, Rolldown), because the Bun catalog must equal
  the versions `vite-plus` pins;
- tabletop rendering (React, React DOM, their types, React Three Fiber, Drei, three and
  three-mesh-bvh), so the Fiber patch and the hosted_play pixel checks move with them;
- sharp, because a bump renames every raster variant and needs `bun run media:lock`;
- Satori, which needs native Worker verification and a look at the rendered cards, because it moves
  its layout defaults towards CSS (see [social images](social-images.md)).

Majors stay off where a consumer cannot take them yet: the `typescript` compiler API package,
Babel 8 for TanStack Start, `@convex-dev/auth` 2 and overrides. Node stays on the newest line Convex
runs `"use node"` actions on (`convex.json` `node.nodeVersion`), with `.nvmrc` and `engines` moving
together. Ranges in `package.json` move up with each update (`rangeStrategy: bump`), so a release
inside an existing `^` range still reaches the weekly PR instead of staying unnoticed. A lockfile
refresh before 07:00 on the first day of each month moves transitive packages. The local Convex backend
and dashboard images are left out: they move by hand together with the precompiled backend release
in `scripts/verify-hosted-play-stack.ts`.
Automatic merging is off. Security updates can bypass the routine schedule under Renovate's
security-update behaviour.

Renovate owns automated update PRs. Dependabot security updates stay disabled and there is no
Dependabot version-update configuration, avoiding two bots proposing the same change. The existing
`bun audit` check remains in CI, alongside Socket's package-behaviour checks.
