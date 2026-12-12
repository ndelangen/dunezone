import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { PhaseRailReference } from './PhaseRailReference';

/* Variant B of the Ruleset reference Panel: the turn down a rail, the selected phase beside it. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Phase rail',
  component: PhaseRailReference,
  args: homebrewReference(),
});

/** A homebrew in Revival: the rail opens on Revival, with its house rules and every faction free revival. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Paid revival')).toBeVisible());
  },
});

/** A ruleset with no house rules: Revival still shows what each faction revives for free. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Free revival')).toBeVisible());
  },
});
