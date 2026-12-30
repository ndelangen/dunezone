import { Group, Modal, Stack, Text } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { Disclosure } from '@ui/block/Disclosure';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { LabeledAction } from '@ui/control/LabeledAction';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { FactList } from '@ui/list/FactList';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { ExternalLink, Trophy } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import {
  CategoryIcon,
  CategoryMark,
  FactionTokens,
  VideoByline,
  VideoPlayer,
  VideoRow,
  VideoTile,
} from './videoParts';
import { categoryOf, lengthOf, newestFirst, sourceName, videoBySlug, VIDEOS, videosIn } from './videos';
import type { Video } from './videos';
import styles from './watch.module.css';

/*
 * PROTOTYPE (design round, 2026-12-30): four designs of what opening one video looks like, picked with `?variant=`, on fixture data.
 * `v` names the video. Nothing here ships as it is.
 */

const VARIANTS = ['theatre', 'rail', 'table', 'overlay'] as const;
type Variant = (typeof VARIANTS)[number];

export const Route = createFileRoute('/_app/videos/watch')({
  validateSearch: (search: Record<string, unknown>): { v?: string; variant?: Variant } => {
    const variant = VARIANTS.find((name) => name === search.variant);
    return {
      ...(typeof search.v === 'string' ? { v: search.v } : {}),
      ...(variant ? { variant } : {}),
    };
  },
  component: WatchPage,
});

const LAYOUTS: Record<Variant, (props: { video: Video }) => ReactNode> = {
  theatre: TheatrePage,
  rail: RailPage,
  table: TablePage,
  overlay: OverlayPage,
};

function WatchPage() {
  const { v, variant = 'theatre' } = Route.useSearch();
  const Layout = LAYOUTS[variant];
  return <Layout video={videoBySlug(v)} />;
}

const others = (video: Video) =>
  newestFirst(videosIn(video.category)).filter((other) => other.slug !== video.slug);

/* The frame of a video's own page: its name as the page's title, with the way back to all videos above it. */
function VideoPage({ video, children }: Readonly<{ video: Video; children: ReactNode }>) {
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle title={video.title} breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>} />
      </PageLayout.Header>
      <PageLayout.Content>{children}</PageLayout.Content>
    </PageLayout>
  );
}

/* What a video is, in words: its kind and length, what it covers, who made it, and the way to its source. */
function About({ video }: Readonly<{ video: Video }>) {
  return (
    <Stack gap="sm" align="flex-start">
      <Group gap="xs">
        <CategoryMark video={video} />
        <Text size="sm" c="dimmed">
          {lengthOf(video.minutes)}
        </Text>
      </Group>
      <Text lh={1.5}>{video.summary}</Text>
      <VideoByline video={video} />
      <LabeledAction
        icon={<ExternalLink size={16} />}
        href={
          video.source === 'youtube'
            ? `https://www.youtube.com/watch?v=${video.sourceId ?? ''}`
            : 'https://www.twitch.tv/'
        }
        target="_blank"
        rel="noopener noreferrer"
      >
        {`Watch on ${sourceName(video.source)}`}
      </LabeledAction>
    </Stack>
  );
}

