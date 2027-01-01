import preview from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { pageStoryMeta } from '../../../storybookConfig';

const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Tutorial/Tabletop Simulator',
  args: { path: '/tutorial/tabletop-simulator' },
});

/** One path for a new player: buy it, learn the controls, join a game, our table with a placeholder for its video, then hosting. */
export const Guide = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'Dune in Tabletop Simulator', level: 1 }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(page.getByText('Video coming later')).toBeVisible();
    await userEvent.click(page.getByRole('tab', { name: 'Host another mod' }));
    await expect(page.findByRole('link', { name: 'GF9 Classic Dune 2nd Edition' })).resolves.toBeVisible();
  },
});

export const Phone = meta.story({ globals: { viewport: { value: 'appMobile' } } });
