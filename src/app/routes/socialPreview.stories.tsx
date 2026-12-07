import preview from '@sb/preview';
import type { ReactNode } from 'react';
import { expect, within } from 'storybook/test';

import { ArcHomeCard, ArcInviteCard, ArcLobbyCard } from '@app/widgets/social-preview/SocialPreviewArc';
import {
  CatalogueHomeCard,
  CatalogueInviteCard,
  CatalogueLobbyCard,
} from '@app/widgets/social-preview/SocialPreviewCatalogue';
import { MapHomeCard, MapInviteCard, MapLobbyCard } from '@app/widgets/social-preview/SocialPreviewMap';
import { PassHomeCard, PassInviteCard, PassLobbyCard } from '@app/widgets/social-preview/SocialPreviewPass';
import { HomeAnnouncementCard } from '@app/widgets/social-preview/SocialPreviewHome';
import { RingHomeCard, RingInviteCard, RingLobbyCard } from '@app/widgets/social-preview/SocialPreviewRing';
import { BASE_FACTIONS } from '@app/widgets/social-preview/socialPreviewShared';
import type { BackdropName, InviteGame } from '@app/widgets/social-preview/socialPreviewShared';

/* A six-seat table with three seats taken, under a name from the generated vocabulary. */
const OPEN_GAME: InviteGame = {
  name: 'Secret Arrakeen picnic',
  ruleset: 'Dreamrules',
  host: 'Chani',
  seats: [BASE_FACTIONS.atreides, BASE_FACTIONS.harkonnen, null, BASE_FACTIONS.fremen, null, null],
};

/* A full table under the longest name the vocabulary can draw, so each style shows how far its title has to stretch. */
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

const CAPTIONS = ['Homepage', 'Lobby', 'Invite, seats open', 'Invite, no seats open'] as const;

/* Each card at its true 1200 by 630, one under the other, so a direction is judged across all the links it serves. */
function CardStack({ cards }: { cards: readonly ReactNode[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 24, width: 1248 }}>
      {cards.map((card, index) => (
        <div key={CAPTIONS[index]} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
          <div style={{ fontSize: 16, letterSpacing: 2 }}>{CAPTIONS[index]?.toUpperCase()}</div>
          {card}
        </div>
      ))}
    </div>
  );
}

async function expectCards(canvasElement: HTMLElement, style: string) {
  const canvas = within(canvasElement);
  await expect(canvas.findByRole('img', { name: `Homepage card, ${style} style` })).resolves.toBeVisible();
  await expect(canvas.findByRole('img', { name: `Lobby card, ${style} style` })).resolves.toBeVisible();
  for (const game of [OPEN_GAME, FULL_GAME]) {
    const invite = await canvas.findByRole('img', { name: `Invite card for ${game.name}, ${style} style` });
    await expect(within(invite).getByText(game.name)).toBeVisible();
  }
  await expect(canvas.getAllByText('Make Dune yours')).toHaveLength(1);
}

const meta = preview.meta({
  title: 'Social previews',
  parameters: { layout: 'fullscreen' },
});

