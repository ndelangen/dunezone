import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { homebrewReference, plainReference, rulesetReferenceMeta } from '../RulesetReferencePanel.stories.fixture';
import { CheatSheetReference } from './CheatSheetReference';

/* Variant A of the Ruleset reference Panel: one scroll with a section a topic. */
const meta = preview.meta({
  ...rulesetReferenceMeta,
  title: 'Play/Panels/Ruleset reference/Cheat sheet',
  component: CheatSheetReference,
  args: homebrewReference(),
});

/** A homebrew in Revival: Battle, Revival and Setup lead, and Revival says it is the phase right now. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('Paid revival')).toBeVisible());
  },
});

/** A ruleset with no house rules and no rulebook: the dialing and the factions remain, and the empty sections say so. */
export const PlainRuleset = meta.story({
  args: plainReference(),
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByText('This ruleset adds no other house rules.')).toBeVisible());
  },
});
