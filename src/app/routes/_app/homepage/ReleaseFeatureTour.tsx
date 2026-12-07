import { Group, Text } from '@mantine/core';
import { Section } from '@ui/block/Section';
import { HelpMark } from '@ui/content/HelpMark';
import { CallToAction } from '@ui/control/CallToAction';
import { TileGrid } from '@ui/list/TileGrid';
import { Card } from '@ui/surface/Card';
import { BookOpen, History, MessagesSquare, ScrollText, Swords, UsersRound } from 'lucide-react';

import { LearnToPlayAction, LiveBoardNote, lobbyLink, ReleaseHero } from './releaseParts';
import type { ReleaseVariant } from './releaseParts';

/*
 * What Play does, each line checked against the table's own code and the glossary in CONTEXT.md:
 * a game is created on one Ruleset that has a board, drafts from every published faction, seats 2 to 18, keeps a table chat and private Conversations, a Game log, and a Replay once it is finished.
 */
const HIGHLIGHTS = [
  {
    title: 'Your Ruleset',
    icon: BookOpen,
    line: 'Start a game on any Ruleset that has a board.',
    help: 'You choose the Ruleset when you create the game.\nThe table checks its decks before you start.',
  },
  {
    title: 'Any faction',
    icon: Swords,
    line: 'Draft from every published faction in the catalogue.',
    help: 'Each player lists the factions they would play and bans the ones they would rather not face.\nThe table then deals one faction to every seat at random.',
  },
  {
    title: 'Two to eighteen seats',
    icon: UsersRound,
    line: 'Room for a duel, or for a very crowded Arrakis.',
    help: 'Anyone else can watch as a spectator and ask for an open seat.\nOne player approves the request.',
  },
  {
    title: 'Table talk',
    icon: MessagesSquare,
    line: 'A chat for the whole table, and private messages between factions.',
    help: 'Spectators cannot read or send private messages.',
  },
  {
    title: 'Game log',
    icon: ScrollText,
    line: 'A public record of phases, spice transfers and battle results.',
    help: 'Everyone can read it, spectators included, during the game and after it.\nPrivate cards and unrevealed plans never enter it.',
  },
  {
    title: 'Replays',
    icon: History,
    line: 'Step through a finished game, phase by phase.',
    help: 'A replay shows the public table only.\nDuring a game, a majority of the players can call a Mentat recall to look back together.',
  },
] as const;

/* Variant C: a short tour of what the table does, with the detail behind each (?) rather than on the page. */
export const featureTour: ReleaseVariant = {
  Hero: () => (
    <ReleaseHero
      eyebrow="New on Dune Zone"
      title="Play Dune online"
      subtitle="The whole table, right in your browser."
    />
  ),
  Opening: ({ member }) => (
    <Section alignment="center" eyebrow="Dune Play · Out now" title="Your next game is ready.">
      <Text size="lg">Create a game, share the link and take your seats.</Text>
      <LiveBoardNote member={member} />
    </Section>
  ),
  Below: () => (
    <Section alignment="center" eyebrow="What is on the table" title="Everything a long game needs.">
      <TileGrid size="wide">
        {HIGHLIGHTS.map(({ title, icon: Icon, line, help }) => (
          <Card key={title} title={title} icon={<Icon size={18} />} action={<HelpMark text={help} />}>
            <Text ta="start">{line}</Text>
          </Card>
        ))}
      </TileGrid>
      <Group justify="center">
        <CallToAction size="sm" direction="forward" renderRoot={lobbyLink}>
          Find a game
        </CallToAction>
        <LearnToPlayAction />
      </Group>
    </Section>
  ),
};
