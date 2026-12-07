import { Group, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Compass } from 'lucide-react';

import {
  BASE_SIX,
  createGameLink,
  factionsLink,
  ReadingColumn,
  ReleaseHero,
  SPACE_ORKS,
  TokenArc,
  YourFactionPlace,
} from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant C: the question every game of Dune starts with, asked with the tokens themselves. */
export const factions: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="Who will you play?"
      subtitle="Six great powers, and every faction the community has made."
    />
  ),
  Opening: () => (
    <>
      <TokenArc tokens={[...BASE_SIX, SPACE_ORKS]} last={<YourFactionPlace />} />
      <ReadingColumn>
        <Section alignment="center" eyebrow="Choose your side" title="Every faction can take a seat.">
          <Text size="lg">
            Atreides or Harkonnen. Fremen or the Emperor. Or something nobody at your table has faced before: any
            published faction in the catalogue can be drafted.
          </Text>
          <Group justify="center">
            <CallToAction size="sm" renderRoot={createGameLink}>
              Create a game
            </CallToAction>
            <LabeledAction icon={<Compass size={16} />} renderRoot={factionsLink}>
              Explore factions
            </LabeledAction>
          </Group>
        </Section>
      </ReadingColumn>
    </>
  ),
};
