import { Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { Section } from '@ui/block/Section';
import { Pending } from '@ui/content/Pending';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { TileGrid } from '@ui/list/TileGrid';
import type { RenderRoot } from '@ui/renderRoot';
import { Card } from '@ui/surface/Card';
import { BookOpen, ScrollText } from 'lucide-react';
import type { ReactNode } from 'react';

import { useCreatableRulesets } from '@db/play';

import { createGameLink, ReleaseHero, signInLink } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/* The homepage shows a row or two of Rulesets and leaves the rest to the create page. */
const SHOWN = 6;

const rulesetsLink: RenderRoot = (props) => <Link {...props} to="/rulesets" />;

const HELP =
  'You choose the Ruleset when you create the game.\nIt sets the board, the decks and the rules your table plays by.';

function Chapter({ children }: { children: ReactNode }) {
  return (
    <Section alignment="center" eyebrow="Choose your rules" title="Which Dune are you playing tonight?" help={HELP}>
      {children}
    </Section>
  );
}

const readTheRulesets = (
  <LabeledAction icon={<ScrollText size={16} />} renderRoot={rulesetsLink}>
    Read the Rulesets
  </LabeledAction>
);

/* The Rulesets the create page would offer this reader, less the ones that cannot start a game yet. Mounted for a signed-in reader only. */
function MemberRules() {
  const { data } = useCreatableRulesets('');
  if (data?.access !== 'allowed') {
    return (
      <Chapter>
        <Pending>Loading the Rulesets you can play</Pending>
      </Chapter>
    );
  }
  const playable = data.rulesets.filter((ruleset) => ruleset.selectable && ruleset.objection === null);
  const more = playable.length - SHOWN;
  return (
    <Chapter>
      <Text size="lg">
        {playable.length > 0
          ? 'Every Ruleset here is ready for a game. Pick the one your table swears by.'
          : 'No Ruleset is ready for a game right now. Read them while you wait.'}
      </Text>
      {playable.length > 0 && (
        <TileGrid size="wide" aria-label="Rulesets ready for a game">
          {playable.slice(0, SHOWN).map((ruleset) => (
            <Card
              key={ruleset.id}
              title={ruleset.name}
              icon={<BookOpen size={18} />}
              interactive
              renderRoot={createGameLink}
            >
              <Text size="sm">Create a game with these rules.</Text>
            </Card>
          ))}
        </TileGrid>
      )}
      {more > 0 && (
        <Text size="sm" c="dimmed">
          And {more} more when you create a game.
        </Text>
      )}
      <Group justify="center">
        <CallToAction size="sm" renderRoot={createGameLink}>
          Create a game
        </CallToAction>
        {readTheRulesets}
      </Group>
    </Chapter>
  );
}

/* A signed-out reader is told what the choice is, and where to read the Rulesets before making it. */
function GuestRules() {
  return (
    <Chapter>
      <Text size="lg">
        The classic game, a community favourite, or the Ruleset your own Group maintains. Every game starts by choosing
        one.
      </Text>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={signInLink}>
          Log in to choose yours
        </CallToAction>
        {readTheRulesets}
      </Group>
    </Chapter>
  );
}

/* Variant D: the first decision of a new game, made on the homepage: the Rulesets that can start one, each a card that leads to creating it. */
export const rules: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="Dune Play is here"
      title="Your rules. Your table."
      subtitle="Start a game on the Ruleset you love."
    />
  ),
  Opening: ({ viewer }) => {
    switch (viewer.kind) {
      case 'pending':
        return (
          <Stack align="center">
            <Pending>Loading the Rulesets you can play</Pending>
          </Stack>
        );
      case 'signed-out':
        return <GuestRules />;
      case 'profile':
        return <MemberRules />;
    }
  },
};
