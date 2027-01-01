import { Anchor, Checkbox, Group, Select, Stack, Text } from '@mantine/core';
import { videoPageSearch } from '@shared/videos/videoPages';
import { byLatestRecording } from '@shared/videos/videos';
import type { VideoCategory, VideoSource } from '@shared/videos/videos';
import { createFileRoute, Link } from '@tanstack/react-router';
import { EmptyResults } from '@ui/block/EmptyResults';
import { Notice } from '@ui/block/Notice';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { EmptyNote } from '@ui/content/EmptyNote';
import { Eyebrow } from '@ui/content/Eyebrow';
import { Pending } from '@ui/content/Pending';
import { CallToAction } from '@ui/control/CallToAction';
import { ControlBlock } from '@ui/control/ControlBlock';
import { LabeledAction } from '@ui/control/LabeledAction';
import { SearchRefine } from '@ui/control/SearchRefine';
import { PageLayout } from '@ui/layout/PageLayout';
import { TileGrid } from '@ui/list/TileGrid';
import { Surface } from '@ui/surface';
import { Toolbar } from '@ui/surface/Toolbar';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';

import { loadVideoCategory, loadVideoShelves, useVideoCategory, useVideoShelves } from '@db/videos';
import type { Video } from '@db/videos';
import { useViewerIsAdmin } from '@app/db/viewerAccess';
import { publicPageHead } from '@app/routes/publicPage';
import {
  CategoryIcon,
  CategoryMark,
  ReviewMark,
  VideoByline,
  VideoFrame,
  VideoTile,
} from '@app/widgets/video/videoParts';
import { VideoShelf } from '@app/widgets/video/VideoShelf';
import { CATEGORIES, CATEGORY_PAGES, VIDEOS_CRUMB } from '@app/widgets/video/videoWords';

import styles from './index.module.css';

/*
 * The videos page as shelves, the layout Norbert picked (2026-12-30).
 * `category` opens one category whole, the page a shelf's "All" link leads to.
 */

const CATEGORY_IDS = CATEGORIES.map((category) => category.id);

/* What a search result says about the videos page. */
const VIDEOS_SEARCH = {
  name: 'Dune board game videos: tutorials and playthroughs',
  description:
    "Videos about Gale Force Nine's Dune board game: how-to-play tutorials, strategy and faction guides, and full playthroughs from YouTube and Twitch.",
};

