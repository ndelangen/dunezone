import { Group, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Compass, Plus } from 'lucide-react';

import {
  createFactionLink,
  factionsLink,
  LearnToPlayAction,
  LiveBoardNote,
  lobbyLink,
  ReleaseHero,
} from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant D: the release from the site's own side. What is made here can now be played here. */
export const homebrew: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="Play what you made"
      subtitle="Every published faction here can take a seat."
      secondary={
        <LabeledAction icon={<Plus size={16} />} renderRoot={createFactionLink}>
          Create a faction
        </LabeledAction>
      }
    />
  ),
  Opening: ({ member }) => (
    <Section alignment="center" eyebrow="From the catalogue to the table" title="Your homebrew. A real game.">
      <Text size="lg">
        Draft any published faction from the catalogue. Its leaders, troops and token arrive on the board just as their
        maker drew them.
      </Text>
      <Text>Start a game on a Ruleset you love, and find out what your faction does to Arrakis.</Text>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={lobbyLink}>
          Find a game
        </CallToAction>
        <LabeledAction icon={<Compass size={16} />} renderRoot={factionsLink}>
          Explore factions
        </LabeledAction>
        <LearnToPlayAction />
      </Group>
      <LiveBoardNote member={member} />
    </Section>
  ),
};
