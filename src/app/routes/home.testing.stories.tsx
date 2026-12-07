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
    await expect(page.findByRole('heading', { level: 1, name: 'Make Dune yours' })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Play now' })).toHaveAttribute('href', '/play');
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    for (const link of page.getAllByRole('link', { name: /Create a game/ })) {
      await expect(link).toHaveAttribute('href', '/play/create');
    }
    await expect(page.getByText('Play the Dune board game online in your browser with homebrew.')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Every faction can take a seat.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Explore factions' })).toHaveAttribute('href', '/factions');
    await expect(page.getByRole('link', { name: 'Create your own faction' })).toHaveAttribute(
      'href',
      '/factions/create'
    );
    await expect(page.getByRole('link', { name: 'Write your own' })).toHaveAttribute('href', '/rulesets/create');
    await expect(page.getByRole('link', { name: 'Form an alliance' })).toHaveAttribute('href', '/groups/create');
    await expect(page.getByRole('link', { name: 'Meet the dreamers' })).toHaveAttribute('href', '/groups/dreamers');
    await expect(page.queryByText(/sneak peek/i)).toBeNull();
    await expect(page.queryByText(/coming soon/i)).toBeNull();
  },
});

/* The page holds no board and no table of its own, signed in or not: the opening shows the factions and leads to a new game. */
export const NoBoardSignedOut = meta.story({
  globals: { motion: 'on' },
  parameters: { identity: null },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    /* The tokens rise in from transparent, so wait for the arrival to end before asking whether they show. */
    const atreides = await page.findByRole('img', { name: 'Atreides' });
    await waitFor(() => expect(atreides).toBeVisible(), { timeout: 5000 });
    const spaceOrks = page.getByRole('img', { name: 'Space Orks, a community faction' });
    await waitFor(() => expect(spaceOrks).toBeVisible(), { timeout: 5000 });
    /* Everything that lifts under the pointer leads somewhere. */
    await expect(page.getByRole('link', { name: 'Play Atreides: open the lobby' })).toHaveAttribute('href', '/play');
    await expect(page.getByRole('link', { name: 'Space Orks, a community faction' })).toHaveAttribute(
      'href',
      '/factions/space-orks'
    );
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
    await expect(page.findByRole('heading', { name: 'Every faction can take a seat.' })).resolves.toBeVisible();
    const homepage = canvasElement.querySelector('[data-homepage-motion]');
    await expect(homepage).toHaveAttribute('data-homepage-motion', 'off');
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
    await expect(page.getByText('Dune Play runs on a computer, with a mouse and a keyboard.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open the lobby' })).toHaveAttribute('href', '/play');
    await expect(page.queryByRole('link', { name: 'Play now' })).toBeNull();
    await expect(page.getAllByRole('link', { name: /Create a game/ })[0]).toHaveAttribute('href', '/play/create');
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    await expect(homepage?.querySelector('canvas')).toBeNull();
  },
});
