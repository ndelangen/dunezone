import { Group, Stack, Text, Tooltip } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import type { RenderRoot } from '@ui/renderRoot';
import { Compass, GraduationCap, Plus } from 'lucide-react';
import type { CSSProperties } from 'react';

import { Token } from '@game/assets/faction/token/Token';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';
import type { FactionTokenData } from '@game/fixtures/factionTokens';

import styles from './PlayOpening.module.css';

const lobbyLink: RenderRoot = (props) => <Link {...props} to="/play" />;
const createGameLink: RenderRoot = (props) => <Link {...props} to="/play/create" />;
const tutorialLink: RenderRoot = (props) => <Link {...props} to="/tutorial" />;
const factionsLink: RenderRoot = (props) => <Link {...props} to="/factions" />;

/**
 * The way to the lobby.
 * A page with room says Play now;
 * a narrow one is offered the lobby, because the table needs a mouse and a keyboard.
 */
function PlayNowAction() {
  return (
    <>
      <span className={styles.wideOnly}>
        <CallToAction tone="artwork" direction="forward" renderRoot={lobbyLink}>
          Play now
        </CallToAction>
      </span>
      <span className={styles.narrowOnly}>
        <CallToAction tone="artwork" direction="forward" renderRoot={lobbyLink}>
          Open the lobby
        </CallToAction>
      </span>
    </>
  );
}

/** The homepage's header: the title, the way to the lobby, the way to a new game and the tutorials. */
export function PlayHero() {
  return (
    <Stack align="center" gap="lg">
      <PageTitle
        eyebrow="Dune Play is here"
        title="Make Dune yours"
        subtitle="Play the Dune board game online in your browser with homebrew."
      />
      <Group justify="center">
        <PlayNowAction />
        <LabeledAction icon={<Plus size={16} />} renderRoot={createGameLink}>
          Create a game
        </LabeledAction>
        <LabeledAction icon={<GraduationCap size={16} />} renderRoot={tutorialLink}>
          Learn to play
        </LabeledAction>
      </Group>
      {/* Said only where the page is narrow: where Play runs. */}
      <Text size="sm" fw={700} ta="center" className={styles.narrowOnly}>
        Dune Play runs on a computer, with a mouse and a keyboard.
      </Text>
    </Stack>
  );
}

/** A faction the page can name: one of the base six by its token, or the Space Orks shown further down the page. */
interface NamedToken {
  name: string;
  token: FactionTokenData;
}

const TOKENS: readonly NamedToken[] = [
  { name: 'Atreides', token: factionTokenFixtures.atreides },
  { name: 'Harkonnen', token: factionTokenFixtures.harkonnen },
  { name: 'Emperor', token: factionTokenFixtures.emperor },
  { name: 'Spacing Guild', token: factionTokenFixtures.guild },
  { name: 'Fremen', token: factionTokenFixtures.fremen },
  { name: 'Bene Gesserit', token: factionTokenFixtures.beneGesserit },
  /* BigDave's Space Orks, in the colours their leaders wear in the page's community chapter. */
  {
    name: 'Space Orks, a community faction',
    token: {
      emblem: '/vector/generic/axes.svg',
      background: {
        colors: ['#52a32b', '#52a32b'],
        definition: 0.5,
        image: '/image/texture/021.jpg',
        influence: 1,
        invert: true,
      },
    },
  },
];

/* The tokens and, after them, the place for the reader's own faction. */
const ARC_COUNT = TOKENS.length + 1;

const arcStyle = (index: number): CSSProperties => {
  const offset = index - (ARC_COUNT - 1) / 2;
  return {
    '--arc-lift': `${Math.round(offset * offset * 5)}%`,
    '--arc-turn': `${offset * 5}deg`,
    '--arrival-delay': `${index * 90}ms`,
  } as CSSProperties;
};

/** A row of faction tokens on a shallow arc, each named on hover, ending on the dashed place for the faction the reader has not made yet. */
function TokenArc() {
  return (
    <div className={styles.tokenArc} style={{ '--arc-count': ARC_COUNT } as CSSProperties}>
      {TOKENS.map(({ name, token }, index) => (
        <Tooltip key={name} label={name} withArrow>
          <div className={styles.arcPiece} style={arcStyle(index)} role="img" aria-label={name}>
            <div className={styles.disc}>
              <Token {...token} />
            </div>
          </div>
        </Tooltip>
      ))}
      <div className={styles.arcPiece} style={arcStyle(ARC_COUNT - 1)}>
        <Tooltip label="Your own faction" withArrow>
          <Link to="/factions/create" className={styles.yourPlace} aria-label="Create your own faction">
            <Plus aria-hidden />
          </Link>
        </Tooltip>
      </div>
    </div>
  );
}

/** The Play chapter that opens the page: the question every game of Dune starts with, asked with the tokens themselves. */
export function PlayOpening() {
  return (
    <>
      <TokenArc />
      <div className={styles.reading}>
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
      </div>
    </>
  );
}
