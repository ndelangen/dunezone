import { testingPreview } from '@sb/preview';
import { expect, within } from 'storybook/test';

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
    await expect(page.findByRole('heading', { level: 1, name: 'Pull up a chair' })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', '/play');
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    await expect(page.getAllByRole('link', { name: /Create a game/ })[0]).toHaveAttribute('href', '/play/create');
    await expect(page.getByRole('link', { name: 'Write your own' })).toHaveAttribute('href', '/rulesets/create');
    await expect(page.getByRole('link', { name: 'Form an alliance' })).toHaveAttribute('href', '/groups/create');
    await expect(page.getByRole('link', { name: 'Meet the dreamers' })).toHaveAttribute('href', '/groups/dreamers');
    await expect(page.queryByText(/sneak peek/i)).toBeNull();
    await expect(page.queryByText(/coming soon/i)).toBeNull();
  },
});

/* The page holds no board and no table of its own, signed in or not: the opening invites the reader to the lobby instead. */
export const NoBoardSignedOut = meta.story({
  globals: { motion: 'on' },
  parameters: { identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('link', { name: 'Log in to take a seat' })).resolves.toHaveAttribute(
      'href',
      '/auth/login'
    );
    await expect(page.getByRole('group', { name: 'An empty table with six open seats' })).toBeVisible();
    await expect(canvasElement.querySelector('[data-homepage-motion] canvas')).toBeNull();
    await expect(page.queryByRole('img', { name: /The Dune Play board/ })).toBeNull();
  },
});

/* A phone is told where Play runs and offered the lobby, and keeps the links to a new game and the tutorials. */
export const QuietMobile = meta.story({
  globals: { viewport: { value: 'appMobile' } },
  parameters: { identity: null },
  beforeEach: () => {
    setMotionOverride('off');
    return () => setMotionOverride(null);
  },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { name: 'There is a seat with your name on it.' })).resolves.toBeVisible();
    const homepage = canvasElement.querySelector('[data-homepage-motion]');
    await expect(homepage).toHaveAttribute('data-homepage-motion', 'off');
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    await expect(page.getByText('Dune Play runs on a computer, with a mouse and a keyboard.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the lobby' })).toHaveAttribute('href', '/play');
    await expect(page.queryByRole('link', { name: 'Play now' })).toBeNull();
    await expect(page.getByRole('link', { name: 'Create a game' })).toHaveAttribute('href', '/play/create');
    await expect(homepage?.querySelector('canvas')).toBeNull();
  },
});
