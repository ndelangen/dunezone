import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { SearchFirstReference } from './SearchFirstReference';

/* Variant F of the Ruleset reference Panel: a search over every entry. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Search first',
  component: SearchFirstReference,
  args: homebrewReference(),
});

/** A homebrew in Revival with nothing typed: the Revival entries lead. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Right now: Revival')).toBeVisible());
  },
});

/** A ruleset with no house rules: the factions revival leads, then the dialing. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Advanced dialing')).toBeVisible());
  },
});
