import { Stack, Text, ThemeIcon } from '@mantine/core';
import { Surface } from '@ui/surface';
import type { ReactNode } from 'react';

import styles from './Invitation.module.css';

export interface InvitationProps {
  /** What the pane is for, for readers moving between landmarks. */
  label: string;
  icon: ReactNode;
  /** The question or offer, in a few words. */
  title: string;
  children: ReactNode;
  /** The one thing to do about it. */
  action: ReactNode;
}

/** A pane that offers the reader something to do next on the video pages: words on the left, the way there on the right. */
export function Invitation({ label, icon, title, children, action }: InvitationProps) {
  return (
    <Surface as="section" aria-label={label} padding="lg" className={styles.invitation}>
      <ThemeIcon size={56} radius="50%" variant="light" color="dune" aria-hidden>
        {icon}
      </ThemeIcon>
      <Stack gap={4} className={styles.words}>
        <Text fw={700}>{title}</Text>
        <Text size="sm" c="dimmed">
          {children}
        </Text>
      </Stack>
      {action}
    </Surface>
  );
}
