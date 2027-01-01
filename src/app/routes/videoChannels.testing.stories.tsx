import { testingPreview } from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { db } from '@db/storybook';

import { pageStoryMeta } from './storybookConfig';
import { sourcePictures, withVideoTags } from './videos.stories.fixture';

const meta = testingPreview.meta({
  title: 'Videos/People to subscribe to',
  ...pageStoryMeta,
  args: { path: '/videos/channels' },
  parameters: { ...pageStoryMeta.parameters, database: db(withVideoTags) },
  beforeEach: sourcePictures,
});

const SLOW = { timeout: 30_000 };

/** A channel's address opens the rest of the form, and sending it lists the channel under what it makes. */
export const AddAChannel = meta.story({
  args: { path: '/videos/add-channel' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const address = await page.findByRole('textbox', { name: 'Address of the channel' }, SLOW);
    await userEvent.type(address, 'https://www.twitch.tv/videos/1234567');
    await expect(await page.findByText('That is not a YouTube or Twitch channel.')).toBeVisible();
    await userEvent.clear(address);
    await userEvent.type(address, 'twitch.tv/sietch_evenings');
    /* A story has no network, so the channel's own page cannot be read and its name is typed by hand. */
    await userEvent.type(await page.findByRole('textbox', { name: 'Name' }, SLOW), 'Sietch Evenings');
    await userEvent.click(page.getByRole('checkbox', { name: /^Plays/ }));
    await userEvent.click(page.getByRole('button', { name: 'Choose the person behind the channel' }));
    await userEvent.type(await page.findByRole('searchbox', { name: 'Search players' }, SLOW), 'chan');
    await userEvent.click(await page.findByRole('option', { name: 'Chani' }, SLOW));
    await userEvent.click(page.getByRole('button', { name: 'Add channel' }));
    await expect(await page.findByRole('link', { name: 'Sietch Evenings' }, SLOW)).toHaveAttribute(
      'href',
      'https://www.twitch.tv/sietch_evenings'
    );
    await expect(page.getByRole('link', { name: 'Chani' })).toHaveAttribute('href', '/profiles/chani');
  },
});

/** An admin says that a channel is devoted to Dune, which moves it up among the profiles and settles its review. */
export const DevoteAChannel = meta.story({
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('link', { name: 'Edit Arrakeen Table' }, SLOW));
    await userEvent.click(await page.findByRole('switch', { name: 'Devoted to Dune' }, SLOW));
    await userEvent.click(page.getByRole('button', { name: 'Save channel' }));
    const tile = await page.findByRole('article', { name: 'Arrakeen Table' }, SLOW);
    await expect(within(tile).getByRole('link', { name: 'Irulan' })).toHaveAttribute('href', '/profiles/irulan');
    await expect(page.queryByText('Awaiting review')).toBeNull();
  },
});

/** An admin approves a channel a member added. */
export const ApproveAChannel = meta.story({
  args: { path: '/videos/review' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const queue = await page.findByRole('region', { name: /New channels/ }, SLOW);
    await userEvent.click(within(queue).getByRole('button', { name: 'Approve' }));
    await expect(await page.findByText('No new channels left.')).toBeVisible();
  },
});
