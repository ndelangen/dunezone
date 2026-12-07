import { Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { LabeledAction } from '@ui/control/LabeledAction';
import { GraduationCap } from 'lucide-react';

import { LiveBoardNote, ReleaseHero, tutorialLink } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant F: the page as it stood before the release, with only its words and its links changed. The baseline. */
export const quiet: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Custom factions and Rulebooks for the Dune board game"
      title="Dune Play is here"
      subtitle="Your next game of Dune is right here."
      secondary={
        <LabeledAction icon={<GraduationCap size={16} />} renderRoot={tutorialLink}>
          Tutorials
        </LabeledAction>
      }
    />
  ),
  Opening: ({ member }) => (
    <Section alignment="center" eyebrow="Dune Play · Out now" title="Your next game is ready.">
      <Text size="lg">The board. Your faction. The deal that changes everything. Play Dune right here.</Text>
      <LiveBoardNote member={member} />
    </Section>
  ),
};
