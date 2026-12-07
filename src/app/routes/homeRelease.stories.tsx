import preview from '@sb/preview';
import type { ReactNode } from 'react';
import { expect, within } from 'storybook/test';

import { db, ref, storybookViewer } from '@db/storybook';

import { ReleaseVariantContext } from './_app/homepage/releaseVariant';
import type { ReleaseVariantKey } from './_app/homepage/releaseVariant';
import { creatable } from './_app/play/create.route.stories.fixture';
import { signedIn } from './_app/play/index.stories.fixture';
import { productDatabase } from './_app/play/product.stories.fixture';
import { pageStoryMeta } from './storybookConfig';

/*
 * The six release homepages, for Norbert to choose between (2026-12-07).
 * Each story is the whole page with one variant's header and Play chapter; the chapters below are the same in all six.
 * None shows a board: every one of them leads to the lobby and to creating a game.
 * Once one is chosen this file goes with the other five.
 */
const meta = preview.meta({
  title: 'Home/Release',
  ...pageStoryMeta,
});

const variant = (key: ReleaseVariantKey) => (Story: () => ReactNode) => (
  <ReleaseVariantContext value={key}>
    <Story />
  </ReleaseVariantContext>
);

type Page = ReturnType<typeof within>;

/* What every variant's header holds: the way to the lobby, to a new game and to the tutorials. */
const leadsToPlay = async (page: Page) => {
  await expect(page.findByRole('link', { name: 'Play now' }, { timeout: 30_000 })).resolves.toHaveAttribute(
    'href',
    '/play'
  );
  await expect(page.getAllByRole('link', { name: /Create a game/ })[0]).toHaveAttribute('href', '/play/create');
  await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
  await expect(page.queryByRole('img', { name: /The Dune Play board/ })).toBeNull();
};

/* A variant's story: the page with that variant, the header's three ways on, then what the variant itself adds. */
const plays =
  (check: (page: Page) => Promise<void>) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await leadsToPlay(page);
    await check(page);
  };

/** A, signed in: the lobby's tables that still have a seat open, each opening its game, and a tile for a table of your own. */
export const AOpenSeats = meta.story({
  decorators: [variant('a')],
  parameters: signedIn,
  play: plays(async (page) => {
    const games = await page.findByRole('list', { name: 'Games with open seats' }, { timeout: 30_000 });
    await expect(within(games).getAllByRole('link', { name: /^Open / })).toHaveLength(2);
    await expect(within(games).getByRole('link', { name: /Set your own table/ })).toHaveAttribute(
      'href',
      '/play/create'
    );
    await expect(page.getByRole('link', { name: 'See every game' })).toHaveAttribute('href', '/play');
  }),
});

/** A, signed out: an empty table with its seats open, and the way to sign in and come back. */
export const AOpenSeatsSignedOut = meta.story({
  decorators: [variant('a')],
  parameters: { identity: null },
  play: plays(async (page) => {
    await expect(page.findByRole('group', { name: 'An empty table with six open seats' })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in to take a seat' })).toHaveAttribute('href', '/auth/login');
  }),
});

/** A, signed in to an empty lobby: nothing to join, so the page draws the empty table and offers to create it. */
export const AOpenSeatsNoGames = meta.story({
  decorators: [variant('a')],
  parameters: {
    identity: signedIn.identity,
    database: db((baseline) => {
      productDatabase(baseline);
      baseline.authSessions.push({
        $key: 'lobby-session',
        userId: ref(storybookViewer.subjectKey),
        expirationTime: 4_102_444_800_000,
      });
      baseline.authRefreshTokens.push({ sessionId: ref('lobby-session'), expirationTime: 4_102_444_800_000 });
    }),
  },
  play: plays(async (page) => {
    await expect(
      page.findByRole('heading', { name: 'Every seat is taken. Set a new table.' }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    await expect(page.getByRole('group', { name: 'An empty table with six open seats' })).toBeVisible();
  }),
});

/** B: three cards for a first game, each with a piece of the game on it: create it, choose a faction, learn the table. */
export const BThreeSteps = meta.story({
  decorators: [variant('b')],
  play: plays(async (page) => {
    const steps = page.getByRole('list', { name: 'Three steps to your first game' });
    await expect(within(steps).getAllByRole('link')).toHaveLength(3);
  }),
});

/** C: a row of faction tokens, the base six, the Space Orks and a place for your own, leading to a new game. */
export const CWhoWillYouPlay = meta.story({
  decorators: [variant('c')],
  play: plays(async (page) => {
    await expect(page.getByRole('img', { name: 'Atreides' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Create your own faction' })).toHaveAttribute(
      'href',
      '/factions/create'
    );
  }),
});

/** D, signed in: the Rulesets that can start a game, each a card that leads to creating one. */
export const DChooseYourRules = meta.story({
  decorators: [variant('d')],
  parameters: creatable,
  play: plays(async (page) => {
    const rulesets = await page.findByRole('list', { name: 'Rulesets ready for a game' }, { timeout: 30_000 });
    await expect(within(rulesets).getAllByRole('link')[0]).toHaveAttribute('href', '/play/create');
  }),
});

/** D, signed out: what the choice is, the way to sign in and the Rulesets to read first. */
export const DChooseYourRulesSignedOut = meta.story({
  decorators: [variant('d')],
  parameters: { identity: null },
  play: plays(async (page) => {
    await expect(page.findByRole('link', { name: 'Log in to choose yours' })).resolves.toHaveAttribute(
      'href',
      '/auth/login'
    );
  }),
});

/** E: a table half full beside three lines on inviting friends: create it, share its link, everyone sits down. */
export const EGatherYourTable = meta.story({
  decorators: [variant('e')],
  play: plays(async (page) => {
    await expect(page.getByRole('group', { name: 'A table with three seats taken and three open' })).toBeVisible();
  }),
});

/** F: the header and its three actions only; the page goes straight on to the Rulebooks. */
export const FQuiet = meta.story({
  decorators: [variant('f')],
  play: plays(async (page) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Dune Play is here' })).toBeVisible();
  }),
});
