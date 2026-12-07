import { Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';

import {
  BASE_SIX,
  CardPicture,
  createGameLink,
  factionsLink,
  InvitingTable,
  ReleaseHero,
  SPACE_ORKS,
  TokenStack,
  TroopStack,
  tutorialLink,
} from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* Variant B: the three things a first game takes, each a card with its own piece of the game on it that opens its place. */
export const threeSteps: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero eyebrow="Out now" title="Dune Play is live" subtitle="Gather your friends. Arrakis is waiting." />
  ),
  Opening: () => (
    <Section alignment="center" eyebrow="Play Dune online" title="Three steps to your first game.">
      <TileGrid size="wide" aria-label="Three steps to your first game">
        <Card title="1. Create a game" interactive renderRoot={createGameLink}>
          <CardPicture>
            <InvitingTable
              label="A new table with six open seats"
              size="tile"
              centre={{ word: 'New game', below: '6 seats' }}
            />
          </CardPicture>
          <Text>Name it, choose a Ruleset and set the seats. Then share the link with your friends.</Text>
        </Card>
        <Card title="2. Choose your faction" interactive renderRoot={factionsLink}>
          <CardPicture>
            <TokenStack tokens={[BASE_SIX[0]!, BASE_SIX[4]!, SPACE_ORKS]} />
          </CardPicture>
          <Text>Any published faction in the catalogue can be drafted. Yes, the homebrew too.</Text>
        </Card>
        <Card title="3. Learn the table" interactive renderRoot={tutorialLink}>
          <CardPicture>
            <TroopStack />
          </CardPicture>
          <Text>New here? The tutorials show you round, one chapter at a time.</Text>
        </Card>
      </TileGrid>
    </Section>
  ),
};
