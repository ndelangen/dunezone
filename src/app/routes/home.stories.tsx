import preview from '@sb/preview';
import { expect, within } from 'storybook/test';

import { pageStoryMeta } from './storybookConfig';

const meta = preview.meta({
  title: 'Home',
  ...pageStoryMeta,
});

/** The homepage's primary action stays distinct against the sandy header artwork, and the header leads to a game three ways. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { level: 1, name: 'Make Dune yours' })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', '/play');
    await expect(page.getAllByRole('link', { name: /Create a game/ })[0]).toHaveAttribute('href', '/play/create');
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    await expect(page.queryByText(/sneak peek/i)).toBeNull();
  },
});
