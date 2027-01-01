import { testingPreview } from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { pageStoryMeta } from '../../../storybookConfig';

const meta = testingPreview.meta({
  ...pageStoryMeta,
  title: 'Tutorial/Tabletop Simulator',
  args: { path: '/tutorial/tabletop-simulator' },
});

/** The page says its video and our table are still to come, and the second hosting tab opens the steps for a community mod. */
export const HostAnotherMod = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'Dune in Tabletop Simulator', level: 1 }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(page.getByText('Video coming later')).toBeVisible();
    await expect(page.getByText('To be released soon')).toBeVisible();
    await userEvent.click(page.getByRole('tab', { name: 'Host another mod' }));
    await expect(page.findByRole('link', { name: 'GF9 Dune 2nd Edition (opens in a new tab)' })).resolves.toBeVisible();
  },
});

/** The same page on a phone, where the hosting tabs become a picker. */
export const Phone = meta.story({ globals: { viewport: { value: 'appMobile' } } });
