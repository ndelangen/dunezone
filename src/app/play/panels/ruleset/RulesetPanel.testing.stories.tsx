import { testingPreview } from '@sb/preview';
import { expect, userEvent, waitFor } from 'storybook/test';

import { homebrewArgs, rulesetPanelMeta } from './RulesetPanel.stories.fixture';

const meta = testingPreview.meta({ ...rulesetPanelMeta, title: 'Play/Panels/Ruleset' });

/** Picking a stop on the rail shows that stop: Battle the dialing, Setup each start, Rulebooks the links to the reader. */
export const PicksAStop = meta.story({
  play: async ({ canvas }) => {
    const revival = await canvas.findByRole('button', { name: 'Revival' });
    await expect(revival).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(canvas.getByRole('button', { name: 'Battle' }));
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'KISS dialing' })).toBeVisible());
    await expect(canvas.getByText('The dial stops at 20.')).toBeVisible();
    await expect(revival).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(canvas.getByRole('button', { name: 'Setup' }));
    const [first] = homebrewArgs().factions;
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'At start' })).toBeVisible());
    await expect(canvas.getAllByText(`${first!.spiceCount} spice`)[0]).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: 'Rulebooks' }));
    const link = await canvas.findByRole('link', { name: 'Core rules' });
    await expect(link).toHaveAttribute('href', '/rulesets/dreamrules/rulebooks/core-rules');
    await expect(link).toHaveAttribute('target', '_blank');
  },
});

/** A phase the table has nothing of its own for still opens, with the turn tracker's words and a quiet note. */
export const QuietPhase = meta.story({
  play: async ({ canvas }) => {
    await userEvent.click(await canvas.findByRole('button', { name: 'Storm' }));
    await waitFor(() => expect(canvas.getByText('This table has nothing of its own to add here.')).toBeVisible());
  },
});
