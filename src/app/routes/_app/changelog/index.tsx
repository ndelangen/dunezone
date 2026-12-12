/* oxlint-disable-next-line no-restricted-imports -- Each release sets its own editorial heading beside its date, as the blog's posts do. */
import { Grid, Group, Stack, Text, Title } from '@mantine/core';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { formatStableDate } from '@ui/content/dates';
import { Eyebrow } from '@ui/content/Eyebrow';
import { StatusBadge } from '@ui/content/StatusBadge';
import type { StatusBadgeTone } from '@ui/content/StatusBadge';
import { PageLayout } from '@ui/layout/PageLayout';
import { Bullets } from '@ui/list/Bullets';
import { Surface } from '@ui/surface';
import { Sparkles, TrendingUp, Wrench } from 'lucide-react';
import type { ReactNode } from 'react';

import { publicPageHead } from '@app/routes/publicPage';

import styles from './index.module.css';
import { RELEASES } from './releases';
import type { Change, ChangeArea, ChangeKind, Release } from './releases';

/* Review only: the four looks Norbert chooses between in Storybook. The one he picks stays and the search parameter goes. */
const LOOKS = ['timeline', 'sections', 'cards', 'areas'] as const;
type Look = (typeof LOOKS)[number];

export const Route = createFileRoute('/_app/changelog/')({
  ssr: true,
  validateSearch: (search: Record<string, unknown>): { look?: Look } =>
    LOOKS.includes(search.look as Look) ? { look: search.look as Look } : {},
  head: () =>
    publicPageHead({
      name: "What's new",
      kind: 'Dune Zone changelog',
      pathname: '/changelog',
      description:
        'Every Dune Zone release, newest first: new features, improvements and fixes for Dune Play, the tools and the rest of the site.',
      social: { kind: 'Dune Zone', shape: 'portrait' },
    }),
  component: ChangelogPage,
});

const KIND_ORDER: ChangeKind[] = ['new', 'improved', 'fixed'];
const AREA_ORDER: ChangeArea[] = ['Play', 'Tools', 'Site'];

const KIND_LABEL: Record<ChangeKind, string> = { new: 'New', improved: 'Improved', fixed: 'Fixed' };
const KIND_ICON: Record<ChangeKind, ReactNode> = {
  new: <Sparkles />,
  improved: <TrendingUp />,
  fixed: <Wrench />,
};
const KIND_TONE: Record<ChangeKind, StatusBadgeTone> = { new: 'positive', improved: 'progress', fixed: 'neutral' };

function ChangelogPage() {
  const { look = 'timeline' } = Route.useSearch();
  const Body = LOOK_BODY[look];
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
        <Body releases={RELEASES} />
      </PageLayout.Content>
    </PageLayout>
  );
}

type BodyProps = { releases: Release[] };

const LOOK_BODY: Record<Look, (props: BodyProps) => ReactNode> = {
  timeline: TimelineLook,
  sections: SectionsLook,
  cards: CardsLook,
  areas: AreasLook,
};

function changesOf<Key extends string>(changes: Change[], key: (change: Change) => Key, order: Key[]) {
  return order
    .map((value) => [value, changes.filter((change) => key(change) === value)] as const)
    .filter(([, group]) => group.length > 0);
}

