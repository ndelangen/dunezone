import { TUTORIAL_PAGES } from '@shared/recordlessPublicPages';
import { createFileRoute } from '@tanstack/react-router';

import { publicPageHead } from '@app/routes/publicPage';
import { TutorialCatalogue } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';
import type { CatalogueRow } from '@app/widgets/tutorial-catalogue/TutorialCatalogue';

import { chapterArt, TUTORIAL_CHAPTERS, TUTORIAL_PARTS } from './chapters';

/* The Playing Dune tutorials: every Play chapter as a tile, in rows by part. Public and indexed (Norbert, 2026-11-01). */
export const Route = createFileRoute('/_app/tutorial/')({
  ssr: true,
  loader: async () => ({
    socialImage: (await import('./socialImage')).tutorialSocialImage('/tutorial/moving-pieces.webp'),
  }),
  head: ({ loaderData }) =>
    publicPageHead({
      name: 'Learn to play Dune online',
      kind: 'Tutorials',
      pathname: '/tutorial',
      description:
        'Short interactive chapters that teach Dune Zone Play: find or create a game, move pieces, deal cards, bid, battle and finish a game of the Dune board game online.',
      image: loaderData?.socialImage,
      social: {
        kind: 'Tutorials · Playing Dune',
        shape: 'landscape',
        text: 'Short interactive chapters that teach you to play the Dune board game online at Dune Zone.',
      },
    }),
  component: PlayTutorials,
});

const CHAPTER_ROWS: readonly CatalogueRow[] = TUTORIAL_PARTS.map((part) => ({
  part,
  tiles: TUTORIAL_CHAPTERS.filter((chapter) => chapter.part === part).map((chapter) => ({
    ...chapter,
    art: chapterArt(chapter),
    link: TUTORIAL_PAGES.includes(`/tutorial/${chapter.slug}`)
      ? { to: '/tutorial/$chapter', params: { chapter: chapter.slug } }
      : undefined,
  })),
}));

/* The chapters teach our own table; the guide to Tabletop Simulator follows them in a row of its own. */
const ROWS: readonly CatalogueRow[] = [
  ...CHAPTER_ROWS,
  {
    part: 'In Tabletop Simulator',
    tiles: [
      {
        slug: 'tabletop-simulator',
        title: 'Dune in Tabletop Simulator',
        goal: 'Get it on Steam, join a table or host your own',
        art: '/tutorial/tabletop-simulator/rulesets.webp',
        link: { to: '/tutorial/tabletop-simulator' },
      },
    ],
  },
];

function PlayTutorials() {
  return (
    <TutorialCatalogue
      track="play"
      title="Learn to play"
      subtitle="How Dune Zone Play works"
      lede="Pick what you want to learn, or follow the chapters in order. Every chapter is a table you can play with."
      rows={ROWS}
    />
  );
}
