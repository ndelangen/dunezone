import { Group, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Plus } from 'lucide-react';

import { createGameLink, LiveBoardNote, lobbyLink, ReleaseHero } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant A: the release said plainly. The live board stays the opening, and the copy under it sends the reader to the lobby. */
export const tableIsOpen: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="The table is open"
      subtitle="Your next game of Dune starts right here."
    />
  ),
  Opening: ({ member }) => (
    <Section alignment="center" eyebrow="Dune Play · Out now" title="Take your seat.">
      <Text size="lg">
        The board. Your faction. The deal that changes everything. Gather your friends and play Dune right here.
      </Text>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={lobbyLink}>
          Find a game
        </CallToAction>
        <LabeledAction icon={<Plus size={16} />} renderRoot={createGameLink}>
          Create a game
        </LabeledAction>
      </Group>
      <LiveBoardNote member={member} />
    </Section>
  ),
};