export const Route = createFileRoute('/_app/videos/')({
  validateSearch: (search: Record<string, unknown>): { category?: VideoCategory } => {
    const category = CATEGORY_IDS.find((id) => id === search.category);
    return category ? { category } : {};
  },
  ssr: true,
  codeSplitGroupings: [['loader'], ['component']],
  loaderDeps: ({ search }) => ({ category: search.category }),
  loader: async ({ deps: { category } }) =>
    category
      ? { category, list: await loadVideoCategory(category) }
      : { category: undefined, shelves: await loadVideoShelves() },
  head: ({ match }) => {
    const opened = CATEGORIES.find((entry) => entry.id === match.search.category);
    return opened
      ? publicPageHead({
          ...CATEGORY_PAGES[opened.id].search,
          pathname: `/videos?category=${opened.id}`,
          trail: [VIDEOS_CRUMB],
          match,
        })
      : publicPageHead({ ...VIDEOS_SEARCH, pathname: '/videos', match });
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
            title="Dune board game videos"
            lede="Learn how to play, sharpen your strategy and watch whole games being played. Posted by the community from YouTube and Twitch."
            action={<HeaderActions />}
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack gap="xl">
          <Shelves />
          <ReviewLink />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}

/* In the header, as on the other catalogues: who to subscribe to, and the way to post a video. */
function HeaderActions() {
  return (
    <Group justify="center">
      <LabeledAction icon={<Users size={16} />} renderRoot={(props) => <Link {...props} to="/videos/channels" />}>
        People to subscribe to
      </LabeledAction>
      <CallToAction renderRoot={(props) => <Link {...props} to="/videos/suggest" />}>Post a video</CallToAction>
    </Group>
  );
}

/* For admins only: the way to the page where posts, flags and suggestions wait. */
function ReviewLink() {
  return useViewerIsAdmin() ? (
    <Group justify="flex-end">
      <LabeledAction icon={<ShieldCheck size={16} />} renderRoot={(props) => <Link {...props} to="/videos/review" />}>
        Review videos
      </LabeledAction>
    </Group>
  ) : null;
}

const seeAll = (category: (typeof CATEGORIES)[number], total: number, more = false) => (
  <Anchor
    renderRoot={(props) => <Link {...props} to="/videos" search={{ category: category.id }} />}
    fw={700}
    size="sm"
  >
    {total === 1
      ? `The only ${category.one.toLowerCase()}`
      : `All ${total}${more ? '+' : ''} ${category.label.toLowerCase()}`}{' '}
    <ArrowRight size={14} aria-hidden />
  </Anchor>
);

/* The most recently recorded video, large: its picture beside its title, summary and the way in. */
function Featured({ video, eyebrow }: Readonly<{ video: Video; eyebrow: string }>) {
  return (
    <Surface as="article" aria-label={video.title} padding="none" className={styles.featured}>
      <div>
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
        {video.summary ? (
          <Text c="dimmed" lh={1.5}>
            {video.summary}
          </Text>
        ) : null}
        <VideoByline video={video} />
        <CallToAction
          direction="forward"
          renderRoot={(props) => <Link {...props} to="/videos/watch" search={videoPageSearch(video.sourceId)} />}
        >
          Watch
        </CallToAction>
      </Stack>
    </Surface>
  );
}

/**
 * Shelves.
 * The most recently recorded video large on top, then one line per category that scrolls sideways, latest recording first.
 * Reads like a streaming service: the reader sees every category at once and browses by sliding.
 */
function Shelves() {
  const loaded = Route.useLoaderData();
  const { data } = useVideoShelves({ initialData: loaded.shelves });
  if (!data) {
    return <Pending>Loading videos</Pending>;
  }
  return (
    <>
      {data.featured ? <Featured video={data.featured} eyebrow="Newest" /> : null}
      {CATEGORIES.map((category) => {
        const shelf = data.shelves.find((entry) => entry.category === category.id);
        const videos = shelf?.videos ?? [];
        return (
          <Section
            key={category.id}
            title={category.label}
            help={category.about}
            icon={<CategoryIcon category={category.id} size={20} />}
            action={videos.length === 0 ? undefined : seeAll(category, shelf?.total ?? videos.length, shelf?.more)}
          >
            {videos.length === 0 ? (
              <EmptyNote>{`No ${category.label.toLowerCase()} posted yet.`}</EmptyNote>
            ) : (
              <VideoShelf label={category.label} videos={videos} />
            )}
          </Section>
        );
      })}
    </>
  );
}

const EVERY_LANGUAGE = 'Every language';
const ORDERS = ['Latest recording', 'Oldest recording', 'Newest on Dune Zone'];

type Refine = { query: string; language: string; order: string; sources: VideoSource[] };
/* `languages` are the ones the category's videos are in: the whole list would mostly lead to nothing. */
type RefineFields = { refine: Refine; set: (change: Partial<Refine>) => void; languages: readonly string[] };

const SORTS: Record<string, (first: Video, second: Video) => number> = {
  [ORDERS[0]]: byLatestRecording,
  [ORDERS[1]]: (first, second) => byLatestRecording(second, first),
  [ORDERS[2]]: (first, second) => second.addedAt - first.addedAt,
};

/* The videos the toolbar leaves, in the chosen order. */
function refined(videos: readonly Video[], { query, language, order, sources }: Refine): Video[] {
  const words = query.trim().toLowerCase();
  const tests: Array<(video: Video) => boolean> = [
    (video) => sources.includes(video.source),
    (video) => language === EVERY_LANGUAGE || video.language === language,
    (video) => `${video.title} ${video.channel}`.toLowerCase().includes(words),
  ];
  return videos.filter((video) => tests.every((test) => test(video))).sort(SORTS[order]);
}

function OrderSelect({ refine, set }: Omit<RefineFields, 'languages'>) {
  return (
    <Select
      aria-label="Order"
      data={ORDERS}
      value={refine.order}
      onChange={(value) => set({ order: value ?? ORDERS[0] })}
      allowDeselect={false}
    />
  );
}

function LanguageSelect({ refine, set, languages, ...field }: RefineFields & { id?: string }) {
  return (
    <Select
      aria-label="Language"
      {...field}
      data={[EVERY_LANGUAGE, ...languages]}
      value={refine.language}
      onChange={(value) => set({ language: value ?? EVERY_LANGUAGE })}
      allowDeselect={false}
    />
  );
}

/* The same choices as the toolbar, stacked for the narrow screen's refine sheet, plus the source. */
function RefineSheet({ refine, set, languages }: RefineFields) {
  return (
    <>
      <ControlBlock title="Order" input={<OrderSelect refine={refine} set={set} />} />
      <ControlBlock
        title="Language"
        input={(field) => <LanguageSelect {...field} refine={refine} set={set} languages={languages} />}
      />
      <ControlBlock
        title="Source"
        input={
          <Checkbox.Group
            aria-label="Source"
            value={refine.sources}
            onChange={(value) => set({ sources: value as VideoSource[] })}
          >
            <Group gap="md">
              <Checkbox value="youtube" label="YouTube" color="selected" />
              <Checkbox value="twitch" label="Twitch" color="selected" />
            </Group>
          </Checkbox.Group>
        }
      />
    </>
  );
}

function CategoryToolbar({ refine, set, languages }: RefineFields) {
  const narrowed = [refine.language !== EVERY_LANGUAGE, refine.sources.length !== 2].filter(Boolean).length;
  return (
    <Toolbar>
      <Toolbar.Center>
        <SearchRefine
          label="Video filters"
          search={{
            value: refine.query,
            onChange: (query) => set({ query }),
            type: 'search',
            label: 'Search videos',
            placeholder: 'Search by title or channel…',
          }}
          refine={{
            label: 'Refine videos',
            active: narrowed,
            content: <RefineSheet refine={refine} set={set} languages={languages} />,
          }}
        >
          <OrderSelect refine={refine} set={set} />
          <LanguageSelect refine={refine} set={set} languages={languages} />
        </SearchRefine>
      </Toolbar.Center>
    </Toolbar>
  );
}

/* What stands in for the grid when it is empty: nothing posted yet, or nothing left by the filters. */
function NoVideos({ label, posted }: Readonly<{ label: string; posted: number }>) {
  return (
    <Surface padding="xl">
      {posted === 0 ? (
        <EmptyResults title={`No ${label.toLowerCase()} yet`}>Post the first one.</EmptyResults>
      ) : (
        <EmptyResults title="No video matches">Try fewer words, another language or another source.</EmptyResults>
      )}
    </Surface>
  );
}

type CategoryList = Readonly<{ videos: Video[]; more: boolean }>;

function CategoryVideos({
  label,
  list,
  refine,
}: Readonly<{ label: string; list: CategoryList | undefined; refine: Refine }>) {
  if (list === undefined) {
    return <Pending>{`Loading ${label.toLowerCase()}`}</Pending>;
  }
  const shown = refined(list.videos, refine);
  const older = list.more ? (
    <Notice>{`These are the newest ${list.videos.length} ${label.toLowerCase()}. Older ones are not listed or searched here yet.`}</Notice>
  ) : null;
  if (shown.length === 0) {
    return (
      <>
        <NoVideos label={label} posted={list.videos.length} />
        {older}
      </>
    );
  }
  return (
    <>
      <TileGrid size="wide" aria-label={label}>
        {shown.map((video) => (
          <VideoTile key={video.id} video={video} tokens />
        ))}
      </TileGrid>
      {older}
    </>
  );
}

/**
 * One category, whole: the page a shelf's "All" link opens.
 * A plain grid with the few ways to narrow it that matter across languages and sources, and the order by when a video was added or recorded.
 */
function CategoryPage({ category }: Readonly<{ category: (typeof CATEGORIES)[number] }>) {
  const [refine, setRefine] = useState<Refine>({
    query: '',
    language: EVERY_LANGUAGE,
    order: ORDERS[0],
    sources: ['youtube', 'twitch'],
  });
  const set = (change: Partial<Refine>) => setRefine((current) => ({ ...current, ...change }));
  const loaded = Route.useLoaderData();
  const { data: list } = useVideoCategory(category.id, {
    initialData: loaded.category === category.id ? loaded.list : undefined,
  });
  const languages = [...new Set(list?.videos.map((video) => video.language))].sort((one, other) =>
    one.localeCompare(other)
  );
  return (
    <PageLayout>
      <PageLayout.Header size="compact">
        <Stack gap="md" miw={0} align="center" ta="center">
          <PageTitle
            title={CATEGORY_PAGES[category.id].title}
            breadcrumb={<Breadcrumb to="/videos">Videos</Breadcrumb>}
            lede={category.about}
            action={<HeaderActions />}
          />
        </Stack>
      </PageLayout.Header>
      <PageLayout.Toolbar>
        <CategoryToolbar refine={refine} set={set} languages={languages} />
      </PageLayout.Toolbar>
      <PageLayout.Content>
        <Stack gap="lg">
          <CategoryVideos label={category.label} list={list} refine={refine} />
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
}
