import { Group, Stack, Text } from '@mantine/core';
import { Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import type { RenderRoot } from '@ui/renderRoot';
import clsx from 'clsx';
import { GraduationCap } from 'lucide-react';
import type { ReactNode } from 'react';

import styles from './releaseParts.module.css';

/*
 * What the six release variants share: where their links lead, the hero's arrangement, and the lines that depend on the room.
 * It goes with the variants once one is chosen.
 */

export const lobbyLink: RenderRoot = (props) => <Link {...props} to="/play" />;
export const createGameLink: RenderRoot = (props) => <Link {...props} to="/play/create" />;
export const tutorialLink: RenderRoot = (props) => <Link {...props} to="/tutorial" />;
export const factionsLink: RenderRoot = (props) => <Link {...props} to="/factions" />;
export const createFactionLink: RenderRoot = (props) => <Link {...props} to="/factions/create" />;

/** What a release variant puts on the page: the header's content, the copy under the live board, and at most one wider Play part under it. */
export interface ReleaseVariant {
  Hero: () => ReactNode;
  /** The copy under the board, in the opening's reading column. */
  Opening: (props: { member: boolean }) => ReactNode;
  /** A wider part under that copy, still inside the opening. */
  Below?: () => ReactNode;
  /** The board takes the opening: it rises further into the header and stands taller. */
  boardLeads?: boolean;
}

/**
 * The way to the lobby.
 * A page with room says Play now;
 * a narrow one is offered the lobby, because the table needs a mouse and a keyboard.
 */
export function PlayNowAction({ tone }: { tone?: 'artwork' }) {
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

export function LearnToPlayAction() {
  return (
    <LabeledAction icon={<GraduationCap size={16} />} renderRoot={tutorialLink}>
      Learn to play
    </LabeledAction>
  );
}

/** Said only where the page is narrow: where Play runs. */
export function ComputerNote({ className }: { className?: string }) {
  return (
    <Text size="sm" fw={700} className={clsx(styles.narrowOnly, className)}>
      Dune Play runs on a computer, with a mouse and a keyboard.
    </Text>
  );
}

/** Said only where the live board shows: that it is the real table. */
export function LiveBoardNote({ member }: { member: boolean }) {
  return (
    <Text size="sm" c="dimmed" className={styles.wideOnly}>
      {member
        ? 'The board above is a live table. Try moving one of the pieces.'
        : 'The board above is a live table, running in your browser.'}
    </Text>
  );
}

/** The header every variant but the board-led one wears: the title, the way to the lobby and one action beside it. */
export function ReleaseHero({
  eyebrow,
  title,
  subtitle,
  secondary,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  secondary?: ReactNode;
}) {
  return (
    <Stack align="center" gap="lg">
      <PageTitle eyebrow={eyebrow} title={title} subtitle={subtitle} />
      <Group justify="center">
        <PlayNowAction tone="artwork" />
        {secondary ?? <LearnToPlayAction />}
      </Group>
      <ComputerNote />
    </Stack>
  );
}
