import { Group, Stack, Text } from '@mantine/core';
import { RELEASES, releaseCardPath } from '@shared/changelog/releases';
import type { Change, ChangeArea, ChangeKind, Release } from '@shared/changelog/releases';
import { SOCIAL_CARD_HEIGHT, SOCIAL_CARD_WIDTH } from '@shared/socialCard';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { formatStableDate } from '@ui/content/dates';
import { Eyebrow } from '@ui/content/Eyebrow';
import { StatusBadge } from '@ui/content/StatusBadge';
import type { StatusBadgeTone } from '@ui/content/StatusBadge';
import { PageLayout } from '@ui/layout/PageLayout';
import { Card } from '@ui/surface/Card';
import { useId } from 'react';

import { publicPageHead } from '@app/routes/publicPage';

import styles from './index.module.css';

export const Route = createFileRoute('/_app/changelog/')({
  ssr: true,
  head: () =>
    publicPageHead({
      name: "What's new",
      kind: 'Dune Zone changelog',
      pathname: '/changelog',
      description:
        'Every Dune Zone release, newest first: new features, improvements and fixes for Dune Play, the tools and the rest of the site.',
      ...latestReleaseImage(),
    }),
  component: ChangelogPage,
});

/** The link preview is the newest release's own card, drawn by the publisher worker (Norbert's pick, 2026-12-12). */
function latestReleaseImage() {
  const latest = RELEASES[0];
  return latest
    ? {
        image: releaseCardPath(latest),
        imageDetails: {
          alt: `What's new on Dune Zone: ${latest.title}`,
          type: 'image/png',
          width: SOCIAL_CARD_WIDTH,
          height: SOCIAL_CARD_HEIGHT,
        },
      }
    : {};
}

const AREA_ORDER: ChangeArea[] = ['Play', 'Tools', 'Site'];
const AREA_LABEL: Record<ChangeArea, string> = { Play: 'Dune Play', Tools: 'Tools', Site: 'The rest of the site' };

const KIND_LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const KIND_TONE: Record<ChangeKind, StatusBadgeTone> = { new: 'positive', improved: 'progress', fixed: 'neutral' };

function ChangelogPage() {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <Stack gap="md" miw={0} align="center" ta="center">
          <PageTitle
            title="What's new"
            subtitle="The changelog"
            lede="Every release of Dune Zone, newest first: what you can do now that you couldn't before, what works better, and what we fixed."
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Content>
        <ReleaseList releases={RELEASES} />
      </PageLayout.Content>
    </PageLayout>
  );
}

function changesOf<Key extends string>(changes: Change[], key: (change: Change) => Key, order: Key[]) {
  return order
    .map((value) => [value, changes.filter((change) => key(change) === value)] as const)
    .filter(([, group]) => group.length > 0);
}

/**
 * Each release on its own pane, so the words never sit on the background art: the pane is named for the release, with its date beside the name, and its changes are grouped under a small label for where they changed (Play first), each line led by a New, Improved or Fixed badge.
 */
function ReleaseList({ releases }: { releases: Release[] }) {
  return (
    <Stack gap="xl" className={styles.column}>
      {releases.map((release) => (
        <Card
          key={release.date}
          padding="xl"
          title={release.title}
          action={<Eyebrow tone="accent">{formatStableDate(release.date)}</Eyebrow>}
        >
          <Stack gap="lg">
            {changesOf(release.changes, (change) => change.area, AREA_ORDER).map(([area, group]) => (
              <AreaChanges key={area} area={area} changes={group} />
            ))}
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}

/** One area's changes in a release: a small label naming the area, which also names the list for screen readers. */
function AreaChanges({ area, changes }: { area: ChangeArea; changes: Change[] }) {
  const labelId = useId();
  return (
    <Stack gap="sm">
      <Eyebrow tone="accent" id={labelId}>
        {AREA_LABEL[area]}
      </Eyebrow>
      <Stack component="ul" gap="md" className={styles.changes} aria-labelledby={labelId}>
        {changes.map((change) => (
          <Group component="li" key={change.text} gap="md" wrap="nowrap" align="flex-start">
            <span className={styles.badgeColumn}>
              <StatusBadge tone={KIND_TONE[change.kind]}>{KIND_LABEL[change.kind]}</StatusBadge>
            </span>
            <Text className={styles.text}>{change.text}</Text>
          </Group>
        ))}
      </Stack>
    </Stack>
  );
}
