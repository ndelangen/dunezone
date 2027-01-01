import { Group, Stack, Text } from '@mantine/core';
import type { VideoCategory } from '@shared/videos/videos';
import { createFileRoute } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { ChannelLink } from '@ui/content/ChannelLink';
import { Eyebrow } from '@ui/content/Eyebrow';
import { NameDisc } from '@ui/content/NameDisc';
import { ProfileLink } from '@ui/content/ProfileLink';
import { StatusBadge } from '@ui/content/StatusBadge';
import { PageLayout } from '@ui/layout/PageLayout';
import { EntityLinkList } from '@ui/list/EntityLinkList';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { ExternalLink, Languages } from 'lucide-react';
import { useId } from 'react';

import { pageHead } from '@app/routes/pageTitle';
import { CATEGORIES } from '@app/widgets/video/videoWords';

import styles from './channels.module.css';
import sample from './channels.sample.json';

/*
 * Design round, 2027-01-01: people to subscribe to, the ones devoted to the board game as profiles and the rest as plain links, grouped by what they make.
 * The channels come from the starter videos and show their own public profile; who they belong to on Dune Zone is made up.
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
  /** The channel's own picture, strip and words; some channels have no strip or words. */
  avatar: string;
  banner: string | null;
  about: string | null;
  /** Most of what it posts is about the board game, so the next video probably is too. */
  dedicated: boolean;
  person: { name: string; slug: string } | null;
}>;

const CHANNELS = sample as readonly Channel[];

const wordsFor = (id: VideoCategory) => CATEGORIES.find((category) => category.id === id)?.label.toLowerCase();

/* "Analysis, plays and teachings": what a channel makes, most of it first. */
function making({ makes }: Channel): string {
  const words = new Intl.ListFormat('en-GB').format(makes.flatMap((id) => wordsFor(id) ?? []));
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const picture = (id: string, size: string) => `https://yt3.googleusercontent.com/${id}=${size}`;

/* The strip over a channel: its own, or its picture out of focus where it never made one. */
function ChannelStrip({ channel }: Readonly<{ channel: Channel }>) {
  return channel.banner ? (
    <img
      src={picture(channel.banner, 'w1060-fcrop64=1,00005a57ffffa5a8-k-c0xffffffff-no-nd-rj')}
      alt=""
      loading="lazy"
      className={styles.strip}
    />
  ) : (
    <div className={styles.strip}>
      <img
        src={picture(channel.avatar, 's240-c-k-c0x00ffffff-no-rj')}
        alt=""
        loading="lazy"
        className={styles.blurred}
      />
    </div>
  );
}

/* A channel as its own profile: its strip, its picture standing over the edge, its name and its own words. The whole tile leads to it. */
function ChannelTile({ channel }: Readonly<{ channel: Channel }>) {
  const nameId = useId();
  const foreign = channel.languages.filter((language) => language !== 'English');
  return (
    <Surface as="article" padding="none" className={styles.tile} aria-labelledby={nameId}>
      <ChannelStrip channel={channel} />
      <div className={styles.words}>
        <div className={styles.who}>
          <NameDisc name={channel.name} src={picture(channel.avatar, 's240-c-k-c0x00ffffff-no-rj')} size={72} />
          <Text fw={700} lh={1.3}>
            <a id={nameId} href={channel.url} target="_blank" rel="noreferrer" className={styles.open}>
              {channel.name} <ExternalLink size={14} aria-hidden className={styles.away} />
            </a>
          </Text>
        </div>
        {channel.about ? (
          <Text size="sm" lineClamp={3}>
            {channel.about}
          </Text>
        ) : null}
        <Text size="sm" c="dimmed">
          {making(channel)}
        </Text>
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

/* The channels that cover Dune now and then, as plain links under what they made about it. */
function OtherChannels({ channels }: Readonly<{ channels: readonly Channel[] }>) {
  return (
    <Surface padding="md">
      <div className={styles.kinds}>
        {CATEGORIES.map(({ id, label }) => {
          const made = channels.filter((channel) => channel.makes[0] === id);
          return made.length === 0 ? null : (
            <Stack key={id} gap="sm">
              <Eyebrow>{label}</Eyebrow>
              <EntityLinkList>
                {made.map((channel) => (
                  <ChannelLink
                    key={channel.name}
                    name={channel.name}
                    href={channel.url}
                    picture={picture(channel.avatar, 's88-c-k-c0x00ffffff-no-rj')}
                  />
                ))}
              </EntityLinkList>
            </Stack>
          );
        })}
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
          <Section title="Devoted to Dune" help="Most of what these channels post is about the Dune board game.">
            <TileGrid size="wide" aria-label="Devoted to Dune">
              {CHANNELS.filter((channel) => channel.dedicated).map((channel) => (
                <ChannelTile key={channel.name} channel={channel} />
              ))}
            </TileGrid>
          </Section>
          <Section
            title="Also covered Dune"
            help="These channels are about many games. Each has made at least one video about the Dune board game."
          >
            <OtherChannels channels={CHANNELS.filter((channel) => !channel.dedicated)} />
          </Section>
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
