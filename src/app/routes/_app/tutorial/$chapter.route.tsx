import { Anchor, Group, Stack, Text } from '@mantine/core';
import { TUTORIAL_PAGES } from '@shared/recordlessPublicPages';
import { createFileRoute, Link, notFound, redirect, useHydrated } from '@tanstack/react-router';
import type { LinkProps } from '@tanstack/react-router';
import { PageState } from '@ui/block/PageState';
import { PageTitle } from '@ui/block/PageTitle';
import { Section } from '@ui/block/Section';
import { Breadcrumb } from '@ui/content/Breadcrumb';
import { KeyedText } from '@ui/content/Kbd';
import { LabeledAction } from '@ui/control/LabeledAction';
import { AsymmetricSplitLayout } from '@ui/layout/AsymmetricSplitLayout';
import { PageLayout } from '@ui/layout/PageLayout';
import { Surface } from '@ui/surface';
import { ArrowLeft, ArrowUpRight, Play } from 'lucide-react';
import { lazy, Suspense, useCallback, useDeferredValue, useState } from 'react';
import type { ReactNode } from 'react';

import { ArrakisBoardSeedProvider, loadArrakisBoard, useArrakisBoard } from '@db/arrakis';
import { useCurrentProfile } from '@db/profiles';
import { GF9_BOOKS } from '@app/routes/gf9Books';
import { pageHead } from '@app/routes/pageTitle';
import { publicPageHead } from '@app/routes/publicPage';
import { PageMessage } from '@app/widgets/page-message/PageMessage';

import styles from './$chapter.module.css';
import { chapterArt, chapterAt, chapterCardText, TUTORIAL_CHAPTERS } from './chapters';
import type { TutorialChapter } from './chapters';
import type { ChapterNotes } from './chapterScripts/chapterScript';
import { CHAPTER_SCRIPTS } from './chapterScripts/scripts';

/*
 * The table carries the game Worker's code and the recorded setup, so it loads only in the browser, and only on a chapter page.
 */
const ChapterPlay = lazy(() => import('./TutorialTable'));
/* A lobby chapter shows the lobby and create pages with sample games instead, so it loads no table. */
const LobbyPlay = lazy(() => import('./LobbyChapter'));

/* The server renders the lesson. The browser adds a practice table with the same notes in its guide. */
export const Route = createFileRoute('/_app/tutorial/$chapter')({
  ssr: true,
  beforeLoad: ({ params }) => {
    if (params.chapter === 'find-or-create') {
      throw redirect({ to: '/tutorial/$chapter', params: { chapter: 'find-a-game' }, search: {} });
    }
    /* An unknown chapter is the router's 404, as an unknown blog post is, not a cacheable public page. */
    if (!chapterAt(params.chapter)) {
      throw notFound();
    }
  },
  /* The saved Arrakis rides in the page's HTML, so the chapter's table sets up on it without waiting for a query. */
  loader: async ({ params }) => {
    const chapter = chapterAt(params.chapter);
    const [arrakis, { tutorialSocialImage }] = await Promise.all([loadArrakisBoard(), import('./socialImage')]);
    return { arrakis, socialImage: chapter ? tutorialSocialImage(chapterArt(chapter)) : undefined };
  },
  head: ({ params, loaderData }) => {
    const chapter = chapterAt(params.chapter);
    /* TUTORIAL_PAGES is held to CHAPTER_SCRIPTS by a test; the head reads it so the eager route tree does not pull every chapter script. */
    if (!chapter || !TUTORIAL_PAGES.includes(`/tutorial/${chapter.slug}`)) {
      return pageHead(chapter?.title ?? 'Learn to play', { noindex: true });
    }
    return publicPageHead({
      name: chapter.title,
      kind: 'Dune board game tutorial',
      pathname: `/tutorial/${chapter.slug}`,
      description: `${chapter.goal}. Read the steps and try them at a practice table in this ${chapter.minutes}-minute Dune tutorial.`,
      image: loaderData?.socialImage,
      social: {
        kind: 'Tutorial · Playing Dune',
        shape: 'landscape',
        text: chapterCardText(chapter),
      },
      trail: [{ name: 'Learn to play', pathname: '/tutorial' }],
    });
  },
  /*
   * `?step=4` opens a chapter at its fourth task, so a later task can be tried without playing the ones before it.
   * `?table=only` shows the chapter's table without its rail, as a blog post embeds it (Norbert, 2026-11-07).
   */
  validateSearch: (params: Record<string, unknown>): { step?: number; table?: 'only' } => {
    const step = Number(params['step']);
    return {
      ...(Number.isInteger(step) && step > 1 ? { step } : {}),
      ...(params['table'] === 'only' ? { table: 'only' as const } : {}),
    };
  },
  component: SeededChapterPage,
});

function SeededChapterPage() {
  return (
    <ArrakisBoardSeedProvider seed={Route.useLoaderData().arrakis}>
      <ChapterPage key={Route.useParams().chapter} />
    </ArrakisBoardSeedProvider>
  );
}

const chaptersLink = ({ children, ...props }: { children?: ReactNode }) => (
  <Link {...props} to="/tutorial">
    {children}
  </Link>
);

