import preview from '@sb/preview';
import { expect, within } from 'storybook/test';

import { pageStoryMeta } from './storybookConfig';

const meta = preview.meta({
  title: 'Home',
  ...pageStoryMeta,
});

/** The homepage's primary action stays distinct against the sandy header artwork. Its links and copy are checked in the testing stories. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { level: 1, name: 'Play the classic Dune board game online' })
    ).resolves.toBeVisible();
  },
});
