import { Anchor, Checkbox, Group, Select, Stack, Text, ThemeIcon } from '@mantine/core';
import { createFileRoute, Link } from '@tanstack/react-router';
import { EmptyResults } from '@ui/block/EmptyResults';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { Eyebrow } from '@ui/content/Eyebrow';
import { CallToAction } from '@ui/control/CallToAction';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchRefine } from '@ui/control/SearchRefine';
import { PageLayout } from '@ui/layout/PageLayout';
import { fadingItemClass, ScrollLane } from '@ui/list/ScrollLane';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { Toolbar } from '@ui/surface/Toolbar';
import { ArrowRight, Video as VideoIcon } from 'lucide-react';
import { useState } from 'react';

import styles from './index.module.css';
import { CategoryIcon, CategoryMark, ReviewMark, VideoByline, VideoFrame, VideoTile } from './videoParts';
import { CATEGORIES, newestFirst, VIDEOS, videosIn } from './videos';
import type { Video, VideoCategory, VideoSource } from './videos';

/*
 * PROTOTYPE (design round two, 2026-12-30): the videos page as shelves, the layout Norbert picked, on fixture data.
 * `category` opens one category whole, the page a shelf's "All" link leads to.
 * Nothing here ships as it is; it is rebuilt properly once the design is settled.
 */

const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

export const Route = createFileRoute('/_app/videos/')({
  validateSearch: (search: Record<string, unknown>): { category?: VideoCategory } => {
    const category = CATEGORY_IDS.find((id) => id === search.category);
    return category ? { category } : {};
  },
  component: VideosPage,
});

function VideosPage() {
  const { category } = Route.useSearch();
  const opened = CATEGORIES.find((entry) => entry.id === category);
  return opened ? <CategoryPage category={opened} /> : <ShelvesPage />;
}

function ShelvesPage() {
  return (
    <PageLayout>
      <PageLayout.Header size="hero">
        <Stack gap="md" miw={0} align="center" ta="center">
          <PageTitle
            title="Videos"
            subtitle="Dune on screen"
            lede="Learn the game, study it, and watch whole games being played. Posted by the community from YouTube and Twitch."
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <Shelves />
          <SuggestAVideo />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* Under the shelves: the way to post a video that is not here yet. */
function SuggestAVideo() {
  return (
    <Surface as="section" aria-label="Suggest a video" padding="lg" className={styles.suggest}>
      <ThemeIcon size={56} radius="50%" variant="light" color="dune" aria-hidden>
        <VideoIcon />
      </ThemeIcon>
      <Stack gap={4} className={styles.suggestWords}>
        <Text fw={700}>Know a video that belongs here?</Text>
        <Text size="sm" c="dimmed">
          Paste its YouTube or Twitch link, your own or someone else's, and it shows here right away.
        </Text>
      </Stack>
      <LabeledAction
        emphasis="strong"
        icon={<ArrowRight size={17} />}
        renderRoot={(props) => <Link {...props} to="/videos/suggest" />}
      >
        Post a video
      </LabeledAction>
    </Surface>
  );
}

const seeAll = (category: (typeof CATEGORIES)[number]) => (
  <Anchor
    renderRoot={(props) => <Link {...props} to="/videos" search={{ category: category.id }} />}
    fw={700}
    size="sm"
  >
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
          <ReviewMark video={video} />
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
 * Shelves.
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

const LANGUAGES = ['Every language', ...new Set(VIDEOS.map((video) => video.language))];
const ORDERS = ['Newest on Dune Zone', 'Most recently recorded', 'Oldest recording first'];

/**
 * One category, whole: the page a shelf's "All" link opens.
 * A plain grid with the few ways to narrow it that matter across languages and sources, and the order by when a video was added or recorded.
 */
function CategoryPage({ category }: Readonly<{ category: (typeof CATEGORIES)[number] }>) {
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const [order, setOrder] = useState(ORDERS[0]);
  const [sources, setSources] = useState<VideoSource[]>(['youtube', 'twitch']);
  const shown = [...videosIn(category.id)]
    .filter(
      (video) =>
        sources.includes(video.source) &&
        (language === LANGUAGES[0] || video.language === language) &&
        `${video.title} ${video.channel}`.toLowerCase().includes(query.trim().toLowerCase())
    )
    .sort((first, second) => {
      if (order === ORDERS[0]) {
        return second.added.localeCompare(first.added);
      }
      return order === ORDERS[1]
        ? second.recorded.localeCompare(first.recorded)
        : first.recorded.localeCompare(second.recorded);
    });
  const orderSelect = (
    <Select
      aria-label="Order"
      data={ORDERS}
      value={order}
      onChange={(value) => setOrder(value ?? ORDERS[0])}
      allowDeselect={false}
    />
  );
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title={category.label}
          breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
          lede={category.about}
        />
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <Toolbar>
          <Toolbar.Center>
            <SearchRefine
              label="Video filters"
              search={{
                value: query,
                onChange: setQuery,
                type: 'search',
                label: 'Search videos',
                placeholder: 'Search by title or channel…',
              }}
              refine={{
                label: 'Refine videos',
                active: (language === LANGUAGES[0] ? 0 : 1) + (sources.length === 2 ? 0 : 1),
                content: (
                  <>
                    <ControlBlock title="Order" input={orderSelect} />
                    <ControlBlock
                      title="Language"
                      input={(field) => (
                        <Select
                          {...field}
                          data={LANGUAGES}
                          value={language}
                          onChange={(value) => setLanguage(value ?? LANGUAGES[0])}
                          allowDeselect={false}
                        />
                      )}
                    />
                    <ControlBlock
                      title="Source"
                      input={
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
                      }
                    />
                  </>
                ),
              }}
            >
              {orderSelect}
              <Select
                aria-label="Language"
                data={LANGUAGES}
                value={language}
                onChange={(value) => setLanguage(value ?? LANGUAGES[0])}
                allowDeselect={false}
              />
            </SearchRefine>
          </Toolbar.Center>
        </Toolbar>
      </PageLayout.Toolbar>
      <PageLayout.Content>
        <Stack gap="lg">
          {shown.length === 0 ? (
            <Surface padding="xl">
              <EmptyResults title="No video matches">Try fewer words, another language or another source.</EmptyResults>
            </Surface>
          ) : (
            <TileGrid size="wide" aria-label={category.label}>
              {shown.map((video) => (
                <VideoTile key={video.slug} video={video} tokens />
              ))}
            </TileGrid>
          )}
          <SuggestAVideo />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