/* A video's chapters as a list of moments; pressing one would move the player there. */
function Chapters({ video }: Readonly<{ video: Video }>) {
  return (
    <ol className={styles.chapters}>
      {(video.chapters ?? []).map((chapter) => (
        <li key={chapter.at}>
          <button type="button" className={styles.chapter}>
            <span className={styles.chapterAt}>{chapter.at}</span>
            <span>{chapter.label}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}

/**
 * A: Theatre.
 * The player takes the whole width, with what the video is and its chapters under it, and more of the same category at the bottom.
 * The video is the page.
 */
function TheatrePage({ video }: Readonly<{ video: Video }>) {
  return (
    <VideoPage video={video}>
      <Stack gap="xl">
        <Surface padding="none" className={styles.clipped}>
          <VideoPlayer video={video} />
        </Surface>
        <div className={styles.under} data-chapters={video.chapters ? true : undefined}>
          <Card title="About this video" padding="lg">
            <About video={video} />
          </Card>
          {video.chapters ? (
            <Card title="Chapters" padding="lg">
              <Chapters video={video} />
            </Card>
          ) : null}
        </div>
        <Section title={`More ${categoryOf(video).label.toLowerCase()}`}>
          <TileGrid size="wide">
            {others(video)
              .slice(0, 3)
              .map((other) => (
                <VideoTile key={other.slug} video={other} />
              ))}
          </TileGrid>
        </Section>
      </Stack>
    </VideoPage>
  );
}

/**
 * B: Player with a rail.
 * The player and its details on the left, and what to watch next in a list on the right, so the next video is always one press away.
 */
function RailPage({ video }: Readonly<{ video: Video }>) {
  return (
    <VideoPage video={video}>
      <AsymmetricSplitLayout>
        <AsymmetricSplitLayout.Wide>
          <Surface padding="none" className={styles.clipped}>
            <VideoPlayer video={video} />
            <Stack gap="lg" p="lg">
              <About video={video} />
              {video.chapters ? <Chapters video={video} /> : null}
            </Stack>
          </Surface>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <Card
            title={`More ${categoryOf(video).label.toLowerCase()}`}
            icon={<CategoryIcon category={video.category} size={20} />}
            padding="md"
          >
            <Stack gap={0}>
              {others(video).map((other) => (
                <VideoRow key={other.slug} video={other} plain summary={false} mark={false} />
              ))}
            </Stack>
          </Card>
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
    </VideoPage>
  );
}

/**
 * C: The table.
 * Made for a play: beside the player sits the game itself, with the factions at the table, the Ruleset, the turns to jump to, and who won kept closed until asked for.
 * The page treats a played game as a game, not only as a video.
 */
function TablePage({ video }: Readonly<{ video: Video }>) {
  return (
    <VideoPage video={video}>
      <Stack gap="xl">
        <AsymmetricSplitLayout>
          <AsymmetricSplitLayout.Wide>
            <Surface padding="none" className={styles.clipped}>
              <VideoPlayer video={video} />
              <Stack p="lg">
                <About video={video} />
              </Stack>
            </Surface>
          </AsymmetricSplitLayout.Wide>
          <AsymmetricSplitLayout.Narrow>
            <Stack gap="lg">
              <Card title="At the table" padding="lg">
                <Stack gap="md">
                  {video.factions ? <FactionTokens factions={video.factions} size="md" /> : null}
                  <FactList
                    facts={[
                      { label: 'Ruleset', value: video.ruleset ?? 'Not known' },
                      { label: 'Players', value: video.factions ? String(video.factions.length) : 'Not known' },
                      { label: 'Turns played', value: video.turns ? String(video.turns) : 'Not known' },
                    ]}
                  />
                  {video.winner ? (
                    <Disclosure title="Show who won" icon={<Trophy size={16} aria-hidden />}>
                      <Group gap="sm" pt="xs">
                        <FactionTokens factions={video.winner} size="md" />
                        <Text fw={700}>{video.winner.join(' and ')}</Text>
                      </Group>
                    </Disclosure>
                  ) : null}
                </Stack>
              </Card>
              {video.chapters ? (
                <Card title="Jump to a turn" padding="lg">
                  <Chapters video={video} />
                </Card>
              ) : null}
            </Stack>
          </AsymmetricSplitLayout.Narrow>
        </AsymmetricSplitLayout>
        <Section title="More plays">
          <TileGrid size="wide">
            {others(video)
              .slice(0, 3)
              .map((other) => (
                <VideoTile key={other.slug} video={other} tokens />
              ))}
          </TileGrid>
        </Section>
      </Stack>
    </VideoPage>
  );
}

/**
 * D: No page at all.
 * A video opens over the list it was picked from, and closing it puts the reader back where they were.
 * There is no page per video to design, name or link to; the address still names the video, so a link to it opens the list with the video on top.
 */
function OverlayPage({ video }: Readonly<{ video: Video }>) {
  const [open, setOpen] = useState(true);
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <Stack gap="md" miw={0} align="center" ta="center">
          <PageTitle
            title="Videos"
            subtitle="Dune on screen"
            lede="Learn the game, study it, and watch whole games being played. Picked from YouTube and Twitch."
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Content>
        <TileGrid size="wide" aria-label="Videos">
          {newestFirst(VIDEOS).map((other) => (
            <VideoTile key={other.slug} video={other} detail />
          ))}
        </TileGrid>
        <Modal opened={open} onClose={() => setOpen(false)} size="62rem" title={video.title} centered padding="md">
          <Stack gap="md">
            <div className={styles.clipped}>
              <VideoPlayer video={video} />
            </div>
            <About video={video} />
          </Stack>
        </Modal>
        {open ? null : (
          <Group justify="center" pt="xl">
            <Text size="sm" c="dimmed">
              Closed. In the real page, picking a tile opens it again;{' '}
              <Link to="/videos/watch" search={{ v: video.slug, variant: 'overlay' }} onClick={() => setOpen(true)}>
                open the video again
              </Link>
              .
            </Text>
          </Group>
        )}
      </PageLayout.Content>
    </PageLayout>
  );
}