function adjacentChapter(chapter: TutorialChapter, direction: -1 | 1) {
  const adjacent = TUTORIAL_CHAPTERS[chapter.number - 1 + direction];
  return adjacent && CHAPTER_SCRIPTS[adjacent.slug] ? adjacent : undefined;
}

const coreRules = { label: 'GF9 core rules', link: GF9_BOOKS.core };
const factions = { label: 'Faction catalogue', link: { to: '/factions' } } as const;
const references: Readonly<Record<string, readonly { label: string; link: LinkProps }[]>> = {
  welcome: [
    coreRules,
    { label: 'How to play online', link: { to: '/blog/$postSlug', params: { postSlug: 'learn-to-play-dune-online' } } },
  ],
  'create-a-game': [
    {
      label: 'Dream Rulebook',
      link: {
        to: '/rulesets/$rulesetSlug/rulebooks/$rulebookSlug',
        params: { rulesetSlug: 'dreamrules', rulebookSlug: 'dream-rulebook' },
      },
    },
    { label: 'Compare GF9 editions', link: GF9_BOOKS.changes },
  ],
  'draft-and-trade': [factions, { label: 'GF9 second edition', link: GF9_BOOKS.second }],
  'your-hand-and-spice': [
    { label: 'Treachery cards', link: { to: '/assets/$type', params: { type: 'card-treachery' } } },
  ],
  'decks-and-dealing': [{ label: 'Treachery tracker', link: { to: '/tools/atreides-treachery-tracker' } }],
  'what-goes-where': [{ label: 'Spice deck', link: { to: '/tools/spice-deck' } }, coreRules],
  setup: [
    { label: 'Prediction locket', link: { to: '/tools/prediction-locket' } },
    { label: 'Changes to GF9 setup', link: GF9_BOOKS.changes },
  ],
  'phases-and-turns': [coreRules, { label: 'GF9 second edition', link: GF9_BOOKS.second }],
  'alliances-and-talking': [factions, coreRules],
  bidding: [
    { label: 'Bidding tool', link: { to: '/tools/bidding' } },
    { label: 'Treachery tracker', link: { to: '/tools/atreides-treachery-tracker' } },
    coreRules,
  ],
  battle: [
    { label: 'Battle wheel', link: { to: '/tools/battle-wheel' } },
    coreRules,
    { label: 'GF9 second edition', link: GF9_BOOKS.second },
  ],
  'ending-a-game': [coreRules],
  'the-private-side-table': [
    {
      label: 'Kwisatz Haderach card',
      link: { to: '/assets/$type/$slug', params: { type: 'card-custom', slug: 'kwisatz-haderach' } },
    },
    {
      label: 'Atreides battle loss counter',
      link: { to: '/assets/$type/$slug', params: { type: 'token-disc', slug: 'atreides-battle-loss-counter' } },
    },
  ],
  'bring-your-own-pieces': [
    { label: 'HMS token', link: { to: '/assets/$type/$slug', params: { type: 'token-pointer', slug: 'hms' } } },
    { label: 'Asset catalogue', link: { to: '/assets' } },
  ],
  moderation: [{ label: 'Community FAQ', link: { to: '/faq' } }],
};

function Lesson({ chapter, script }: Readonly<{ chapter: TutorialChapter; script: ChapterNotes }>) {
  const previous = adjacentChapter(chapter, -1);
  const next = adjacentChapter(chapter, 1);
  const related = references[chapter.slug];
  return (
    <Stack gap="lg">
      <AsymmetricSplitLayout>
        <AsymmetricSplitLayout.Wide>
          <Section title="At the table">
            <ol className={styles.steps}>
              {script.learned.map((line) => (
                <li key={line}>
                  <KeyedText>{line}</KeyedText>
                </li>
              ))}
            </ol>
          </Section>
        </AsymmetricSplitLayout.Wide>
        <AsymmetricSplitLayout.Narrow>
          <Stack gap="md">
            <Section title="Practice example">
              <Text>
                <KeyedText>{script.example}</KeyedText>
              </Text>
              <img src={chapterArt(chapter)} className={styles.art} alt="" loading="lazy" />
            </Section>
            {related && (
              <Group gap="md" component="nav" aria-label="Related resources">
                {related.map(({ label, link }) => (
                  <Anchor
                    key={label}
                    renderRoot={(props) => (
                      <Link
                        {...props}
                        {...link}
                        target="_blank"
                        rel="noopener"
                        preload={false}
                        aria-label={label + ' (opens in a new tab)'}
                      />
                    )}
                  >
                    {label} <ArrowUpRight size={14} aria-hidden />
                  </Anchor>
                ))}
              </Group>
            )}
          </Stack>
        </AsymmetricSplitLayout.Narrow>
      </AsymmetricSplitLayout>
      <Group component="nav" justify="space-between" aria-label="Tutorial chapters" className={styles.chapters}>
        {previous && (
          <Anchor
            renderRoot={(props) => (
              <Link {...props} to="/tutorial/$chapter" params={{ chapter: previous.slug }} search={{}} />
            )}
          >
            Previous · {previous.title}
          </Anchor>
        )}
        <Anchor renderRoot={chaptersLink}>All chapters</Anchor>
        {next && (
          <Anchor
            renderRoot={(props) => (
              <Link {...props} to="/tutorial/$chapter" params={{ chapter: next.slug }} search={{}} />
            )}
          >
            Next · {next.title}
          </Anchor>
        )}
      </Group>
    </Stack>
  );
}

