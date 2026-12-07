import { testingPreview } from '@sb/preview';
import { expect, waitFor, within } from 'storybook/test';

import { setMotionOverride } from '@app/styles/motion';

import { pageStoryMeta } from './storybookConfig';

const meta = testingPreview.meta({
  title: 'Home',
  ...pageStoryMeta,
});

export const Navigation = meta.story({
  globals: { motion: 'on' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { level: 1, name: 'Dune Play is live' })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', '/play');
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    await expect(page.getByRole('link', { name: 'Create a game' })).toHaveAttribute('href', '/play/create');
    await expect(page.getByRole('link', { name: 'Write your own' })).toHaveAttribute('href', '/rulesets/create');
    await expect(page.getByRole('link', { name: 'Form an alliance' })).toHaveAttribute('href', '/groups/create');
    await expect(page.getByRole('link', { name: 'Meet the dreamers' })).toHaveAttribute('href', '/groups/dreamers');
    await expect(page.queryByText(/sneak peek/i)).toBeNull();
    await expect(page.queryByText(/coming soon/i)).toBeNull();
  },
});

/* With room for it, the opening mounts the live table's scene in place of the still, signed in or not. */
export const LiveBoardSignedOut = meta.story({
  globals: { motion: 'on' },
  parameters: { identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByText('The board above is a live table, running in your browser.')).resolves.toBeVisible();
    await expect(page.queryByRole('link', { name: 'Log in' })).toBeNull();
    await waitFor(() => expect(canvasElement.querySelector('[data-homepage-motion] canvas')).not.toBeNull(), {
      timeout: 30_000,
    });
  },
});

/* A phone is told where Play runs and offered the lobby, never the table itself. */
export const QuietMobile = meta.story({
  globals: { viewport: { value: 'appMobile' } },
  beforeEach: () => {
    setMotionOverride('off');
    return () => setMotionOverride(null);
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { name: 'Three steps to your first game.' })).resolves.toBeVisible();
    const homepage = canvasElement.querySelector('[data-homepage-motion]');
    await expect(homepage).toHaveAttribute('data-homepage-motion', 'off');
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    await expect(page.getByText('Dune Play runs on a computer, with a mouse and a keyboard.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the lobby' })).toHaveAttribute('href', '/play');
    await expect(page.queryByRole('link', { name: 'Play now' })).toBeNull();
    await expect(page.findByRole('img', { name: /The Dune Play board/ })).resolves.toBeInTheDocument();
    await expect(homepage?.querySelector('canvas')).toBeNull();
  },
});
