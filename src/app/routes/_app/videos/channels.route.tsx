import { Group, Stack, Text } from '@mantine/core';
import type { VideoCategory } from '@shared/videos/videos';
import { createFileRoute, Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { ChannelLink } from '@ui/content/ChannelLink';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { NameDisc } from '@ui/content/NameDisc';
import { Pending } from '@ui/content/Pending';
import { ProfileLink } from '@ui/content/ProfileLink';
import { StatusBadge } from '@ui/content/StatusBadge';
import { IconAction } from '@ui/control/IconAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { PageLayout } from '@ui/layout/PageLayout';
import { EntityLinkList } from '@ui/list/EntityLinkList';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { ArrowRight, ExternalLink, Languages, Pencil, UserPlus } from 'lucide-react';
import { useId } from 'react';

import { useVideoChannels } from '@db/videoChannels';
import type { Channel } from '@db/videoChannels';
import { useViewerIsAdmin } from '@app/db/viewerAccess';
import { pageHead } from '@app/routes/pageTitle';
import { Invitation } from '@app/widgets/video/Invitation';
import { AwaitingReview } from '@app/widgets/video/videoParts';
import { CATEGORIES, sourceName } from '@app/widgets/video/videoWords';

import styles from './channels.module.css';

/*
 * People to subscribe to: the channels devoted to the board game as profiles, and the rest as plain links grouped by what they make (Norbert, 2027-01-01).
 * Anyone signed in adds one and it shows at once; an admin reviews it, and alone says that it is devoted to Dune.
 */

export const Route = createFileRoute('/_app/videos/channels')({
  head: () => pageHead('People to subscribe to', { noindex: true }),
  component: ChannelsPage,
});

const wordsFor = (id: VideoCategory) => CATEGORIES.find((category) => category.id === id)?.label.toLowerCase();

/* "Analysis, plays and teachings on YouTube": what a channel makes, most of it first. */
function making({ makes, source }: Channel): string {
  const words = new Intl.ListFormat('en-GB').format(makes.flatMap((id) => wordsFor(id) ?? []));
  return `${words.charAt(0).toUpperCase()}${words.slice(1)} on ${sourceName(source)}`;
}

/* The strip over a channel: its own, or its picture out of focus where it never made one. */
function ChannelStrip({ channel }: Readonly<{ channel: Channel }>) {
  if (channel.bannerUrl) {
    return <img src={channel.bannerUrl} alt="" loading="lazy" className={styles.strip} />;
  }
  return (
    <div className={styles.strip}>
      {channel.avatarUrl ? <img src={channel.avatarUrl} alt="" loading="lazy" className={styles.blurred} /> : null}
    </div>
  );
}

/* For admins only: the way to correct a channel. */
function EditChannel({ channel }: Readonly<{ channel: Channel }>) {
  return useViewerIsAdmin() ? (
    <IconAction
      label={`Edit ${channel.name}`}
      size="sm"
      emphasis="quiet"
      icon={<Pencil size={14} aria-hidden />}
      renderRoot={(props) => <Link {...props} to="/videos/add-channel" search={{ channel: channel.id }} />}
    />
  ) : null;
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
          <NameDisc name={channel.name} src={channel.avatarUrl} size={72} />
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
        <Group gap="xs" justify="space-between" wrap="nowrap">
          <Text size="sm" c="dimmed">
            {making(channel)}
          </Text>
          <span className={styles.above}>
            <EditChannel channel={channel} />
          </span>
        </Group>
        {foreign.length > 0 || !channel.reviewed ? (
          <Group gap="xs">
            {channel.reviewed ? null : <AwaitingReview />}
            {foreign.map((language) => (
              <StatusBadge key={language} icon={<Languages size={12} aria-hidden />}>
                {language}
              </StatusBadge>
            ))}
          </Group>
        ) : null}
        {channel.person ? (
          <div className={styles.above}>
            <ProfileLink slug={channel.person.slug} name={channel.person.name} image={channel.person.image} />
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
                  <Group key={channel.id} gap="xs" wrap="nowrap">
                    <Group gap="xs" flex={1} miw={0}>
                      <ChannelLink name={channel.name} href={channel.url} picture={channel.avatarUrl} />
                      {channel.person ? (
                        <ProfileLink
                          density="compact"
                          slug={channel.person.slug}
                          name={channel.person.name}
                          image={channel.person.image}
                        />
                      ) : null}
                      {channel.reviewed ? null : <AwaitingReview />}
                    </Group>
                    <EditChannel channel={channel} />
                  </Group>
                ))}
              </EntityLinkList>
            </Stack>
          );
        })}
      </div>
    </Surface>
  );
}

/* The listed channels, or the line that stands in for them. */
function Channels() {
  const { data } = useVideoChannels();
  if (!data) {
    return <Pending>Loading the channels</Pending>;
  }
  const devoted = data.filter((channel) => channel.dedicated);
  const others = data.filter((channel) => !channel.dedicated).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      {data.length === 0 ? <EmptyNote>No channels listed yet.</EmptyNote> : null}
      {devoted.length > 0 ? (
        <Section title="Devoted to Dune" help="Most of what these channels post is about the Dune board game.">
          <TileGrid size="wide" aria-label="Devoted to Dune">
            {devoted.map((channel) => (
              <ChannelTile key={channel.id} channel={channel} />
            ))}
          </TileGrid>
        </Section>
      ) : null}
      {others.length > 0 ? (
        <Section
          title="Also covered Dune"
          help="These channels are about many games. Each has made at least one video about the Dune board game."
        >
          <OtherChannels channels={others} />
        </Section>
      ) : null}
    </>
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
          <Channels />
          <Invitation
            label="Add a channel"
            icon={<UserPlus />}
            title="Missing someone?"
            action={
              <LabeledAction
                emphasis="strong"
                icon={<ArrowRight size={17} />}
                renderRoot={(props) => <Link {...props} to="/videos/add-channel" />}
              >
                Add a channel
              </LabeledAction>
            }
          >
            Paste the address of a YouTube or Twitch channel, your own or someone else's, and it shows here right away.
          </Invitation>
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
