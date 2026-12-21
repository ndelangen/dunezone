import preview from '@sb/preview';
import { expect, userEvent, within } from 'storybook/test';

import { db, ref, storybookViewer } from '@db/storybook';

import { pageStoryMeta } from '../../storybookConfig';
import { signedIn, signedOut, withQuietGames } from './index.stories.fixture';
import { SIX, factions, productDatabase } from './product.stories.fixture';

const meta = preview.meta({
  ...pageStoryMeta,
  title: 'Play/Lobby',
  args: { path: '/play' },
});

/**
 * A signed-out visitor sees every game as a signed-in one does and may open any to watch (Norbert, 2026-12-14).
 * Nothing in the list is theirs, and creating a game asks them to log in on its own page.
 */
export const SignedOut = meta.story({
  parameters: signedOut,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(
      page.findByRole('heading', { name: 'Play Dune!', level: 1 }, { timeout: 30_000 })
    ).resolves.toBeVisible();
    const games = await page.findByRole('list', { name: 'Games' }, { timeout: 30_000 });
    await expect(within(games).getAllByRole('link', { name: /^Open / })).toHaveLength(5);
    await expect(page.queryByText('Your seat')).toBeNull();
    await expect(page.getByRole('link', { name: 'Login' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Learn to play' })).toHaveAttribute('href', '/tutorial');
    await expect(page.queryByRole('group', { name: 'Table view' })).toBeNull();
    await expect(page.queryByRole('link', { name: /demo/i })).toBeNull();
  },
});

/**
 * A signed-in player sees every game as a table: faces round it, faction tokens on the faces once assigned, and Open on every card.
 * Their own games lead.
 * The toolbar narrows to theirs or to finished games and searches by game or player.
 */
export const SignedIn = meta.story({
  parameters: signedIn,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const games = await page.findByRole('list', { name: 'Games' }, { timeout: 30_000 });
    await expect(within(games).getAllByRole('listitem')).toHaveLength(5);
    await expect(within(games).getAllByRole('link', { name: /^Open / })).toHaveLength(5);
    await expect(page.getAllByText('Your seat')).toHaveLength(2);
    await expect(page.getAllByText('Seats open')).toHaveLength(2);
    await expect(page.getByRole('img', { name: `${SIX[1]!.name} (you), ${factions[1]!.data.name}` })).toBeVisible();
    /* Create stands in the header and as the toolbar's plus, as on the faction catalogue, never repeated in the list. */
    await expect(page.getAllByRole('link', { name: 'Create a game' })).toHaveLength(2);
    await expect(within(games).queryByRole('link', { name: 'Create a game' })).toBeNull();
  },
});

/**
 * A game that never started, holds one player and saw no activity for two days is not listed (Norbert, 2026-12-21).
 * Three such games exist here, and the lobby lists only the five others.
 */
export const QuietGamesHidden = meta.story({
  parameters: withQuietGames,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    const games = await page.findByRole('list', { name: 'Games' }, { timeout: 30_000 });
    await expect(within(games).getAllByRole('listitem')).toHaveLength(5);
    await expect(within(games).queryByRole('link', { name: 'Open Secret Sietch Tabr recital' })).toBeNull();
    await expect(within(games).queryByRole('link', { name: 'Open Forgotten Tuek reunion' })).toBeNull();
  },
});

/** A search looks through every game whichever list is chosen: here a quiet game and a finished one, found from Ongoing. */
export const SearchFindsEveryGame = meta.story({
  parameters: withQuietGames,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await page.findByRole('list', { name: 'Games' }, { timeout: 30_000 });
    await userEvent.type(page.getByRole('textbox', { name: 'Search games' }), 'secret');
    const games = page.getByRole('list', { name: 'Games' });
    await expect(within(games).getAllByRole('listitem')).toHaveLength(2);
    await expect(within(games).getByRole('link', { name: 'Open Secret Sietch Tabr recital' })).toBeVisible();
    await expect(within(games).getByRole('link', { name: 'Open Secret Shai-Hulud dance rehearsal' })).toBeVisible();
  },
});

/** Before any game exists the room is empty and the header's call to action is the way in. */
export const NoGames = meta.story({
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
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await expect(page.findByRole('heading', { name: 'No games yet' }, { timeout: 30_000 })).resolves.toBeVisible();
    await expect(page.getByRole('link', { name: 'Create a game' })).toBeVisible();
  },
});
