import { Group, Stack, Text, Tooltip } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { SeatedTable } from '@ui/content/SeatedTable';
import type { TableCentre, TableSeat } from '@ui/content/SeatedTable';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import type { RenderRoot } from '@ui/renderRoot';
import clsx from 'clsx';
import { GraduationCap, Plus } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';

import type { SessionViewer } from '@db/profiles';
import { Token } from '@game/assets/faction/token/Token';
import { TroopToken } from '@game/assets/faction/troop/Troop';
import { backgroundPresets } from '@game/data/backgrounds';
import { factionTokenFixtures } from '@game/fixtures/factionTokens';
import type { FactionTokenData } from '@game/fixtures/factionTokens';

import styles from './releaseParts.module.css';

/*
 * What the six release variants share: where their links lead, the hero's arrangement, the line a narrow page needs, and the two illustrations made of real pieces.
 * It goes with the variants once one is chosen.
 */

export const lobbyLink: RenderRoot = (props) => <Link {...props} to="/play" />;
export const createGameLink: RenderRoot = (props) => <Link {...props} to="/play/create" />;
export const tutorialLink: RenderRoot = (props) => <Link {...props} to="/tutorial" />;
export const factionsLink: RenderRoot = (props) => <Link {...props} to="/factions" />;
/* Signing in from the homepage lands back on it, so the link names no return. */
export const signInLink: RenderRoot = (props) => <Link {...props} to="/auth/login" />;

/** What a release variant puts on the page: the header's content, and the Play chapter that opens the page under it. */
export interface ReleaseVariant {
  Hero: () => ReactNode;
  /** The Play chapter; a variant that says everything in its header has none. */
  Opening?: (props: { viewer: SessionViewer }) => ReactNode;
}

/**
 * The way to the lobby.
 * A page with room says Play now;
 * a narrow one is offered the lobby, because the table needs a mouse and a keyboard.
 */
function PlayNowAction({ tone }: { tone?: 'artwork' }) {
  return (
    <>
      <span className={styles.wideOnly}>
        <CallToAction tone={tone} direction="forward" renderRoot={lobbyLink}>
          Play now
        </CallToAction>
      </span>
      <span className={styles.narrowOnly}>
        <CallToAction tone={tone} direction="forward" renderRoot={lobbyLink}>
          Open the lobby
        </CallToAction>
      </span>
    </>
  );
}

function CreateGameAction() {
  return (
    <LabeledAction icon={<Plus size={16} />} renderRoot={createGameLink}>
      Create a game
    </LabeledAction>
  );
}

function LearnToPlayAction() {
  return (
    <LabeledAction icon={<GraduationCap size={16} />} renderRoot={tutorialLink}>
      Learn to play
    </LabeledAction>
  );
}

/** Said only where the page is narrow: where Play runs. */
function ComputerNote() {
  return (
    <Text size="sm" fw={700} ta="center" className={styles.narrowOnly}>
      Dune Play runs on a computer, with a mouse and a keyboard.
    </Text>
  );
}

