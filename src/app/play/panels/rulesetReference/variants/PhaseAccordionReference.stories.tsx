import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { PhaseAccordionReference } from './PhaseAccordionReference';

/* Variant C of the Ruleset reference Panel: one fold for each phase the ruleset speaks about. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Phase accordion',
  component: PhaseAccordionReference,
  args: homebrewReference(),
});

/** A homebrew in Revival: Revival is open, and each fold counts its house rules. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('2 house rules')).toBeVisible());
  },
});

/** A ruleset with no house rules: only the phases the table itself speaks about fold, with no counts. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Battle')).toBeVisible());
  },
});
