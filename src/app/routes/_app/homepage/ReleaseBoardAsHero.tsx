import { Group } from '@mantine/core';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Surface } from '@ui/surface';
import { Plus } from 'lucide-react';

import { ComputerNote, createGameLink, LearnToPlayAction, LiveBoardNote, PlayNowAction } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant E: the header says two words and the live board does the rest, with the way in on one pane at its foot. */
export const boardAsHero: ReleaseVariant = {
  boardLeads: true,
  Hero: () => <PageTitle eyebrow="Dune Play is here" title="Your move" />,
  Opening: ({ member }) => (
    <Surface padding="lg">
      <Section alignment="center" eyebrow="Out now" title="Play Dune, right here.">
        <Group justify="center">
          <PlayNowAction />
          <LabeledAction icon={<Plus size={16} />} renderRoot={createGameLink}>
            Create a game
          </LabeledAction>
          <LearnToPlayAction />
        </Group>
        <LiveBoardNote member={member} />
        <ComputerNote />
      </Section>
    </Surface>
  ),
};