/** The header every variant wears: the title, the way to the lobby, the way to a new game and the tutorials. */
export function ReleaseHero({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return (
    <Stack align="center" gap="lg">
      <PageTitle eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <Group justify="center">
        <PlayNowAction tone="artwork" />
        <CreateGameAction />
        <LearnToPlayAction />
      </Group>
      <ComputerNote />
    </Stack>
  );
}

/** A faction the page can name: one of the base six by its token, or the Space Orks shown further down the page. */
export interface NamedToken {
  name: string;
  token: FactionTokenData;
}

export const BASE_SIX: readonly NamedToken[] = [
  { name: 'Atreides', token: factionTokenFixtures.atreides },
  { name: 'Harkonnen', token: factionTokenFixtures.harkonnen },
  { name: 'Emperor', token: factionTokenFixtures.emperor },
  { name: 'Spacing Guild', token: factionTokenFixtures.guild },
  { name: 'Fremen', token: factionTokenFixtures.fremen },
  { name: 'Bene Gesserit', token: factionTokenFixtures.beneGesserit },
];

/* BigDave's Space Orks, in the colours their leaders wear in the page's community chapter. */
export const SPACE_ORKS: NamedToken = {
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
};

function illustrationSeat({ name, token }: NamedToken): TableSeat {
  return {
    label: name,
    fill: 'transparent',
    edge: null,
    image: null,
    initial: '',
    token: <Token {...token} />,
    crowned: false,
    highlighted: false,
  };
}

/**
 * A table drawn as the lobby draws one, for an invitation rather than a game: the named factions hold the first seats and the rest stand open.
 * It is an illustration, so it names factions and never players.
 */
export function InvitingTable({
  label,
  seated = [],
  seats = 6,
  centre,
  size = 'feature',
}: {
  label: string;
  seated?: readonly NamedToken[];
  seats?: number;
  centre: TableCentre;
  size?: 'tile' | 'feature';
}) {
  return (
    <div className={styles.table}>
      <SeatedTable
        label={label}
        size={size}
        seats={Array.from({ length: seats }, (_, index) => {
          const faction = seated[index];
          return faction ? illustrationSeat(faction) : null;
        })}
        progress={null}
        centre={centre}
      />
    </div>
  );
}

const arcStyle = (index: number, count: number): CSSProperties => {
  const middle = (count - 1) / 2;
  const offset = index - middle;
  return {
    '--arc-lift': `${Math.round(offset * offset * 5)}%`,
    '--arc-turn': `${offset * 5}deg`,
    '--arrival-delay': `${index * 90}ms`,
  } as CSSProperties;
};

/** A row of faction tokens on a shallow arc, each named on hover, with an optional last place for what follows them. */
export function TokenArc({ tokens, last }: { tokens: readonly NamedToken[]; last?: ReactNode }) {
  const count = tokens.length + (last ? 1 : 0);
  return (
    <div className={styles.tokenArc} style={{ '--arc-count': count } as CSSProperties}>
      {tokens.map(({ name, token }, index) => (
        <Tooltip key={name} label={name} withArrow>
          <div className={styles.arcPiece} style={arcStyle(index, count)} role="img" aria-label={name}>
            <div className={styles.disc}>
              <Token {...token} />
            </div>
          </div>
        </Tooltip>
      ))}
      {last ? (
        <div className={styles.arcPiece} style={arcStyle(count - 1, count)}>
          {last}
        </div>
      ) : null}
    </div>
  );
}

/** Three tokens overlapping, as a small picture of a choice of factions. */
export function TokenStack({ tokens }: { tokens: readonly NamedToken[] }) {
  return (
    <div className={styles.stack} role="img" aria-label={tokens.map(({ name }) => name).join(', ')}>
      {tokens.map(({ name, token }) => (
        <div key={name} className={clsx(styles.stackPiece, styles.disc)}>
          <Token {...token} />
        </div>
      ))}
    </div>
  );
}

const TROOPS = [
  { troop: 'blade-dancer', background: backgroundPresets.atreides },
  { troop: 'water-keeper', background: backgroundPresets.fremen },
  { troop: 'court-duelist', background: backgroundPresets.emperor },
] as const;

/** Three troop tokens overlapping, as a small picture of the pieces a player moves. */
export function TroopStack() {
  return (
    <div className={styles.stack} role="img" aria-label="Three troop tokens">
      {TROOPS.map(({ troop, background }) => (
        <div key={troop} className={clsx(styles.stackPiece, styles.disc)}>
          <TroopToken
            background={background}
            image={`/vector/troop/${troop}.svg`}
            star={undefined}
            hue={undefined}
            striped={false}
          />
        </div>
      ))}
    </div>
  );
}

/** The dashed place at the end of a row of tokens: the faction the reader has not made yet. */
export function YourFactionPlace() {
  return (
    <Tooltip label="Your own faction" withArrow>
      <Link to="/factions/create" className={styles.yourPlace} aria-label="Create your own faction">
        <Plus aria-hidden />
      </Link>
    </Tooltip>
  );
}

/** A picture beside its words: side by side with room, stacked without. */
export function PictureRow({ picture, children }: { picture: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.pictureRow}>
      <div className={styles.picture}>{picture}</div>
      <div className={styles.words}>{children}</div>
    </div>
  );
}

/** The width a chapter's words read at, centred, where nothing wider stands in the same section. */
export function ReadingColumn({ children }: { children: ReactNode }) {
  return <div className={styles.reading}>{children}</div>;
}

/** A card's small picture, centred over its words. */
export function CardPicture({ children }: { children: ReactNode }) {
  return <div className={styles.cardPicture}>{children}</div>;
}
