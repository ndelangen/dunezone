import preview from '@sb/preview';
import { expect, within } from 'storybook/test';

import { expectWithinWidth } from './pagePlay';
import { findTitledPage, titled } from './site.stories.fixture';
import { pageStoryMeta } from './storybookConfig';

const meta = preview.meta({
  title: 'Site',
  ...pageStoryMeta,
});

/**
 * The most-reached message in the application.
 * The band collapses and the message is dealt as a treachery card, with the boxed way home beneath it;
 * the band keeps the name and the sentence for screen readers.
 */
export const NotFound = meta.story({
  args: { path: '/a-page-that-does-not-exist' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'Page not found' }, { timeout: 30_000 })
    ).resolves.toBeInTheDocument();
    const band = within(page.getByRole('banner'));
    await expect(
      band.getByText('The address may be mistyped, or whatever lived here has since been removed.')
    ).toBeInTheDocument();
    /* One message: the card says it all, with no pane repeating it. */
    await expect(page.queryByRole('heading', { name: 'This page does not exist' })).toBeNull();
    const back = await page.findByRole('link', { name: 'Go home' }, { timeout: 30_000 });
    await expect(back).toHaveAttribute('href', '/');
    await expect(back.closest('main')).not.toBeNull();
  },
});

/** The same page at phone width: the dealt card narrows with the column, so its tilt never pushes the page sideways. */
export const NotFoundPhone = meta.story({
  args: { path: '/a-page-that-does-not-exist' },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const back = await page.findByRole('link', { name: 'Go home' }, { timeout: 30_000 });
    await expectWithinWidth(canvasElement, [back]);
  },
});

export const FuturePlans = meta.story({
  args: { path: '/future-plans' },
  play: titled(/^Future plans$/),
});

/** The blog's numbered list of posts, newest first, each title opening its post. */
export const Blog = meta.story({
  args: { path: '/blog' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('link', { name: 'Why Dune?' }, { timeout: 30_000 })).resolves.toHaveAttribute(
      'href',
      '/blog/why-dune'
    );
  },
});

/** One post, "Why Dune?", as a reading page: its title, byline and summary at the top of the column, then a video that loads only when played, photographs, a link to the Dreamrules Workshop mod, and the Dream Rulebook cover to close. */
export const BlogPost = meta.story({
  args: { path: '/blog/why-dune' },
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { level: 1, name: 'Why Dune?' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(page.findByRole('button', { name: 'Play MCDM Plays Dune - Round 1' })).resolves.toBeVisible();
    await expect(page.findByRole('link', { name: 'Dreamrules TTS mod' })).resolves.toHaveAttribute(
      'href',
      'https://steamcommunity.com/sharedfiles/filedetails/?id=2859509846'
    );
  },
});

export const BlogPostPhone = meta.story({
  args: { path: '/blog/why-dune' },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    const page = await findTitledPage(canvasElement, /^Why Dune\?$/);
    const video = await page.findByRole('button', { name: 'Play MCDM Plays Dune - Round 1' });
    const figures = await page.findAllByRole('figure');
    await expect(figures.length).toBeGreaterThan(1);
    await expectWithinWidth(canvasElement, [video, ...figures]);
  },
});

/** What's new: every release newest first, its date, headline and changes. Look A, the timeline: a large faded date beside each release, changes grouped into New, Improved and Fixed. */
export const Changelog = meta.story({
  args: { path: '/changelog' },
  play: async ({ canvasElement }) => {
    const page = await findTitledPage(canvasElement, /^What's new$/);
    await expect(
      page.findByRole('heading', { level: 2, name: 'Dune Play is here' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
  },
});

/** Look B for review: one Section per release, each change one line with its kind and area beneath. */
export const ChangelogSections = meta.story({
  args: { path: '/changelog?look=sections' },
  play: titled(/^What's new$/),
});

/** Look C for review: each release on its own pane, with coloured New, Improved and Fixed badges. */
export const ChangelogCards = meta.story({
  args: { path: '/changelog?look=cards' },
  play: titled(/^What's new$/),
});

/** Look D for review: each release grouped by where it changed, Play first. */
export const ChangelogAreas = meta.story({
  args: { path: '/changelog?look=areas' },
  play: titled(/^What's new$/),
});

/** The changelog at phone width: the date moves above the headline and nothing pushes the page sideways. */
export const ChangelogPhone = meta.story({
  args: { path: '/changelog' },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    const page = await findTitledPage(canvasElement, /^What's new$/);
    const articles = await page.findAllByRole('article');
    await expectWithinWidth(canvasElement, articles);
  },
});

/** The same page at phone width, where each picture sits above its terms. */
export const GlossaryPhone = meta.story({
  args: { path: '/glossary' },
  globals: { viewport: { value: 'appMobile' } },
  play: async ({ canvasElement }) => {
    const page = await findTitledPage(canvasElement, /glossary/i);
    await expect(page.findByRole('heading', { name: 'Troop' }, { timeout: 30_000 })).resolves.toBeVisible();
    const topics = [...canvasElement.ownerDocument.querySelectorAll('section[id^="topic-"]')];
    await expect(topics.length).toBeGreaterThan(1);
    await expectWithinWidth(canvasElement, topics);
  },
});
