import { Anchor, Group, Stack, Text } from '@mantine/core';
import type { VideoCategory } from '@shared/videos/videos';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { ProfileLink } from '@ui/content/ProfileLink';
import { PageLayout } from '@ui/layout/PageLayout';
import { Card } from '@ui/surface/Card';
import { ExternalLink, Languages, Users } from 'lucide-react';
import type { ReactNode } from 'react';

import { pageHead } from '@app/routes/pageTitle';
import { CategoryIcon } from '@app/widgets/video/videoParts';
import { CATEGORIES } from '@app/widgets/video/videoWords';

import styles from './channels.module.css';
import sample from './channels.sample.json';

/*
 * Design round, 2027-01-01: people to subscribe to, as a list of links, each optionally tied to a person on Dune Zone.
 * The channels come from the starter videos; who they belong to on Dune Zone is made up.
 */

const VARIANTS = ['list', 'names', 'makes', 'language'] as const;
type Variant = (typeof VARIANTS)[number];

export const Route = createFileRoute('/_app/videos/channels')({
  validateSearch: (search: Record<string, unknown>): { variant?: Variant } => {
    const variant = VARIANTS.find((id) => id === search.variant);
    return variant ? { variant } : {};
  },
  head: () => pageHead('People to subscribe to', { noindex: true }),
  component: ChannelsPage,
});

type Channel = Readonly<{
  name: string;
  url: string;
  languages: readonly string[];
  makes: readonly VideoCategory[];
  videos: number;
  person: { name: string; slug: string } | null;
}>;

const CHANNELS = sample as readonly Channel[];

const labelOf = (id: VideoCategory) => CATEGORIES.find((category) => category.id === id)?.label ?? '';

/* "Teachings, analysis · German": what the channel makes, and its language when that is not English. */
function detailOf(channel: Channel): string {
  const made = channel.makes.map(labelOf).join(', ').toLowerCase();
  const makes = made.charAt(0).toUpperCase() + made.slice(1);
  return channel.languages.join() === 'English' ? makes : `${makes} · ${channel.languages.join(' and ')}`;
}

function ChannelAnchor({ channel }: Readonly<{ channel: Channel }>) {
  return (
    <Anchor href={channel.url} target="_blank" rel="noreferrer" fw={700} className={styles.name}>
      {channel.name}
      <ExternalLink size={14} aria-hidden />
    </Anchor>
  );
}

const personOf = ({ person }: Channel) => (person ? <ProfileLink slug={person.slug} name={person.name} /> : null);

/* One channel per line: its name leads to it, what it makes stands below, and its person on Dune Zone at the end. */
function ChannelRows({ channels, label }: Readonly<{ channels: readonly Channel[]; label: string }>) {
  return (
    <ul className={`${styles.list} ${styles.rows}`} aria-label={label}>
      {channels.map((channel) => (
        <li key={channel.name} className={styles.row}>
          <Stack gap={2} miw={0}>
            <ChannelAnchor channel={channel} />
            <Text size="sm" c="dimmed">
              {detailOf(channel)}
            </Text>
          </Stack>
          {personOf(channel)}
        </li>
      ))}
    </ul>
  );
}

/* Names alone, in as many columns as fit. */
function ChannelNames({ channels, label }: Readonly<{ channels: readonly Channel[]; label: string }>) {
  return (
    <ul className={`${styles.list} ${styles.columns}`} aria-label={label}>
      {channels.map((channel) => (
        <li key={channel.name}>
          <Group gap="sm">
            <ChannelAnchor channel={channel} />
            {personOf(channel)}
          </Group>
        </li>
      ))}
    </ul>
  );
}

type Shelf = Readonly<{ title: string; icon: ReactNode; channels: readonly Channel[] }>;

const byMakes = (): Shelf[] =>
  CATEGORIES.map(({ id, label }) => ({
    title: label,
    icon: <CategoryIcon category={id} size={20} />,
    channels: CHANNELS.filter((channel) => channel.makes[0] === id),
  }));

const byLanguage = (): Shelf[] =>
  [...new Set(CHANNELS.flatMap((channel) => channel.languages))].map((language) => ({
    title: language,
    icon: <Languages size={20} />,
    channels: CHANNELS.filter((channel) => channel.languages.includes(language)),
  }));

const everyone = (): Shelf[] => [{ title: 'Channels', icon: <Users size={20} />, channels: CHANNELS }];

const SHELVES: Record<Variant, () => Shelf[]> = {
  list: everyone,
  names: everyone,
  makes: byMakes,
  language: byLanguage,
};

function ChannelsPage() {
  const { variant = 'list' } = Route.useSearch();
  const List = variant === 'names' ? ChannelNames : ChannelRows;
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title="People to subscribe to"
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede="They stream and post videos about Dune."
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="lg">
          {SHELVES[variant]()
            .filter(({ channels }) => channels.length > 0)
            .map(({ title, icon, channels }) => (
              <Card key={title} title={title} icon={icon}>
                <List channels={channels} label={title} />
              </Card>
            ))}
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
