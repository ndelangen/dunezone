import { testingPreview } from '@sb/preview';
import { expect, userEvent, waitFor } from 'storybook/test';

import { db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';
import { openVideoPicker, withVideoTags } from './videos.stories.fixture';

const meta = testingPreview.meta({
  title: 'Videos',
  ...pageStoryMeta,
  args: { path: '/videos/watch?v=teFtMnO17_s' },
  parameters: { ...pageStoryMeta.parameters, database: db(withVideoTags) },
});

/** Two factions are picked, one of them let go again, and the rest are sent together and show as suggested. */
export const SuggestSeveralFactions = meta.story({
  play: async ({ canvasElement }) => {
    const page = await openVideoPicker(canvasElement, 'Suggest related factions');
    const pick = async (name: string) =>
      await userEvent.click(await page.findByRole('option', { name }, { timeout: 10_000 }));
    await pick('Fremen');
    await pick('Emperor');
    await pick('Spacing Guild');
    await expect(page.getByRole('option', { name: 'Emperor' })).toHaveAttribute('aria-selected', 'true');
    await pick('Emperor');
    await userEvent.click(page.getByRole('button', { name: 'Suggest 2' }));
    await expect(await page.findByText('Fremen, suggested')).toBeVisible();
    await expect(await page.findByText('Spacing Guild, suggested')).toBeVisible();
    await expect(page.queryByText('Emperor, suggested')).toBeNull();
  },
});

/** Typing narrows the languages and Enter takes the first; words that match nothing pick nothing. */
export const CorrectTheLanguage = meta.story({
  play: async ({ canvasElement }) => {
    const page = await openVideoPicker(canvasElement, 'Correct the language');
    const field = await page.findByRole('searchbox', { name: 'Search languages' });
    await userEvent.type(field, 'Klingon{Enter}');
    /* The popover fades in, and moves as the list empties, so its words take a moment to show. */
    await waitFor(() => expect(page.getByText('No matching languages')).toBeVisible());
    await userEvent.clear(field);
    await userEvent.type(field, 'swed{Enter}');
    await expect(await page.findByText('Swedish, suggested')).toBeVisible();
  },
});

/** A player is found by name, suggested, and waits for an admin; the people already named stay ticked. */
export const SuggestAPlayer = meta.story({
  args: { path: '/videos/watch?v=Js_WINTqtjo' },
  play: async ({ canvasElement }) => {
    const page = await openVideoPicker(canvasElement, 'Suggest players');
    await expect(await page.findByRole('option', { name: 'Chani' }, { timeout: 10_000 })).toHaveAttribute(
      'aria-disabled',
      'true'
    );
    await userEvent.type(page.getByRole('searchbox', { name: 'Search players' }), 'gurn');
    await userEvent.click(await page.findByRole('option', { name: 'Gurney' }, { timeout: 10_000 }));
    await userEvent.click(page.getByRole('button', { name: 'Suggest' }));
    await expect(await page.findByText('Gurney, suggested')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Chani' })).toHaveAttribute('href', '/profiles/chani');
  },
});
