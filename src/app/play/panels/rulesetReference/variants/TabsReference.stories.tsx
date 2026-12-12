import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { TabsReference } from './TabsReference';

/* Variant D of the Ruleset reference Panel: This table, Factions and Rulebooks as tabs. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Tabs',
  component: TabsReference,
  args: homebrewReference(),
});

/** A homebrew in Revival: This table shows the dialing and the house rules by phase. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('KISS dialing')).toBeVisible());
  },
});

/** A ruleset with no house rules: the dialing alone, and a note where the house rules would be. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('This ruleset adds no house rules.')).toBeVisible());
  },
});
