import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { RuleCardsReference } from './RuleCardsReference';

/* Variant E of the Ruleset reference Panel: every rule a card, filtered along the top. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Rule cards',
  component: RuleCardsReference,
  args: homebrewReference(),
});

/** A homebrew in Revival: every rule shown, the Revival cards lit. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Paid revival')).toBeVisible());
  },
});

/** A ruleset with no house rules: the dialing and the factions lines as cards, under a note. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Advanced dialing')).toBeVisible());
  },
});
