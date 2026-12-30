import { Group, Stack, Text } from '@mantine/core';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { EmptyNote } from '@ui/content/EmptyNote';
import { StatusBadge } from '@ui/content/StatusBadge';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { Check, Flag, Hourglass, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import styles from './review.module.css';
import { VideoRow } from './videoParts';
import { videoBySlug } from './videos';
import type { Video } from './videos';

/*
 * PROTOTYPE (design round two, 2026-12-30): the admin's page for everything the community posted that no admin has looked at yet.
 * Flags first, since those are what an admin is alerted about, then new videos, then suggested tags and language corrections.
 * Every entry and name here is sample data; the buttons only take the entry off the list.
 */

export const Route = createFileRoute('/_app/videos/review')({
  component: ReviewPage,
});

type Entry = Readonly<{ id: string; video: Video; note: ReactNode; by: string; when: string }>;

const FLAGS: readonly Entry[] = [
  {
    id: 'flag-1',
    video: videoBySlug('sLXvi9V98B0'),
    note: (
      <>
        <StatusBadge tone="negative" icon={<Flag size={12} aria-hidden />}>
          Flagged
        </StatusBadge>
        <Text size="sm">Its details are wrong</Text>
      </>
    ),
    by: 'Chani',
    when: '2 hours ago',
  },
];

const NEW_VIDEOS: readonly Entry[] = [
  {
    id: 'new-1',
    video: videoBySlug('hiofWvad3vQ'),
    note: (
      <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
        Awaiting review
      </StatusBadge>
    ),
    by: 'Stilgar',
    when: 'yesterday',
  },
];

const change = (label: string, value: string) => (
  <>
    <Text size="sm" c="dimmed">
      {label}
    </Text>
    <StatusBadge tone="pending" icon={<Hourglass size={12} aria-hidden />}>
      {value}
    </StatusBadge>
  </>
);

const SUGGESTIONS: readonly Entry[] = [
  {
    id: 'tag-1',
    video: videoBySlug('hiofWvad3vQ'),
    note: change('Related faction', 'Emperor'),
    by: 'Irulan',
    when: '3 hours ago',
  },
  {
    id: 'tag-2',
    video: videoBySlug('hiofWvad3vQ'),
    note: change('Related Ruleset', 'GF9'),
    by: 'Irulan',
    when: '3 hours ago',
  },
  {
    id: 'tag-3',
    video: videoBySlug('Js_WINTqtjo'),
    note: change('Language', 'English, was German'),
    by: 'Gurney',
    when: 'yesterday',
  },
];

function ReviewPage() {
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title="Videos to review"
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede="Everything the community posted that no admin has looked at yet. It is all live already."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl" className={styles.column}>
          <Queue
            title="Flagged"
            help={
              'A viewer flagged these, and you were alerted.\nThe video stays up, marked as flagged, until you decide.'
            }
            entries={FLAGS}
            keep="Keep it"
            drop="Remove video"
            done="No flags left."
          />
          <Queue
            title="New videos"
            help={'Posted and live, marked as awaiting review.\nApproving takes the mark off.'}
            entries={NEW_VIDEOS}
            keep="Approve"
            drop="Remove video"
            done="No new videos left."
          />
          <Queue
            title="Suggested details"
            help={'Tags and corrections from viewers, live with a dashed edge.\nAccepting makes them ordinary.'}
            entries={SUGGESTIONS}
            keep="Accept"
            drop="Decline"
            done="No suggestions left."
            dropIcon={<X size={16} />}
          />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* One kind of thing to review, as a list; deciding on an entry takes it off the list. */
function Queue({
  title,
  help,
  entries,
  keep,
  drop,
  done,
  dropIcon = <Trash2 size={16} />,
}: Readonly<{
  title: string;
  help: string;
  entries: readonly Entry[];
  keep: string;
  drop: string;
  done: string;
  dropIcon?: ReactNode;
}>) {
  const [decided, setDecided] = useState<readonly string[]>([]);
  const open = entries.filter((entry) => !decided.includes(entry.id));
  const decide = (id: string) => setDecided((list) => [...list, id]);
  return (
    <Section title={`${title} (${open.length})`} help={help}>
      {open.length === 0 ? (
        <EmptyNote>{done}</EmptyNote>
      ) : (
        <Stack gap="md">
          {open.map((entry) => (
            <Surface key={entry.id} padding="sm" className={styles.entry}>
              <div className={styles.entryVideo}>
                <VideoRow video={entry.video} plain summary={false} mark={false} />
              </div>
              <Stack gap="xs" className={styles.entryNote}>
                <Group gap="xs">{entry.note}</Group>
                <Text size="xs" c="dimmed">
                  {`By ${entry.by}, ${entry.when}`}
                </Text>
              </Stack>
              <Group gap="sm" className={styles.entryActions}>
                <LabeledAction intent="positive" icon={<Check size={16} />} onClick={() => decide(entry.id)}>
                  {keep}
                </LabeledAction>
                <LabeledAction intent="negative" icon={dropIcon} onClick={() => decide(entry.id)}>
                  {drop}
                </LabeledAction>
              </Group>
            </Surface>
          ))}
        </Stack>
      )}
    </Section>
  );
}
