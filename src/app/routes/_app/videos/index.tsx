import { Anchor, Checkbox, Group, Stack, Tabs, Text, TextInput, ThemeIcon, UnstyledButton } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { CallToAction } from '@ui/control/CallToAction';
import { LabeledAction } from '@ui/control/LabeledAction';
import { Eyebrow } from '@ui/content/Eyebrow';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { fadingItemClass, ScrollLane } from '@ui/list/ScrollLane';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { Card } from '@ui/surface/Card';
import { ArrowRight, Megaphone, Search, Video as VideoIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';

import styles from './index.module.css';
import {
  CategoryIcon,
  CategoryMark,
  FactionTokens,
  VideoByline,
  VideoFrame,
  VideoPlayer,
  VideoRow,
  VideoTile,
  WatchLink,
} from './videoParts';
import { CATEGORIES, lengthOf, newestFirst, sourceName, VIDEOS, videosIn } from './videos';
import type { Video, VideoCategory, VideoSource } from './videos';

/*
 * PROTOTYPE (design round, 2026-12-30): six layouts of the videos page, picked with `?variant=`, on fixture data.
 * Nothing here ships as it is; the layout Norbert picks is rebuilt properly and the rest is dropped.
 */

const VARIANTS = ['shelves', 'tabs', 'path', 'feed', 'theatre', 'magazine'] as const;
type Variant = (typeof VARIANTS)[number];

export const Route = createFileRoute('/_app/videos/')({
  validateSearch: (search: Record<string, unknown>): { variant?: Variant } => {
    const variant = VARIANTS.find((name) => name === search.variant);
    return variant ? { variant } : {};
  },
  component: VideosPage,
});

const LAYOUTS: Record<Variant, () => ReactNode> = {
  shelves: Shelves,
  tabs: CategoryTabs,
  path: LearningPath,
  feed: Feed,
  theatre: Theatre,
  magazine: Magazine,
};

function VideosPage() {
  const { variant = 'shelves' } = Route.useSearch();
  const Layout = LAYOUTS[variant];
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
        <Stack gap="xl">
          <Layout />
          <SuggestAVideo />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Under every layout: the way to hand in a video that is not here yet. */
function SuggestAVideo() {
  return (
    <Surface as="section" aria-label="Suggest a video" padding="lg" className={styles.suggest}>
      <ThemeIcon size={56} radius="50%" variant="light" color="dune" aria-hidden>
        <VideoIcon />
      </ThemeIcon>
      <Stack gap={4} className={styles.suggestWords}>
        <Text fw={700}>Know a video that belongs here?</Text>
        <Text size="sm" c="dimmed">
          Paste its YouTube or Twitch link, your own or someone else's, and we will take a look.
        </Text>
      </Stack>
      <LabeledAction
        emphasis="strong"
        icon={<ArrowRight size={17} />}
        renderRoot={(props) => <Link {...props} to="/videos/suggest" />}
      >
        Suggest a video
      </LabeledAction>
    </Surface>
  );
}

const seeAll = (category: (typeof CATEGORIES)[number]) => (
  <Anchor renderRoot={(props) => <Link {...props} to="/videos" search={{ variant: 'tabs' }} />} fw={700} size="sm">
    All {videosIn(category.id).length} {category.label.toLowerCase()} <ArrowRight size={14} aria-hidden />
  </Anchor>
);

/* The newest video, large: its picture beside its title, summary and the way in. */
function Featured({ video, eyebrow }: Readonly<{ video: Video; eyebrow: string }>) {
  return (
    <Surface as="article" aria-label={video.title} padding="none" className={styles.featured}>
      <div className={styles.featuredFrame}>
        <VideoFrame video={video} large />
      </div>
      <Stack gap="sm" className={styles.featuredWords} align="flex-start">
        <Eyebrow tone="accent">{eyebrow}</Eyebrow>
        <Text fw={700} fz="xl" lh={1.2}>
          {video.title}
        </Text>
        <Group gap="xs">
          <CategoryMark video={video} />
        </Group>
        <Text c="dimmed" lh={1.5}>
          {video.summary}
        </Text>
        <VideoByline video={video} />
        <CallToAction
          direction="forward"
          renderRoot={(props) => <Link {...props} to="/videos/watch" search={{ v: video.slug }} />}
        >
          Watch
        </CallToAction>
      </Stack>
    </Surface>
  );
}

/**
 * A: Shelves.
 * The newest video large on top, then one line per category that scrolls sideways, newest first.
 * Reads like a streaming service: the reader sees every category at once and browses by sliding.
 */
function Shelves() {
  const newest = newestFirst(VIDEOS).find((video) => !video.example) ?? VIDEOS[0];
  return (
    <>
      <Featured video={newest} eyebrow="Newest" />
      {CATEGORIES.map((category) => (
        <Section
          key={category.id}
          title={category.label}
          help={category.about}
          icon={<CategoryIcon category={category.id} size={20} />}
          action={seeAll(category)}
        >
          <div className={styles.shelf}>
            <ScrollLane as="ul" aria-label={category.label} focusable fade="items">
              {newestFirst(videosIn(category.id)).map((video) => (
                <li key={video.slug} className={styles.shelfCell}>
                  <VideoTile video={video} tokens className={fadingItemClass} />
                </li>
              ))}
            </ScrollLane>
          </div>
        </Section>
      ))}
    </>
  );
}

/**
 * B: Tabs.
 * One tab per category with its count, a search box and the source to narrow by, and a plain grid under them.
 * Reads like a catalogue: the reader picks what they came for and sees only that.
 */
function CategoryTabs() {
  const [tab, setTab] = useState<VideoCategory | 'all'>('all');
  const [query, setQuery] = useState('');
  const [sources, setSources] = useState<VideoSource[]>(['youtube', 'twitch']);
  const shown = newestFirst(VIDEOS).filter(
    (video) =>
      (tab === 'all' || video.category === tab) &&
      sources.includes(video.source) &&
      `${video.title} ${video.channel}`.toLowerCase().includes(query.trim().toLowerCase())
  );
  return (
    <Tabs value={tab} onChange={(value) => setTab((value as VideoCategory | 'all' | null) ?? 'all')}>
      <Tabs.List aria-label="Video categories">
        <Tabs.Tab value="all">All ({VIDEOS.length})</Tabs.Tab>
        {CATEGORIES.map((category) => (
          <Tabs.Tab key={category.id} value={category.id} leftSection={<CategoryIcon category={category.id} />}>
            {category.label} ({videosIn(category.id).length})
          </Tabs.Tab>
        ))}
      </Tabs.List>
      <Stack gap="lg" pt="lg">
        <Group gap="lg" align="center">
          <TextInput
            className={styles.search}
            type="search"
            aria-label="Search videos"
            placeholder="Search by title or channel"
            leftSection={<Search size={16} aria-hidden />}
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          <Checkbox.Group
            aria-label="Source"
            value={sources}
            onChange={(value) => setSources(value as VideoSource[])}
          >
            <Group gap="md">
              <Checkbox value="youtube" label="YouTube" color="selected" />
              <Checkbox value="twitch" label="Twitch" color="selected" />
            </Group>
          </Checkbox.Group>
        </Group>
        {shown.length === 0 ? (
          <Text c="dimmed">No video matches. Try fewer words, or another category.</Text>
        ) : (
          <TileGrid size="wide" aria-label="Videos">
            {shown.map((video) => (
              <VideoTile key={video.slug} video={video} detail={tab === 'all'} tokens />
            ))}
          </TileGrid>
        )}
      </Stack>
    </Tabs>
  );
}

/**
 * C: Learning path first.
 * The teachings lead as a numbered path, the order a new player should watch them in, and the other three categories sit under it as three short lists side by side.
 * Says the page is first of all the way into the game.
 */
function LearningPath() {
  const path = videosIn('teaching').slice(0, 6);
  return (
    <>
      <Section
        title="Learn Dune, in this order"
        eyebrow="Start here"
        help={"Watch these in order and you can sit down at any table.\nEach one stands on its own too."}
        icon={<CategoryIcon category="teaching" size={20} />}
      >
        <TileGrid size="wide" aria-label="Teachings, in order">
          {path.map((video, index) => (
            <VideoTile key={video.slug} video={video} number={index + 1} />
          ))}
        </TileGrid>
      </Section>
      <div className={styles.columns}>
        {CATEGORIES.filter((category) => category.id !== 'teaching').map((category) => (
          <Card
            key={category.id}
            title={category.label}
            icon={<CategoryIcon category={category.id} size={20} />}
            padding="md"
          >
            <Stack gap={0}>
              {newestFirst(videosIn(category.id))
                .slice(0, 4)
                .map((video) => (
                  <VideoRow key={video.slug} video={video} plain summary={false} mark={false} />
                ))}
              <Group px="sm" pt="sm">
                {seeAll(category)}
              </Group>
            </Stack>
          </Card>
        ))}
      </div>
    </>
  );
}

const PERIODS: readonly Readonly<{ label: string; from: string; to: string }>[] = [
  { label: 'This week', from: '2026-12-24', to: '9999' },
  { label: 'Earlier in December', from: '2026-12-01', to: '2026-12-24' },
  { label: 'November', from: '2026-11-01', to: '2026-12-01' },
];

/**
 * D: Feed.
 * Everything in one list, newest first, grouped by when it was added, each video a wide row with its summary.
 * The categories and sources are checkboxes beside the list.
 * Reads like a news feed: made for coming back to see what is new.
 */
function Feed() {
  const [categories, setCategories] = useState<string[]>(CATEGORIES.map((category) => category.id));
  const [sources, setSources] = useState<string[]>(['youtube', 'twitch']);
  const shown = newestFirst(VIDEOS).filter(
    (video) => categories.includes(video.category) && sources.includes(video.source)
  );
  return (
    <AsymmetricSplitLayout rail="slim" narrowSide="start" stackFirst="narrow">
      <AsymmetricSplitLayout.Narrow>
        <Card title="Show" padding="md">
          <Stack gap="lg">
            <Checkbox.Group label="Category" value={categories} onChange={setCategories}>
              <Stack gap="xs" pt="xs">
                {CATEGORIES.map((category) => (
                  <Checkbox
                    key={category.id}
                    value={category.id}
                    color="selected"
                    label={`${category.label} (${videosIn(category.id).length})`}
                  />
                ))}
              </Stack>
            </Checkbox.Group>
            <Checkbox.Group label="Source" value={sources} onChange={setSources}>
              <Stack gap="xs" pt="xs">
                {(['youtube', 'twitch'] as const).map((source) => (
                  <Checkbox key={source} value={source} color="selected" label={sourceName(source)} />
                ))}
              </Stack>
            </Checkbox.Group>
          </Stack>
        </Card>
      </AsymmetricSplitLayout.Narrow>
      <AsymmetricSplitLayout.Wide>
        <Stack gap="xl">
          {PERIODS.map((period) => {
            const videos = shown.filter((video) => video.added >= period.from && video.added < period.to);
            return videos.length === 0 ? null : (
              <Section key={period.label} title={period.label}>
                <Stack gap="md">
                  {videos.map((video) => (
                    <VideoRow key={video.slug} video={video} tokens />
                  ))}
                </Stack>
              </Section>
            );
          })}
          {shown.length === 0 ? <Text c="dimmed">Nothing to show. Tick a category or a source.</Text> : null}
        </Stack>
      </AsymmetricSplitLayout.Wide>
    </AsymmetricSplitLayout>
  );
}

/**
 * E: Theatre.
 * A large player on the page itself with a list beside it; picking from the list plays it here, without leaving the page.
 * The categories switch what the list holds.
 * Reads like a television: the page is for watching, and browsing happens around the screen.
 */
function Theatre() {
  const [category, setCategory] = useState<VideoCategory>('teaching');
  const list = newestFirst(videosIn(category));
  const [picked, setPicked] = useState<string>(list[0].slug);
  const playing = VIDEOS.find((video) => video.slug === picked) ?? list[0];
  return (
    <div className={styles.theatre}>
      <Surface as="article" aria-label={`Now showing: ${playing.title}`} padding="none" className={styles.stage}>
        <VideoPlayer video={playing} />
        <Stack gap="xs" p="md">
          <Group gap="xs">
            <CategoryMark video={playing} />
            <Text size="sm" c="dimmed">
              {lengthOf(playing.minutes)}
            </Text>
          </Group>
          <Text fw={700} fz="xl" lh={1.2}>
            {playing.title}
          </Text>
          <Text c="dimmed" lh={1.5}>
            {playing.summary}
          </Text>
          <Group justify="space-between" gap="md">
            <VideoByline video={playing} />
            <Anchor
              renderRoot={(props) => <Link {...props} to="/videos/watch" search={{ v: playing.slug }} />}
              fw={700}
              size="sm"
            >
              Open its page <ArrowRight size={14} aria-hidden />
            </Anchor>
          </Group>
        </Stack>
      </Surface>
      <Surface as="section" aria-label="Pick a video" padding="sm" className={styles.queue}>
        <Tabs value={category} onChange={(value) => setCategory((value as VideoCategory | null) ?? 'teaching')}>
          <Tabs.List aria-label="Video categories" grow>
            {CATEGORIES.map((entry) => (
              <Tabs.Tab key={entry.id} value={entry.id} aria-label={entry.label}>
                <Group gap={6} wrap="nowrap" justify="center">
                  <CategoryIcon category={entry.id} />
                  <span className={styles.queueTabLabel}>{entry.label}</span>
                </Group>
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs>
        <Stack gap={2} pt="sm" component="ul" className={styles.queueList}>
          {list.map((video) => (
            <li key={video.slug}>
              <UnstyledButton
                className={styles.queueItem}
                aria-pressed={video.slug === playing.slug}
                onClick={() => setPicked(video.slug)}
              >
                <span className={styles.queueFrame}>
                  <VideoFrame video={video} bare />
                </span>
                <span className={styles.queueWords}>
                  <Text fw={700} size="sm" lh={1.3} lineClamp={2}>
                    {video.title}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {video.channel} · {lengthOf(video.minutes)}
                  </Text>
                </span>
              </UnstyledButton>
            </li>
          ))}
        </Stack>
      </Surface>
    </div>
  );
}

/* A whole game as a row of its own: who sat at the table matters more than the picture. */
function GameRow({ video }: Readonly<{ video: Video }>) {
  return (
    <Surface as="article" aria-label={video.title} padding="sm" className={styles.game}>
      <div className={styles.gameFrame}>
        <VideoFrame video={video} />
      </div>
      <Stack gap="xs" miw={0}>
        <Text fw={700} lh={1.3} lineClamp={2}>
          <WatchLink video={video} className={styles.stretch}>
            {video.title}
          </WatchLink>
        </Text>
        {video.factions ? <FactionTokens factions={video.factions} size="md" /> : null}
        <Text size="xs" c="dimmed">
          {[
            video.ruleset,
            video.factions ? `${video.factions.length} players` : null,
            video.turns ? `${video.turns} turns` : null,
            video.channel,
            sourceName(video.source),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </Stack>
    </Surface>
  );
}

/**
 * F: Magazine.
 * Each category drawn its own way: the latest announcement as one line across the top, the teachings as large tiles, the analysis as a reading list, and the plays as game rows that lead with the factions at the table.
 * Says the four kinds are different things and treats them so.
 */
function Magazine() {
  const announcements = newestFirst(videosIn('announcement'));
  const [teaching, analysis, play] = CATEGORIES;
  return (
    <>
      <Surface as="section" aria-label="Latest announcement" padding="md" className={styles.announcement}>
        <ThemeIcon size={40} radius="50%" variant="light" color="dune" aria-hidden>
          <Megaphone size={20} />
        </ThemeIcon>
        <Stack gap={2} miw={0} flex={1}>
          <Eyebrow tone="accent">Announcement</Eyebrow>
          <Text fw={700} lh={1.3}>
            <WatchLink video={announcements[0]} className={styles.stretch}>
              {announcements[0].title}
            </WatchLink>
          </Text>
          <VideoByline video={announcements[0]} />
        </Stack>
        <Text size="sm" c="dimmed" className={styles.announcementMore}>
          and {announcements.length - 1} more
        </Text>
      </Surface>
      <Section
        title={teaching.label}
        help={teaching.about}
        icon={<CategoryIcon category="teaching" size={20} />}
        action={seeAll(teaching)}
      >
        <TileGrid size="wide" aria-label={teaching.label}>
          {videosIn('teaching')
            .slice(0, 3)
            .map((video) => (
              <VideoTile key={video.slug} video={video} />
            ))}
        </TileGrid>
      </Section>
      <div className={styles.pair}>
        <Section
          title={play.label}
          help={play.about}
          icon={<CategoryIcon category="play" size={20} />}
          action={seeAll(play)}
        >
          <Stack gap="md">
            {newestFirst(videosIn('play'))
              .slice(0, 4)
              .map((video) => (
                <GameRow key={video.slug} video={video} />
              ))}
          </Stack>
        </Section>
        <Section
          title={analysis.label}
          help={analysis.about}
          icon={<CategoryIcon category="analysis" size={20} />}
          action={seeAll(analysis)}
        >
          <Surface padding="sm">
            <Stack gap={0}>
              {newestFirst(videosIn('analysis')).map((video) => (
                <VideoRow key={video.slug} video={video} plain mark={false} />
              ))}
            </Stack>
          </Surface>
        </Section>
      </div>
    </>
  );
}