/** The catalogue card's frame carried over: text on the left, artwork on the right, as every other page's link looks. */
export const ACatalogue = meta.story({
  render: () => (
    <CardStack
      cards={[
        <CatalogueHomeCard key="home" />,
        <CatalogueLobbyCard key="lobby" />,
        <CatalogueInviteCard key="open" game={OPEN_GAME} />,
        <CatalogueInviteCard key="full" game={FULL_GAME} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => expectCards(canvasElement, 'catalogue'),
});

/** A centred title over the homepage's arc of faction tokens, where an open seat is a dashed place in the row. */
export const BTokenArc = meta.story({
  render: () => (
    <CardStack
      cards={[
        <ArcHomeCard key="home" />,
        <ArcLobbyCard key="lobby" />,
        <ArcInviteCard key="open" game={OPEN_GAME} />,
        <ArcInviteCard key="full" game={FULL_GAME} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => expectCards(canvasElement, 'token arc'),
});

/** The table from above with the board in its middle, so an invite shows which seats are still empty. */
export const CSeatRing = meta.story({
  render: () => (
    <CardStack
      cards={[
        <RingHomeCard key="home" />,
        <RingLobbyCard key="lobby" />,
        <RingInviteCard key="open" game={OPEN_GAME} />,
        <RingInviteCard key="full" game={FULL_GAME} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => expectCards(canvasElement, 'seat ring'),
});

/** The Create a game page's boarding pass, with the seats counted on its stub. */
export const DBoardingPass = meta.story({
  render: () => (
    <CardStack
      cards={[
        <PassHomeCard key="home" />,
        <PassLobbyCard key="lobby" />,
        <PassInviteCard key="open" game={OPEN_GAME} />,
        <PassInviteCard key="full" game={FULL_GAME} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => expectCards(canvasElement, 'boarding pass'),
});

/** The Arrakis board as the ground, under one strong title band. */
export const EMap = meta.story({
  render: () => (
    <CardStack
      cards={[
        <MapHomeCard key="home" />,
        <MapLobbyCard key="lobby" />,
        <MapInviteCard key="open" game={OPEN_GAME} />,
        <MapInviteCard key="full" game={FULL_GAME} />,
      ]}
    />
  ),
  play: async ({ canvasElement }) => expectCards(canvasElement, 'map'),
});

/* Cards under captions of their own, for the picked set where each link has its own style. */
function CaptionedStack({ cards }: { cards: readonly { caption: string; card: ReactNode }[] }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: 24, width: 1248 }}>
      {cards.map(({ caption, card }) => (
        <div key={caption} style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
          <div style={{ fontSize: 16, letterSpacing: 2 }}>{caption.toUpperCase()}</div>
          {card}
        </div>
      ))}
    </div>
  );
}

/* The picked set on one backdrop: the boarding pass for the lobby and open games, the seat ring for a full table. */
function PickedSet({ backdrop }: { backdrop: BackdropName }) {
  return (
    <CaptionedStack
      cards={[
        { caption: 'Lobby, boarding pass', card: <PassLobbyCard backdrop={backdrop} /> },
        { caption: 'Invite, seats open: boarding pass', card: <PassInviteCard game={OPEN_GAME} backdrop={backdrop} /> },
        { caption: 'Invite, table full: seat ring', card: <RingInviteCard game={FULL_GAME} backdrop={backdrop} /> },
      ]}
    />
  );
}

async function expectPicked(canvasElement: HTMLElement) {
  const canvas = within(canvasElement);
  await expect(canvas.findByRole('img', { name: 'Lobby card, boarding pass style' })).resolves.toBeVisible();
  await expect(
    canvas.findByRole('img', { name: `Invite card for ${OPEN_GAME.name}, boarding pass style` })
  ).resolves.toBeVisible();
  await expect(
    canvas.findByRole('img', { name: `Invite card for ${FULL_GAME.name}, seat ring style` })
  ).resolves.toBeVisible();
}

/** The homepage's own card: the composition it has always had, with Play's release announced on it two ways. */
export const FHomepage = meta.story({
  render: () => (
    <CaptionedStack
      cards={[
        { caption: 'Homepage, announcement stamp', card: <HomeAnnouncementCard announcement="stamp" /> },
        { caption: 'Homepage, announcement band', card: <HomeAnnouncementCard announcement="band" /> },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.findByRole('img', { name: 'Homepage card, announcement as a stamp' })).resolves.toBeVisible();
    await expect(canvas.findByRole('img', { name: 'Homepage card, announcement as a band' })).resolves.toBeVisible();
  },
});

/** The picked styles on the header's desert. */
export const GPickedDesert = meta.story({
  render: () => <PickedSet backdrop="desert" />,
  play: async ({ canvasElement }) => expectPicked(canvasElement),
});

/** The picked styles on a real Play table, from the tutorial's Take a seat chapter. */
export const HPickedTable = meta.story({
  render: () => <PickedSet backdrop="table" />,
  play: async ({ canvasElement }) => expectPicked(canvasElement),
});

/** The picked styles on the board. */
export const IPickedBoard = meta.story({
  render: () => <PickedSet backdrop="board" />,
  play: async ({ canvasElement }) => expectPicked(canvasElement),
});
