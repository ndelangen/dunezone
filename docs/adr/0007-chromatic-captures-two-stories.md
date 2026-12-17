# ADR-0007: Chromatic captures two stories

**Status:** Superseded by [ADR-0008](0008-visual-review-as-pull-request-artifact.md) (2026-12-16). It superseded the capture rule of [ADR-0004](0004-visual-stories-and-testing-stories.md).

## Context

ADR-0004 had Chromatic capture every visual story, about 2,082 by December 2026. Most merges touch a
file that turns TurboSnap off (shared code, Convex, dependencies, media), so each one captured every
story. The account's free snapshot allowance ran out within days of each billing period, and from
then on builds published Storybook but captured nothing.

## Decision

- Chromatic captures two stories: `Factions/Detail`, an app page with header, kit blocks, art and
  theme, and `Play/Panels/Battle plan/Planned`, the Battle plan panel on its own with a full plan.
  (Whole-table stories were tried first, `Play/Journey/Trading` and `Play/Battles/RevealedPiecesStill`,
  but the 3D table took longer than Chromatic's 30 s load limit in both.) The preview sets
  `chromatic.disableSnapshot: true`; these two set it back to `false`.
- TurboSnap is off (no `onlyChanged`, no `externals`): at two snapshots per build it saves nothing.
- Moving parts in a captured story, such as a countdown, carry `data-chromatic="ignore"`.
- The visual and testing story split of ADR-0004 stays, for what a story is about and for CI.

## Consequences

- About two snapshots per build, a few hundred a month, within the free allowance.
- A regression shows in Chromatic only when it reaches one of the two screens. Every story's play
  still runs in the Vitest story shards on every pull request.
- Add a story to the set only when it covers a whole screen the other two do not, and only while the
  monthly total stays inside the allowance.
