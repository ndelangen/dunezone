import preview from '@sb/preview';
import { RELEASES } from '@shared/changelog/releases';
import { DESERT_BACKDROP } from '@shared/socialPreview/cardKit';
import type { InviteGame } from '@shared/socialPreview/cardKit';
import { PassInviteCard, PassLobbyCard } from '@shared/socialPreview/PassCard';
import { ReleaseCard } from '@shared/socialPreview/ReleaseCard';
import { RingInviteCard } from '@shared/socialPreview/RingCard';
import type { ReactNode } from 'react';
import { expect, within } from 'storybook/test';

import { BASE_FACTIONS, LOBBY_SEATS } from './socialPreviewFactions.stories.fixture';
import { HomeCard } from './socialPreviewHome.stories.fixture';

/*
 * The link previews Norbert picked on 2026-12-07. The homepage and lobby cards are rendered from these stories to
 * the fixed pictures in public/social-preview/; the worker draws the invite cards per game from the same components.
 */

/* A six-seat table with three seats taken, under a name from the generated vocabulary. */
const OPEN_GAME: InviteGame = {
  name: 'Secret Arrakeen picnic',
  ruleset: 'Dreamrules',
  host: 'Chani',
  seats: [BASE_FACTIONS.atreides, BASE_FACTIONS.harkonnen, null, BASE_FACTIONS.fremen, null, null],
};

/* A full table under the longest name the vocabulary can draw, so the title shows how far it has to stretch. */
const FULL_GAME: InviteGame = {
  name: 'Unexpected Kwisatz Haderach birthday conspiracy',
  ruleset: 'Dreamrules',
  host: 'Chani',
  seats: [
    BASE_FACTIONS.atreides,
    BASE_FACTIONS.harkonnen,
    BASE_FACTIONS.emperor,
    BASE_FACTIONS.guild,
    BASE_FACTIONS.fremen,
    BASE_FACTIONS.beneGesserit,
  ],
};

/* One card alone at its true 1200 by 630, at the canvas's top-left corner, so a capture of that box is the picture. */
function SingleCard({ card }: { card: ReactNode }) {
  return <div style={{ display: 'flex', width: 1200, height: 630 }}>{card}</div>;
}

const meta = preview.meta({
  title: 'Social previews',
  parameters: { layout: 'fullscreen' },
});

/** The homepage's card: the night desert with the six base factions' tokens in a row. */
export const Homepage = meta.story({
  render: () => <SingleCard card={<HomeCard />} />,
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('img', {
      name: 'Homepage card: Dune Play is here. Make Dune yours.',
    });
    await expect(within(card).getByText('MAKE DUNE')).toBeVisible();
  },
});

/** The lobby's card: a boarding pass on the desert, with every other seat still open. */
export const Lobby = meta.story({
  render: () => <SingleCard card={<PassLobbyCard seats={LOBBY_SEATS} backdrop={DESERT_BACKDROP} />} />,
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('img', { name: 'Lobby card, boarding pass style' });
    await expect(within(card).getByText('Take yours')).toBeVisible();
  },
});

/** A game's invite while seats are open: the boarding pass, its stub counting the seats. */
export const InviteSeatsOpen = meta.story({
  render: () => <SingleCard card={<PassInviteCard game={OPEN_GAME} backdrop={DESERT_BACKDROP} />} />,
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('img', {
      name: `Invite card for ${OPEN_GAME.name}, boarding pass style`,
    });
    await expect(within(card).getByText(OPEN_GAME.name)).toBeVisible();
    await expect(within(card).getByText('3 of 6')).toBeVisible();
  },
});

/** A game's invite once the table is full: the seat ring, inviting to watch. */
export const InviteTableFull = meta.story({
  render: () => <SingleCard card={<RingInviteCard game={FULL_GAME} backdrop={DESERT_BACKDROP} />} />,
  play: async ({ canvasElement }) => {
    const card = await within(canvasElement).findByRole('img', {
      name: `Invite card for ${FULL_GAME.name}, seat ring style`,
    });
    await expect(within(card).getByText(FULL_GAME.name)).toBeVisible();
    await expect(within(card).getByText('A GAME OF DUNE IS UNDER WAY')).toBeVisible();
  },
});

/** The changelog's card: the newest release as release notes on the desert, its biggest changes with their kind (three, or two under a long headline). The worker draws it per release. */
export const Changelog = meta.story({
  render: () => <SingleCard card={<ReleaseCard release={RELEASES[0]!} backdrop={DESERT_BACKDROP} />} />,
  play: async ({ canvasElement }) => {
    const release = RELEASES[0]!;
    const card = await within(canvasElement).findByRole('img', { name: `What's new card for ${release.title}` });
    await expect(within(card).getByText(release.title)).toBeVisible();
  },
});
