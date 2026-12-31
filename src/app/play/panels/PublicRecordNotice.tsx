import { Anchor } from '@mantine/core';
import { PUBLIC_RECORDS } from '@shared/play/publicRecord';
import { Notice } from '@ui/block/Notice';
import type { ReactNode } from 'react';

const LISTS = { feedback: 'open feedback', bugs: 'open bugs' } as const;

/**
 * Says, before anything is sent, that the player's words end up where anyone can read them (Norbert, 2026-12-31).
 * It stays in sight above the send button, never behind a (?).
 */
export function PublicRecordNotice({
  record,
  children,
}: Readonly<{ record: keyof typeof PUBLIC_RECORDS; children: ReactNode }>) {
  return (
    <Notice tone="info" title="Anyone can read this">
      What you send joins the public list of{' '}
      <Anchor inherit href={PUBLIC_RECORDS[record]} target="_blank" rel="noopener noreferrer">
        {LISTS[record]} on GitHub
      </Anchor>
      . {children}
    </Notice>
  );
}
