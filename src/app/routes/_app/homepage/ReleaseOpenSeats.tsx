import { Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { Section } from '@ui/block/Section';
import { Pending } from '@ui/content/Pending';
import { CallToAction } from '@ui/control/CallToAction';
import { Card } from '@ui/surface/Card';
import type { ReactNode } from 'react';

import { useLobbyGames } from '@db/play';
import { gamesWithOpenSeats, PlayLobbyOpenSeats } from '@app/widgets/play-lobby/PlayLobby';

import {
  CardPicture,
  createGameLink,
  InvitingTable,
  lobbyLink,
  PictureRow,
  ReleaseHero,
  signInLink,
} from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/*
 * The homepage shows a row or two of tables and leaves the rest to the lobby.
 * With the tile for a table of the reader's own, two games fill one row of three and five fill two.
 */
const shown = (open: number) => (open >= 5 ? 5 : Math.min(open, 2));

const gameLink = (address: string) => (rootProps: object) => (
  <Link {...rootProps} to="/play/$gameId" params={{ gameId: address }} />
);

/* The way to a table of the reader's own, as the last tile among the open ones. */
function OwnTableTile() {
  return (
    <Card title="Set your own table" padding="md" interactive renderRoot={createGameLink}>
      <CardPicture>
        <InvitingTable
          label="An empty table with six open seats"
          size="tile"
          centre={{ word: 'Yours', below: '6 seats' }}
        />
      </CardPicture>
      <Text size="sm" ta="center">
        Create a game and choose who sits down.
      </Text>
    </Card>
  );
}

function Chapter({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Section alignment="center" eyebrow="Dune Play · Open seats" title={title}>
      {children}
    </Section>
  );
}

/* The real lobby, narrowed to the tables that still want players. Mounted for a signed-in reader only, so nobody else subscribes to it. */
function MemberSeats() {
  const { data: lobby } = useLobbyGames();
  if (lobby?.status !== 'ready') {
    return (
      <Chapter title="There is a seat with your name on it.">
        <Pending>Looking for open seats</Pending>
      </Chapter>
    );
  }
  const open = gamesWithOpenSeats(lobby);
  if (open.length === 0) {
    return (
      <PictureRow
        picture={
          <InvitingTable label="An empty table with six open seats" centre={{ word: 'Yours', below: '6 seats' }} />
        }
      >
        <Section eyebrow="Dune Play · Open seats" title="Every seat is taken. Set a new table.">
          <Text size="lg">No game is looking for players right now. Start one, and yours is the table they find.</Text>
          <Group>
            <CallToAction size="sm" renderRoot={createGameLink}>
              Create a game
            </CallToAction>
          </Group>
        </Section>
      </PictureRow>
    );
  }
  return (
    <Chapter title="There is a seat with your name on it.">
      <Text size="lg">These tables are looking for players right now. Pick one and sit down.</Text>
      <PlayLobbyOpenSeats games={open.slice(0, shown(open.length))} gameLink={gameLink} last={<OwnTableTile />} />
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={lobbyLink}>
          See every game
        </CallToAction>
      </Group>
    </Chapter>
  );
}

/* A signed-out reader cannot see the lobby, so the page draws the table that is waiting and says how to reach it. */
function GuestSeats() {
  return (
    <PictureRow
      picture={
        <InvitingTable label="An empty table with six open seats" centre={{ word: 'Your seat', below: '6 open' }} />
      }
    >
      <Section eyebrow="Dune Play · Open seats" title="There is a seat with your name on it.">
        <Text size="lg">
          Log in to see the tables that are looking for players, or set one of your own and invite your friends.
        </Text>
        <Group>
          <CallToAction size="sm" direction="forward" renderRoot={signInLink}>
            Log in to take a seat
          </CallToAction>
        </Group>
      </Section>
    </PictureRow>
  );
}

/* Variant A: the lobby's own tables with seats still open, so the page shows games to join rather than describing them. */
export const openSeats: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="Pull up a chair"
      subtitle="Join a game that is filling, or set a table of your own."
    />
  ),
  Opening: ({ viewer }) => {
    switch (viewer.kind) {
      case 'pending':
        return (
          <Stack align="center">
            <Pending>Looking for open seats</Pending>
          </Stack>
        );
      case 'signed-out':
        return <GuestSeats />;
      case 'profile':
        return <MemberSeats />;
    }
  },
};