/*
 * Keep the lesson mounted while the table loads. If someone starts reading, let them choose when to play.
 * A deferred render lets that choice interrupt even a table import already in flight.
 * Embeds and links to a task always go straight to practice.
 */
function usePractice(ready: boolean, step: number | undefined) {
  const hydrated = useHydrated();
  const [fromServer] = useState(!hydrated);
  const [mode, setMode] = useState<'auto' | 'reading' | 'starting'>('auto');
  const play = useDeferredValue(hydrated && ready && (mode !== 'reading' || step !== undefined), false);

  /* The lesson can hydrate after this component, so listen as soon as its content mounts. */
  const lesson = useCallback(
    (content: HTMLDivElement | null) => {
      if (!content || mode !== 'auto' || step !== undefined || window.self !== window.top) {
        return;
      }
      const read = () => setMode('reading');
      const onScroll = () => {
        if (window.scrollY > 0) {
          read();
        }
      };
      /* A reader can scroll before hydration. A client-side navigation still has the previous page's scroll position. */
      if ((fromServer && window.scrollY > 0) || content.contains(document.activeElement)) {
        read();
        return;
      }
      content.addEventListener('focusin', read);
      content.addEventListener('pointerdown', read);
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => {
        content.removeEventListener('focusin', read);
        content.removeEventListener('pointerdown', read);
        window.removeEventListener('scroll', onScroll);
      };
    },
    [fromServer, mode, step]
  );

  const action =
    mode === 'auto' ? (
      <Text size="sm" c="dimmed" role="status">
        {hydrated ? 'Preparing the practice table...' : 'The practice table opens with JavaScript enabled.'}
      </Text>
    ) : (
      <LabeledAction
        icon={<Play size={16} />}
        emphasis="strong"
        busy={mode === 'starting'}
        onClick={() => setMode('starting')}
      >
        Start practice
      </LabeledAction>
    );
  return { lesson, play, action };
}

function ChapterPage() {
  const current = useCurrentProfile();
  /* The table opens on the saved Arrakis, so no move is made before its territories are known. */
  const arrakis = useArrakisBoard();
  const { chapter: slug } = Route.useParams();
  const { step, table } = Route.useSearch();
  const { lesson, play, action } = usePractice(current.data !== undefined && arrakis !== undefined, step);
  const chapter = chapterAt(slug);
  const script = CHAPTER_SCRIPTS[slug];
  if (!chapter || !script) {
    return (
      <PageMessage size="compact" title="Learn to play">
        <PageState kind="absent" title="This chapter is not ready yet">
          Pick another chapter from the Learn to play page.
        </PageState>
      </PageMessage>
    );
  }
  const exit = (
    <LabeledAction icon={<ArrowLeft size={16} />} renderRoot={(props) => <Link {...props} to="/play" />}>
      Lobby
    </LabeledAction>
  );
  const next = adjacentChapter(chapter, 1);
  const nextLink = next
    ? ({ children, ...props }: { children?: ReactNode }) => (
        <Link {...props} to="/tutorial/$chapter" params={{ chapter: next.slug }} search={{}}>
          {children}
        </Link>
      )
    : undefined;
  const notes = <Lesson chapter={chapter} script={script} />;
  const loading = (
    <PageLayout>
      <PageLayout.Header size="compact">
        <PageTitle
          title={chapter.title}
          breadcrumb={<Breadcrumb to="/tutorial">Learn to play</Breadcrumb>}
          lede={chapter.goal + '.'}
        />
      </PageLayout.Header>
      <PageLayout.Content>
        <Stack ref={lesson} gap="md">
          <Surface padding="xl" as="article" aria-label={chapter.title}>
            {notes}
          </Surface>
          <Group justify="space-between">
            {exit}
            {action}
          </Group>
        </Stack>
      </PageLayout.Content>
    </PageLayout>
  );
  return (
    <Suspense fallback={loading}>
      {!play || current.data === undefined || arrakis === undefined ? (
        loading
      ) : 'page' in script ? (
        <LobbyPlay
          key={`${slug}:${current.data?.slug ?? 'guest'}`}
          chapter={chapter}
          script={script}
          viewer={current.data}
          exit={exit}
          firstTask={step === undefined ? 0 : step - 1}
          chaptersLink={chaptersLink}
          notes={notes}
          nextLink={nextLink}
        />
      ) : (
        <ChapterPlay
          key={`${slug}:${current.data?.slug ?? 'guest'}`}
          chapter={chapter}
          script={script}
          viewer={current.data}
          firstTask={step === undefined ? 0 : step - 1}
          chaptersLink={chaptersLink}
          notes={notes}
          nextLink={nextLink}
          exit={exit}
          tableOnly={table === 'only'}
        />
      )}
    </Suspense>
  );
}
