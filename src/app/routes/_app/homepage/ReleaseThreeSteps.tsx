import { Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';
import { GraduationCap, Plus, Swords } from 'lucide-react';

import { createGameLink, factionsLink, LiveBoardNote, ReleaseHero, tutorialLink } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant B: the celebration, then the three things a first game takes, each a card that opens its place. */
export const threeSteps: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero eyebrow="Out now" title="Dune Play is live" subtitle="Gather your friends. Arrakis is waiting." />
  ),
  Opening: ({ member }) => (
    <Section alignment="center" eyebrow="Play Dune online" title="Three steps to your first game.">
      <Text size="lg">The board. Your faction. The deal that changes everything. It all starts here.</Text>
      <LiveBoardNote member={member} />
    </Section>
  ),
  Below: () => (
    <TileGrid size="wide" aria-label="Three steps to your first game">
      <Card title="Create a game" icon={<Plus size={18} />} interactive renderRoot={createGameLink}>
        <Text>Name it, choose a Ruleset and set the seats. Then share the link with your friends.</Text>
      </Card>
      <Card title="Draft your faction" icon={<Swords size={18} />} interactive renderRoot={factionsLink}>
        <Text>Any published faction in the catalogue can be drafted. Yes, the homebrew too.</Text>
      </Card>
      <Card title="Learn the table" icon={<GraduationCap size={18} />} interactive renderRoot={tutorialLink}>
        <Text>New here? The tutorials show you round, one chapter at a time.</Text>
      </Card>
    </TileGrid>
  ),
};
