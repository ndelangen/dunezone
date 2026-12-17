import preview from '@sb/preview';
import { expect, waitFor } from 'storybook/test';

import { noRulesetArgs, rulesetPanelMeta } from './RulesetPanel.stories.fixture';

/* The Ruleset Panel on its own: the turn down a rail, and what this table plays in the selected phase beside it. */
const meta = preview.meta({ ...rulesetPanelMeta, title: 'Play/Panels/Ruleset' });

/** A homebrew ruleset's game in Revival: the rail opens on Revival, with every faction's free revival from its sheet. */
export const Homebrew = meta.story({
  play: async ({ canvas }) => {
    /* The Panel fades in as it opens, so the text is read once it has settled. */
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'Free revival' })).toBeVisible());
  },
});

/** A game created from no ruleset: no ruleset is named and the rail ends at the turn, with no rulebooks to link. */
export const NoRuleset = meta.story({
  args: noRulesetArgs(),
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'Free revival' })).toBeVisible());
    await expect(canvas.queryByRole('button', { name: 'Rulebooks' })).toBeNull();
  },
});
