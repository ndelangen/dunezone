import { Group, Stack, Text } from '@mantine/core';
import type { VideoCategory } from '@shared/videos/videos';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { ProfileLink } from '@ui/content/ProfileLink';
import { StatusBadge } from '@ui/content/StatusBadge';
import { PageLayout } from '@ui/layout/PageLayout';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { ExternalLink, Languages } from 'lucide-react';
import { useId } from 'react';

import { pageHead } from '@app/routes/pageTitle';
import { CategoryIcon } from '@app/widgets/video/videoParts';
import { CATEGORIES } from '@app/widgets/video/videoWords';

import styles from './channels.module.css';
import sample from './channels.sample.json';

/*
 * Design round, 2027-01-01: people to subscribe to, grouped by what they make most, which is the grouping Norbert picked.
 * The channels and pictures come from the starter videos; who they belong to on Dune Zone is made up.
 */

export const Route = createFileRoute('/_app/videos/channels')({
  head: () => pageHead('People to subscribe to', { noindex: true }),
  component: ChannelsPage,
});

type Channel = Readonly<{
  name: string;
  url: string;
  languages: readonly string[];
  makes: readonly VideoCategory[];
  pictures: readonly string[];
  person: { name: string; slug: string } | null;
}>;

const CHANNELS = sample as readonly Channel[];

/* What else a channel makes, since its section already says what it makes most. */
function alsoMakes({ makes }: Channel): string | null {
  const others = makes.slice(1).map((id) => CATEGORIES.find((category) => category.id === id)?.label.toLowerCase());
  return others.length === 0 ? null : `Also ${others.join(' and ')}`;
}

/* The channel's videos as its picture: three of them where it has as many, one otherwise. */
function Pictures({ pictures }: Readonly<{ pictures: readonly string[] }>) {
  const shown = pictures.length === 3 ? pictures : pictures.slice(0, 1);
  return (
    <div className={styles.pictures} data-count={shown.length} aria-hidden>
      {shown.map((id) => (
        <img key={id} src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
      ))}
    </div>
  );
}

/* A channel as a tile: what its videos look like above its name, and the whole tile leads to it. */
function ChannelTile({ channel }: Readonly<{ channel: Channel }>) {
  const nameId = useId();
  const also = alsoMakes(channel);
  const foreign = channel.languages.filter((language) => language !== 'English');
  return (
    <Surface as="article" padding="none" className={styles.tile} aria-labelledby={nameId}>
      <Pictures pictures={channel.pictures} />
      <div className={styles.words}>
        <Text fw={700} lh={1.3}>
          <a id={nameId} href={channel.url} target="_blank" rel="noreferrer" className={styles.open}>
            <span className={styles.name}>
              {channel.name}
              <ExternalLink size={14} aria-hidden />
            </span>
          </a>
        </Text>
        {also ? (
          <Text size="sm" c="dimmed">
            {also}
          </Text>
        ) : null}
        {foreign.length > 0 ? (
          <Group gap="xs">
            {foreign.map((language) => (
              <StatusBadge key={language} icon={<Languages size={12} aria-hidden />}>
                {language}
              </StatusBadge>
            ))}
          </Group>
        ) : null}
        {channel.person ? (
          <div className={styles.person}>
            <ProfileLink slug={channel.person.slug} name={channel.person.name} />
          </div>
        ) : null}
      </div>
    </Surface>
  );
}

function ChannelsPage() {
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
        <Stack gap="xl">
          {CATEGORIES.map(({ id, label, about }) => {
            const channels = CHANNELS.filter((channel) => channel.makes[0] === id);
            return channels.length === 0 ? null : (
              <Section key={id} title={label} help={about} icon={<CategoryIcon category={id} size={20} />}>
                <TileGrid size="wide" aria-label={label}>
                  {channels.map((channel) => (
                    <ChannelTile key={channel.name} channel={channel} />
                  ))}
                </TileGrid>
              </Section>
            );
          })}
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
