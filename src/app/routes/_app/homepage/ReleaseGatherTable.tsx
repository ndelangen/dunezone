import { Group, List, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Armchair } from 'lucide-react';

import { BASE_SIX, createGameLink, InvitingTable, lobbyLink, PictureRow, ReleaseHero } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant E: a game night with friends. The table is drawn half full, with the open seats waiting for the people the reader invites. */
export const gatherTable: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="Gather your table"
      subtitle="Create a game, share its link and save everyone a seat."
    />
  ),
  Opening: () => (
    <PictureRow
      picture={
        <InvitingTable
          label="A table with three seats taken and three open"
          seated={[BASE_SIX[0]!, BASE_SIX[1]!, BASE_SIX[4]!]}
          centre={{ word: 'Drafting', below: '3 of 6' }}
        />
      }
    >
      <Section eyebrow="Game night, anywhere" title="Three seats taken. Who are you bringing?">
        <List type="ordered" spacing="xs">
          <List.Item>
            <Text>Create a game and name it.</Text>
          </List.Item>
          <List.Item>
            <Text>Send your friends its link.</Text>
          </List.Item>
          <List.Item>
            <Text>Everyone takes a seat, drafts a faction and the game begins.</Text>
          </List.Item>
        </List>
        <Text size="sm" c="dimmed">
          A table seats two to eighteen players. Anyone else can watch.
        </Text>
        <Group>
          <CallToAction size="sm" renderRoot={createGameLink}>
            Create a game
          </CallToAction>
          <LabeledAction icon={<Armchair size={16} />} renderRoot={lobbyLink}>
            Join a game
          </LabeledAction>
        </Group>
      </Section>
    </PictureRow>
  ),
};
