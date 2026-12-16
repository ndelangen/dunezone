# ADR-0008: The visual review is a pull request artifact

**Status:** Accepted (2026-12-16). Supersedes [ADR-0007](0007-chromatic-captures-two-stories.md) for
the tool; its choice of two captured stories stays. The visual and testing story split of
[ADR-0004](0004-visual-stories-and-testing-stories.md) stays.

## Context

Chromatic billed every snapshot. Capturing every visual story spent the free allowance within days,
so ADR-0007 cut the capture to two stories, and a regression showed only when it reached one of
them. Chromatic also hosted each branch's Storybook, the link agents used to show a change before it
merged, and those builds stopped whenever the allowance ran out.

GitHub's pull request artifacts (public preview, 15 December 2026) attach an HTML or Markdown
document to a pull request's Artifacts tab through `PUT /repos/{owner}/{repo}/pulls/{number}/artifacts/{name}`.
Cloudflare Worker Previews give one Worker a separately addressed deployment per pull request. GitHub
runners and both of those cost nothing on this public repository.

## Decision

- `visual-review.yml` builds Storybook twice, from the pull request's merge commit and from its first
  parent, the base branch the run compares against. One capture job screenshots the stories tagged
  `visual-review` in both builds with Playwright (`scripts/visual-review/`), at 1200 by 900, with
  reduced motion and a fixed date, once each frame holds still.
- Two stories carry the tag, the same two Chromatic captured: `Factions/Detail` and
  `Play/Panels/Battle plan/Planned` (the product owner's call, 2026-12-16). Capturing every visual
  story was built and measured first: about 1,160 stories, eight jobs and 80 runner minutes a run.
- A story that differs is captured again on both sides. When the retake matches, the difference was
  noise. When either side differs from its own first capture, the story is reported as unstable.
  Differences below 16 pixels are noise; on identical builds they came from twinkling stars and
  text antialiasing.
- `visual-review.yml` runs inside PR CI with no secret and no write permission. Publishing happens in
  `visual-review-publish.yml`, a `workflow_run` workflow, so it always runs main's definition: a branch
  cannot edit it to reach the Cloudflare token. It takes only data from the pull request's run.
- That workflow attaches one self-contained HTML page, **Visual changes**, to the pull request:
  changed, new, unstable, failed and removed stories, each with main's and the branch's capture, a
  slider and a highlight of the changed pixels, and links to both Storybooks. Images are embedded once
  each, largest change first, up to a byte budget; a refused page is sent again with fewer images.
- It publishes the head build as the Worker Preview `pr-<number>` of the Storybook Worker, at
  `https://pr-<number>-dune-zone-storybook.ndelangen.workers.dev`, from the `storybook-preview`
  environment, whose deployments are restricted to main. `storybook-preview-cleanup.yml`
  sweeps hourly and deletes the Previews of recently closed pull requests: a schedule runs main's
  definition, and GitHub blocks `pull_request_target` in public repositories.
- The capture server answers requests as the Storybook Worker does: the build's `_redirects` fixtures,
  and media by `isMediaPath`, from the run's generated images first and production otherwise.
- The review is informational, like Chromatic's was: it is not part of `ci_ok`, and nobody accepts a
  baseline. The reviewer reads the report on each pull request.
- A moving part inside a captured story carries `data-visual-ignore`, which the capture masks.

## Consequences

- A regression shows only when it reaches one of the two screens, as before. Adding a story is one
  tag; `shard.ts` splits a larger set across jobs if the set grows.
- The review costs three jobs of a few minutes each after verify: two Storybook builds and one
  capture. The report arrives after `ci_ok`, so a merge at `ci_ok` does not wait for it.
- Art under `/image` and `/web` comes from the head checkout for both sides, so an art change is not
  a visual change; ADR-0004 keeps content out of the review on purpose.
- `visual-review-publish.yml` only runs once it is on main, so the pull request that adds it gets no
  report of its own.
- There is no stored baseline. Both sides are captured in the same run on the same runner type, so a
  runner image or font change does not show as a change.
- Branch Storybook links work once the `storybook-preview` GitHub environment holds a
  `CLOUDFLARE_API_TOKEN` with Workers Scripts edit permission and only main may deploy to it. That
  permission is account-wide: it can deploy any Worker of the account, which is why only workflows
  defined on main can read it. Until it is set the report links main's Storybook only.
- Artifacts are a GitHub preview feature. Each reader turns on "Pull Request Artifacts" under Feature
  preview to see the tab. The report is also kept as the `visual-report` workflow artifact.

## Considered options

- Keeping Chromatic for two stories and adding artifacts beside it. Rejected: two services for one
  review, and the branch Storybook would still stop at the allowance.
- Storing main's screenshots as a baseline per commit. Rejected: about 430 MB a commit, and a
  baseline from another run picks up runner noise that a same-run comparison does not.
- Deploying the Preview from the pull request's own run with a base-branch checkout. Rejected in
  review: the workflow file itself comes from the pull request, so a branch could read the token.
- Custom domain Previews under `storybook.dune.zone`. Rejected for now: a hostname two levels below
  `dune.zone` needs a certificate the zone's Universal SSL does not cover.