/** A: the blog's rhythm. A large faded date on the left, the headline and the changes grouped by kind on the right. */
function TimelineLook({ releases }: BodyProps) {
  return (
    <Stack gap={0} className={styles.list}>
      {releases.map((release) => (
        <Grid component="article" gap="lg" align="flex-start" className={styles.entry} key={release.date}>
          <Grid.Col span={{ base: 12, sm: 3 }}>
            <Text className={styles.day} aria-hidden>
              {formatDay(release.date)}
            </Text>
          </Grid.Col>
          <Grid.Col span={{ base: 12, sm: 9 }}>
            <Stack gap="lg">
              <Stack gap={4}>
                <Eyebrow tone="accent">{formatStableDate(release.date)}</Eyebrow>
                <Title order={2}>{release.title}</Title>
              </Stack>
              {changesOf(release.changes, (change) => change.kind, KIND_ORDER).map(([kind, group]) => (
                <Stack gap="sm" key={kind}>
                  <Eyebrow>{KIND_LABEL[kind]}</Eyebrow>
                  <Bullets>
                    {group.map((change) => (
                      <Bullets.Item
                        key={change.text}
                        icon={KIND_ICON[kind]}
                        title={change.text}
                        trailing={<StatusBadge>{change.area}</StatusBadge>}
                      />
                    ))}
                  </Bullets>
                </Stack>
              ))}
            </Stack>
          </Grid.Col>
        </Grid>
      ))}
    </Stack>
  );
}

/** B: one named Section per release, its date as the eyebrow, every change one icon-led line saying what kind it is and where. */
function SectionsLook({ releases }: BodyProps) {
  return (
    <Stack gap="xl" className={styles.list}>
      {releases.map((release) => (
        <Section key={release.date} title={release.title} eyebrow={formatStableDate(release.date)}>
          <Bullets>
            {release.changes.map((change) => (
              <Bullets.Item
                key={change.text}
                icon={KIND_ICON[change.kind]}
                title={change.text}
                detail={`${KIND_LABEL[change.kind]} in ${change.area}`}
              />
            ))}
          </Bullets>
        </Section>
      ))}
    </Stack>
  );
}

/** C: each release on its own pane; each change carries a coloured New, Improved or Fixed badge. */
function CardsLook({ releases }: BodyProps) {
  return (
    <Stack gap="lg" className={styles.list}>
      {releases.map((release) => (
        <Surface as="article" padding="lg" aria-label={release.title} key={release.date}>
          <Stack gap="md">
            <Stack gap={4}>
              <Eyebrow tone="accent">{formatStableDate(release.date)}</Eyebrow>
              <Title order={2} className={styles.cardTitle}>
                {release.title}
              </Title>
            </Stack>
            <Stack component="ul" gap="sm" className={styles.plain}>
              {release.changes.map((change) => (
                <Group component="li" key={change.text} gap="sm" wrap="nowrap" align="baseline">
                  <span className={styles.badgeColumn}>
                    <StatusBadge tone={KIND_TONE[change.kind]}>{KIND_LABEL[change.kind]}</StatusBadge>
                  </span>
                  <Text size="sm">
                    {change.text}{' '}
                    <Text span size="sm" c="dimmed">
                      ({change.area})
                    </Text>
                  </Text>
                </Group>
              ))}
            </Stack>
          </Stack>
        </Surface>
      ))}
    </Stack>
  );
}

/** D: a release grouped by where it changed (Play, Tools, the site), each line with a small kind badge. */
function AreasLook({ releases }: BodyProps) {
  return (
    <Stack gap="xl" className={styles.list}>
      {releases.map((release) => (
        <Section key={release.date} title={release.title} eyebrow={formatStableDate(release.date)}>
          <Stack gap="lg">
            {changesOf(release.changes, (change) => change.area, AREA_ORDER).map(([area, group]) => (
              <Stack gap="xs" key={area}>
                <Eyebrow>{area === 'Site' ? 'Rest of the site' : area}</Eyebrow>
                <Stack component="ul" gap="xs" className={styles.plain}>
                  {group.map((change) => (
                    <Group component="li" key={change.text} gap="sm" wrap="nowrap" align="baseline">
                      <span className={styles.badgeColumn}>
                        <StatusBadge tone={KIND_TONE[change.kind]}>{KIND_LABEL[change.kind]}</StatusBadge>
                      </span>
                      <Text size="sm">{change.text}</Text>
                    </Group>
                  ))}
                </Stack>
              </Stack>
            ))}
          </Stack>
        </Section>
      ))}
    </Stack>
  );
}

/** "9 Dec" for the timeline's large date. */
function formatDay(value: string) {
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(value));
}
